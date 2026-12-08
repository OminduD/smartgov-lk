/**
 * Fast Waveform-Similarity Overlap-Add (WSOLA) time-stretcher for mono speech PCM.
 * Speeds up spoken TTS replies (e.g. 1.22x) in < 2ms while preserving natural voice pitch
 * and keeping exact audio buffer duration for word-by-word text typing sync.
 */

export const LIVE_SPEECH_RATE = 1.25;

export function timeStretchMonoPcm(
  input: Float32Array,
  sampleRate: number,
  rate: number = LIVE_SPEECH_RATE
): Float32Array {
  if (rate <= 1.02 || input.length < 2048 || sampleRate <= 0) {
    return input;
  }

  // 24ms Hann window (even length), 12ms synthesis hop (50% overlap)
  const winLen = Math.max(128, Math.round(sampleRate * 0.024) & ~1);
  const synthHop = winLen >> 1;
  const analysisHop = synthHop * rate;
  const searchRadius = Math.max(16, Math.round(sampleRate * 0.006));

  const outLen = Math.max(winLen, Math.round(input.length / rate));
  const output = new Float32Array(outLen);
  const weights = new Float32Array(outLen);
  const hann = new Float32Array(winLen);

  for (let i = 0; i < winLen; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / winLen));
  }

  let outPos = 0;
  let prevAnalysisPos = 0;
  let frameIdx = 0;

  while (outPos + winLen <= outLen) {
    let chosenPos: number;

    if (frameIdx === 0) {
      chosenPos = 0;
    } else {
      const targetPos = Math.round(frameIdx * analysisHop);
      const naturalContinuation = prevAnalysisPos + synthHop;

      const minCand = Math.max(0, targetPos - searchRadius);
      const maxCand = Math.min(input.length - winLen, targetPos + searchRadius);

      if (naturalContinuation + synthHop >= input.length || minCand >= maxCand) {
        chosenPos = Math.max(0, Math.min(input.length - winLen, targetPos));
      } else {
        let bestCorr = -Infinity;
        chosenPos = Math.max(0, Math.min(input.length - winLen, targetPos));

        // Sub-sampled cross-correlation against natural continuation for zero phase discontinuity
        for (let cand = minCand; cand <= maxCand; cand += 2) {
          let dot = 0;
          let energy = 1e-6;
          for (let k = 0; k < synthHop; k += 4) {
            const a = input[naturalContinuation + k];
            const b = input[cand + k];
            dot += a * b;
            energy += b * b;
          }
          const score = dot / Math.sqrt(energy);
          if (score > bestCorr) {
            bestCorr = score;
            chosenPos = cand;
          }
        }
      }
    }

    for (let i = 0; i < winLen; i++) {
      const w = hann[i];
      output[outPos + i] += input[chosenPos + i] * w;
      weights[outPos + i] += w;
    }

    prevAnalysisPos = chosenPos;
    outPos += synthHop;
    frameIdx += 1;
  }

  for (let i = 0; i < outLen; i++) {
    if (weights[i] > 1e-4) {
      output[i] /= weights[i];
    } else if (i < outPos && i > 0) {
      output[i] = output[i - 1];
    }
  }

  return output;
}
