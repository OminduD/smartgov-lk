/**
 * Client-side document/card object detector, bounding-box tracker, and stability gate
 * for Live Document Scan. Runs locally on a 96x72 grayscale grid (16x12 cells) so continuous
 * object watching uses zero API calls and only triggers Gemini extraction when a real
 * document-like object enters view and stabilizes.
 */

export const SAMPLE_WIDTH = 96;
export const SAMPLE_HEIGHT = 72;
const GRID_COLS = 16;
const GRID_ROWS = 12;
const CELL_W = SAMPLE_WIDTH / GRID_COLS; // 6
const CELL_H = SAMPLE_HEIGHT / GRID_ROWS; // 6

export const LIVE_CAPTURE_MAX_EDGE_PX = 1024;
export const LIVE_CAPTURE_JPEG_QUALITY = 0.82;

export interface DetectedObjectBox {
  /** Normalized left coordinate in 0..1 */
  x: number;
  /** Normalized top coordinate in 0..1 */
  y: number;
  /** Normalized width in 0..1 */
  width: number;
  /** Normalized height in 0..1 */
  height: number;
  /** Detection confidence in 0..1 */
  confidence: number;
}

export interface FrameSignature {
  luma: Uint8Array;
  width: number;
  height: number;
  /** Mean brightness in 0..255 */
  meanBrightness: number;
  /** Contrast (standard deviation of luma) in 0..128 */
  contrast: number;
  /** Mean local gradient (text/edge sharpness proxy) in 0..255 */
  sharpness: number;
  /** Dominant foreground document/card object bounding box, or null if none detected */
  detectedObject: DetectedObjectBox | null;
}

export interface LiveScanGateConfig {
  /** Maximum normalized motion (0..1) inside the object region to count as steady. */
  steadyMotionThreshold: number;
  /** Maximum normalized bounding-box center drift (0..1) between ticks to count as steady. */
  maxBoxDrift: number;
  /** Minimum normalized difference (0..1) from the last scanned frame to auto-trigger a new scan. */
  sceneChangeThreshold: number;
  /** Minimum consecutive steady object ticks before auto-scanning. */
  steadyTicksRequired: number;
  /** Minimum cooldown in ms between automatic background scans (protects 15 RPM free tier). */
  minAutoScanIntervalMs: number;
  /** Minimum brightness (0..255) to avoid scanning dark/covered camera frames. */
  minBrightness: number;
  /** Maximum brightness (0..255) to avoid washed-out white frames. */
  maxBrightness: number;
  /** Minimum object detection confidence (0..1) required to auto-scan. */
  minObjectConfidence: number;
}

export const DEFAULT_LIVE_SCAN_GATE_CONFIG: LiveScanGateConfig = {
  steadyMotionThreshold: 0.04,
  maxBoxDrift: 0.055,
  sceneChangeThreshold: 0.07,
  steadyTicksRequired: 2,
  minAutoScanIntervalMs: 6_500,
  minBrightness: 26,
  maxBrightness: 248,
  minObjectConfidence: 0.42,
};

export type LiveFrameStatus =
  | 'initializing'
  | 'low_light'
  | 'searching'
  | 'stabilizing'
  | 'scanning'
  | 'locked';

export interface GateDecision {
  shouldScan: boolean;
  status: LiveFrameStatus;
  motion: number;
  diffFromLastScan: number;
  trackedBox: DetectedObjectBox | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Detects the dominant structured foreground object (paper document, ID card, form, certificate)
 * on a 16x12 grid of 6x6 cells using local contrast + stroke gradient clustering.
 */
export function detectDocumentObject(
  luma: Uint8Array,
  width: number,
  height: number
): DetectedObjectBox | null {
  if (width !== SAMPLE_WIDTH || height !== SAMPLE_HEIGHT || luma.length < width * height) {
    return null;
  }

  const activeGrid = new Uint8Array(GRID_COLS * GRID_ROWS);
  const cellStrength = new Float32Array(GRID_COLS * GRID_ROWS);

  for (let cy = 0; cy < GRID_ROWS; cy++) {
    for (let cx = 0; cx < GRID_COLS; cx++) {
      let minY = 255;
      let maxY = 0;
      let gradSum = 0;
      let gradCount = 0;

      const x0 = cx * CELL_W;
      const y0 = cy * CELL_H;

      for (let dy = 0; dy < CELL_H; dy++) {
        const py = y0 + dy;
        const rowOffset = py * width;
        for (let dx = 0; dx < CELL_W; dx++) {
          const px = x0 + dx;
          const idx = rowOffset + px;
          const v = luma[idx];
          if (v < minY) minY = v;
          if (v > maxY) maxY = v;
          if (px + 1 < width) {
            gradSum += Math.abs(luma[idx + 1] - v);
            gradCount++;
          }
          if (py + 1 < height) {
            gradSum += Math.abs(luma[idx + width] - v);
            gradCount++;
          }
        }
      }

      const range = maxY - minY;
      const avgGrad = gradCount > 0 ? gradSum / gradCount : 0;
      const cellIdx = cy * GRID_COLS + cx;

      // Text lines, stamps, form boxes, and document/card edges produce crisp local range + gradient
      if (range >= 28 && avgGrad >= 8.5) {
        activeGrid[cellIdx] = 1;
        cellStrength[cellIdx] = Math.min(1, (range / 110) * 0.5 + (avgGrad / 32) * 0.5);
      }
    }
  }

  // Bridge 1-cell horizontal/vertical gaps (white paper spacing between form sections/lines)
  const bridged = new Uint8Array(activeGrid);
  for (let cy = 0; cy < GRID_ROWS; cy++) {
    for (let cx = 0; cx < GRID_COLS; cx++) {
      const idx = cy * GRID_COLS + cx;
      if (activeGrid[idx]) continue;
      const left = cx > 0 ? activeGrid[idx - 1] : 0;
      const right = cx + 1 < GRID_COLS ? activeGrid[idx + 1] : 0;
      const up = cy > 0 ? activeGrid[idx - GRID_COLS] : 0;
      const down = cy + 1 < GRID_ROWS ? activeGrid[idx + GRID_COLS] : 0;
      if ((left && right) || (up && down) || left + right + up + down >= 3) {
        bridged[idx] = 1;
      }
    }
  }

  // Connected-components BFS (8-connected) to isolate the primary foreground document/card object
  const visited = new Uint8Array(GRID_COLS * GRID_ROWS);
  const queue = new Int32Array(GRID_COLS * GRID_ROWS);

  let bestScore = 0;
  let bestBox: DetectedObjectBox | null = null;

  for (let start = 0; start < bridged.length; start++) {
    if (!bridged[start] || visited[start]) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;

    let minCx = GRID_COLS;
    let maxCx = 0;
    let minCy = GRID_ROWS;
    let maxCy = 0;
    let featureCells = 0;
    let totalCells = 0;
    let strengthSum = 0;

    while (head < tail) {
      const curr = queue[head++];
      const cy = Math.floor(curr / GRID_COLS);
      const cx = curr % GRID_COLS;

      if (cx < minCx) minCx = cx;
      if (cx > maxCx) maxCx = cx;
      if (cy < minCy) minCy = cy;
      if (cy > maxCy) maxCy = cy;
      totalCells++;
      if (activeGrid[curr]) {
        featureCells++;
        strengthSum += cellStrength[curr];
      }

      for (let ny = Math.max(0, cy - 1); ny <= Math.min(GRID_ROWS - 1, cy + 1); ny++) {
        for (let nx = Math.max(0, cx - 1); nx <= Math.min(GRID_COLS - 1, cx + 1); nx++) {
          const nIdx = ny * GRID_COLS + nx;
          if (bridged[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }
    }

    const boxCols = maxCx - minCx + 1;
    const boxRows = maxCy - minCy + 1;
    const boxCellArea = boxCols * boxRows;
    const frameAreaFraction = boxCellArea / (GRID_COLS * GRID_ROWS);

    // Require at least 5 feature cells and a plausible document/card size (>= 7% of view, >= 2x2 cells)
    if (featureCells < 5 || boxCols < 2 || boxRows < 2 || frameAreaFraction < 0.07) {
      continue;
    }

    const centerX = (minCx + maxCx + 1) / (2 * GRID_COLS);
    const centerY = (minCy + maxCy + 1) / (2 * GRID_ROWS);
    const distFromCenter = Math.hypot(centerX - 0.5, centerY - 0.5);
    const centralityWeight = clamp(1.18 - distFromCenter * 0.9, 0.55, 1.15);
    const fillRatio = totalCells / boxCellArea;
    const meanStrength = featureCells > 0 ? strengthSum / featureCells : 0;

    const score = featureCells * meanStrength * centralityWeight * (0.55 + 0.45 * fillRatio);
    if (score > bestScore) {
      bestScore = score;
      // Add subtle half-cell visual padding around detected edges
      const padX = 0.45 / GRID_COLS;
      const padY = 0.45 / GRID_ROWS;
      const x = clamp(minCx / GRID_COLS - padX, 0.03, 0.92);
      const y = clamp(minCy / GRID_ROWS - padY, 0.03, 0.92);
      const right = clamp((maxCx + 1) / GRID_COLS + padX, x + 0.12, 0.97);
      const bottom = clamp((maxCy + 1) / GRID_ROWS + padY, y + 0.12, 0.97);

      const confidence = clamp(
        meanStrength * 0.55 + Math.min(1, featureCells / 22) * 0.3 + fillRatio * 0.15,
        0,
        1
      );

      bestBox = {
        x,
        y,
        width: right - x,
        height: bottom - y,
        confidence,
      };
    }
  }

  return bestBox;
}

/** Computes a compact 96x72 grayscale signature with brightness, sharpness, and detected object box. */
export function computeFrameSignature(
  rgba: Uint8ClampedArray,
  width: number = SAMPLE_WIDTH,
  height: number = SAMPLE_HEIGHT
): FrameSignature {
  const pixelCount = width * height;
  const luma = new Uint8Array(pixelCount);
  if (pixelCount === 0 || rgba.length < pixelCount * 4) {
    return {
      luma,
      width,
      height,
      meanBrightness: 0,
      contrast: 0,
      sharpness: 0,
      detectedObject: null,
    };
  }

  let sum = 0;
  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    const y = (rgba[offset] * 77 + rgba[offset + 1] * 150 + rgba[offset + 2] * 29) >> 8;
    luma[i] = y;
    sum += y;
  }

  const meanBrightness = sum / pixelCount;

  let varianceSum = 0;
  for (let i = 0; i < pixelCount; i++) {
    const diff = luma[i] - meanBrightness;
    varianceSum += diff * diff;
  }
  const contrast = Math.sqrt(varianceSum / pixelCount);

  const xStart = Math.floor(width * 0.1);
  const xEnd = Math.max(xStart + 1, Math.ceil(width * 0.9) - 1);
  const yStart = Math.floor(height * 0.1);
  const yEnd = Math.max(yStart + 1, Math.ceil(height * 0.9) - 1);

  let gradSum = 0;
  let gradSamples = 0;
  for (let y = yStart; y < yEnd; y++) {
    const row = y * width;
    for (let x = xStart; x < xEnd; x++) {
      const idx = row + x;
      const gx = Math.abs(luma[idx + 1] - luma[idx]);
      const gy = Math.abs(luma[idx + width] - luma[idx]);
      gradSum += gx + gy;
      gradSamples += 2;
    }
  }
  const sharpness = gradSamples > 0 ? gradSum / gradSamples : 0;
  const detectedObject =
    width === SAMPLE_WIDTH && height === SAMPLE_HEIGHT
      ? detectDocumentObject(luma, width, height)
      : null;

  return {
    luma,
    width,
    height,
    meanBrightness,
    contrast,
    sharpness,
    detectedObject,
  };
}

/** Normalized mean absolute luma difference in 0..1 between two same-sized frame signatures. */
export function computeFrameDifference(
  a: Uint8Array,
  b: Uint8Array,
  region?: DetectedObjectBox | null,
  width: number = SAMPLE_WIDTH,
  height: number = SAMPLE_HEIGHT
): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 1;

  if (region && len >= width * height) {
    const x0 = clamp(Math.floor(region.x * width), 0, width - 1);
    const y0 = clamp(Math.floor(region.y * height), 0, height - 1);
    const x1 = clamp(Math.ceil((region.x + region.width) * width), x0 + 1, width);
    const y1 = clamp(Math.ceil((region.y + region.height) * height), y0 + 1, height);
    let diffSum = 0;
    let count = 0;
    for (let y = y0; y < y1; y++) {
      const row = y * width;
      for (let x = x0; x < x1; x++) {
        diffSum += Math.abs(a[row + x] - b[row + x]);
        count++;
      }
    }
    if (count > 0) return diffSum / (count * 255);
  }

  let diffSum = 0;
  for (let i = 0; i < len; i++) {
    diffSum += Math.abs(a[i] - b[i]);
  }
  return diffSum / (len * 255);
}

function smoothBox(prev: DetectedObjectBox | null, next: DetectedObjectBox): DetectedObjectBox {
  if (!prev) return next;
  const alpha = 0.52;
  return {
    x: prev.x * (1 - alpha) + next.x * alpha,
    y: prev.y * (1 - alpha) + next.y * alpha,
    width: prev.width * (1 - alpha) + next.width * alpha,
    height: prev.height * (1 - alpha) + next.height * alpha,
    confidence: prev.confidence * (1 - alpha) + next.confidence * alpha,
  };
}

function computeBoxCenterDrift(a: DetectedObjectBox, b: DetectedObjectBox): number {
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Stateful gate that tracks detected document/card objects and triggers an auto-scan
 * as soon as a new document object locks steady in the camera frame.
 */
export class LiveScanGate {
  private prevSignature: FrameSignature | null = null;
  private smoothedBox: DetectedObjectBox | null = null;
  private lastScannedSignature: FrameSignature | null = null;
  private lastScanWasNonDocument = false;
  private lastScanTimestampMs = 0;
  private steadyTickCount = 0;
  private scanInFlight = false;
  private readonly config: LiveScanGateConfig;

  constructor(config: Partial<LiveScanGateConfig> = {}) {
    this.config = { ...DEFAULT_LIVE_SCAN_GATE_CONFIG, ...config };
  }

  reset(): void {
    this.prevSignature = null;
    this.smoothedBox = null;
    this.lastScannedSignature = null;
    this.lastScanWasNonDocument = false;
    this.lastScanTimestampMs = 0;
    this.steadyTickCount = 0;
    this.scanInFlight = false;
  }

  markScanStarted(signature: FrameSignature, nowMs: number = Date.now()): void {
    this.scanInFlight = true;
    this.lastScanTimestampMs = nowMs;
    this.prevSignature = signature;
  }

  markScanCompleted(
    signature: FrameSignature,
    nowMs: number = Date.now(),
    isDocument: boolean = true
  ): void {
    this.scanInFlight = false;
    this.lastScannedSignature = signature;
    this.lastScanWasNonDocument = !isDocument;
    this.lastScanTimestampMs = nowMs;
    this.steadyTickCount = 0;
  }

  markScanFailed(): void {
    this.scanInFlight = false;
    this.steadyTickCount = 0;
  }

  /** True if the current frame differs markedly from the most recently analyzed document frame. */
  hasSceneChangedSinceLastScan(signature: FrameSignature): boolean {
    if (!this.lastScannedSignature) return true;
    const diff = computeFrameDifference(
      this.lastScannedSignature.luma,
      signature.luma,
      signature.detectedObject
    );
    return diff >= this.config.sceneChangeThreshold;
  }

  evaluate(signature: FrameSignature, nowMs: number = Date.now()): GateDecision {
    const rawObj = signature.detectedObject;
    if (rawObj && rawObj.confidence >= this.config.minObjectConfidence) {
      this.smoothedBox = smoothBox(this.smoothedBox, rawObj);
    } else {
      this.smoothedBox = null;
    }

    const diffFromLastScan = this.lastScannedSignature
      ? computeFrameDifference(
          this.lastScannedSignature.luma,
          signature.luma,
          this.smoothedBox
        )
      : 1;

    if (this.scanInFlight) {
      this.prevSignature = signature;
      return {
        shouldScan: false,
        status: 'scanning',
        motion: 0,
        diffFromLastScan,
        trackedBox: this.smoothedBox,
      };
    }

    if (
      signature.meanBrightness < this.config.minBrightness ||
      signature.meanBrightness > this.config.maxBrightness
    ) {
      this.steadyTickCount = 0;
      this.prevSignature = signature;
      return {
        shouldScan: false,
        status: 'low_light',
        motion: 0,
        diffFromLastScan,
        trackedBox: null,
      };
    }

    if (!rawObj || rawObj.confidence < this.config.minObjectConfidence || !this.smoothedBox) {
      this.steadyTickCount = 0;
      this.prevSignature = signature;
      return {
        shouldScan: false,
        status: 'searching',
        motion: 0,
        diffFromLastScan,
        trackedBox: null,
      };
    }

    if (!this.prevSignature) {
      this.prevSignature = signature;
      this.steadyTickCount = 1;
      return {
        shouldScan: false,
        status: 'stabilizing',
        motion: 0,
        diffFromLastScan,
        trackedBox: this.smoothedBox,
      };
    }

    const motion = computeFrameDifference(
      this.prevSignature.luma,
      signature.luma,
      this.smoothedBox,
      signature.width,
      signature.height
    );
    const boxDrift = this.prevSignature.detectedObject
      ? computeBoxCenterDrift(this.prevSignature.detectedObject, rawObj)
      : 0;
    this.prevSignature = signature;

    if (motion > this.config.steadyMotionThreshold || boxDrift > this.config.maxBoxDrift) {
      this.steadyTickCount = 0;
      return {
        shouldScan: false,
        status: 'stabilizing',
        motion,
        diffFromLastScan,
        trackedBox: this.smoothedBox,
      };
    }

    this.steadyTickCount += 1;

    const hasNewScene =
      !this.lastScannedSignature || diffFromLastScan >= this.config.sceneChangeThreshold;
    if (!hasNewScene) {
      return {
        shouldScan: false,
        status: this.lastScanWasNonDocument ? 'searching' : 'locked',
        motion,
        diffFromLastScan,
        trackedBox: this.lastScanWasNonDocument ? null : this.smoothedBox,
      };
    }

    const cooldownElapsed =
      this.lastScanTimestampMs === 0 ||
      nowMs - this.lastScanTimestampMs >= this.config.minAutoScanIntervalMs;

    if (this.steadyTickCount >= this.config.steadyTicksRequired && cooldownElapsed) {
      return {
        shouldScan: true,
        status: 'scanning',
        motion,
        diffFromLastScan,
        trackedBox: this.smoothedBox,
      };
    }

    return {
      shouldScan: false,
      status:
        this.lastScannedSignature && !this.lastScanWasNonDocument ? 'locked' : 'stabilizing',
      motion,
      diffFromLastScan,
      trackedBox: this.smoothedBox,
    };
  }
}

/** Samples a 96x72 RGBA frame from a playing HTMLVideoElement for local object detection & tracking. */
export function sampleVideoSignature(
  video: HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement
): FrameSignature | null {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    return null;
  }
  scratchCanvas.width = SAMPLE_WIDTH;
  scratchCanvas.height = SAMPLE_HEIGHT;
  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
  const imageData = ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
  return computeFrameSignature(imageData.data, SAMPLE_WIDTH, SAMPLE_HEIGHT);
}

/** Captures a resized JPEG Blob (<= 1024px longest edge) from a playing HTMLVideoElement for fast upload. */
export async function captureVideoFrameBlob(
  video: HTMLVideoElement,
  captureCanvas: HTMLCanvasElement
): Promise<Blob | null> {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    return null;
  }
  const longest = Math.max(video.videoWidth, video.videoHeight);
  const scale = longest > LIVE_CAPTURE_MAX_EDGE_PX ? LIVE_CAPTURE_MAX_EDGE_PX / longest : 1;
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));
  captureCanvas.width = width;
  captureCanvas.height = height;
  const ctx = captureCanvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, width, height);
  return await new Promise<Blob | null>((resolve) =>
    captureCanvas.toBlob((blob) => resolve(blob), 'image/jpeg', LIVE_CAPTURE_JPEG_QUALITY)
  );
}
