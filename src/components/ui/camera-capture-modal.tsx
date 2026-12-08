"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Loader2, RefreshCw, Upload, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { LiveScanGate, sampleVideoSignature, type LiveFrameStatus } from "@/src/lib/media/liveFrameScanner";

export interface CameraCaptureLabels {
  title: string;
  capture: string;
  switchCamera: string;
  cancel: string;
  unsupported: string;
  permissionDenied: string;
  notFound: string;
  failed: string;
  uploadFallback: string;
  /** Shown while waiting for the paper to be held still (auto-capture only). */
  holdSteady?: string;
}

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  labels: CameraCaptureLabels;
  /** Take the photo by itself once the on-device check says the document is held steady (no network). */
  autoCapture?: boolean;
}

export function CameraCaptureModal({
  open,
  onClose,
  onCapture,
  labels,
  autoCapture = false,
}: CameraCaptureModalProps) {
  const [frameStatus, setFrameStatus] = useState<LiveFrameStatus>("initializing");
  const takePhotoRef = useRef<() => void>(() => undefined);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [starting, setStarting] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");
  const [unsupported, setUnsupported] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopStream();
      setError("");
      setUnsupported(false);
      setStarting(false);
      setCapturing(false);
      return;
    }

    let cancelled = false;
    setError("");
    setUnsupported(false);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setUnsupported(true);
      setError(labels.unsupported);
      return;
    }

    setStarting(true);
    stopStream();

    void navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: facingMode } },
        audio: false,
      })
      .then(async (stream) => {
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          const videoInputs = devices.filter((device) => device.kind === "videoinput");
          if (!cancelled) setHasMultipleCameras(videoInputs.length > 1);
        }
        if (!cancelled) setStarting(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStarting(false);
        const name = err instanceof DOMException || err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setError(labels.permissionDenied);
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setError(labels.notFound);
        } else {
          setError(labels.failed);
        }
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [
    open,
    facingMode,
    stopStream,
    labels.unsupported,
    labels.permissionDenied,
    labels.notFound,
    labels.failed,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        stopStream();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, stopStream]);

  // Steadiness gate: sample small frames on the device; capture once the paper stops moving.
  useEffect(() => {
    if (!open || !autoCapture) return;
    const gate = new LiveScanGate({ steadyTicksRequired: 3 });
    const scratch = document.createElement("canvas");
    let done = false;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (done || !video) return;
      const signature = sampleVideoSignature(video, scratch);
      if (!signature) return;
      const decision = gate.evaluate(signature);
      setFrameStatus(decision.status);
      // Only a bright frame with a detected document counts: never capture a dark or empty frame.
      if (decision.shouldScan && decision.trackedBox && signature.meanBrightness >= 60) {
        done = true;
        takePhotoRef.current();
      }
    }, 350);
    return () => window.clearInterval(timer);
  }, [open, autoCapture]);

  if (!open) return null;

  const handleTakePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight || capturing) return;
    setCapturing(true);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCapturing(false);
      setError(labels.failed);
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        setCapturing(false);
        if (!blob) {
          setError(labels.failed);
          return;
        }
        const file = new File([blob], `camera-photo-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        stopStream();
        onCapture(file);
        onClose();
      },
      "image/jpeg",
      0.9
    );
  };
  takePhotoRef.current = handleTakePhoto;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-capture-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/70 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          stopStream();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
        <div className="flex items-center justify-between border-b border-neutral-200/80 px-4 py-3 dark:border-neutral-800">
          <h2
            id="camera-capture-title"
            className="font-display text-sm font-semibold text-neutral-900 dark:text-white"
          >
            {labels.title}
          </h2>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={labels.cancel}
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="h-8 w-8 rounded-lg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-4">
          {error ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-neutral-100 px-4 py-10 text-center dark:bg-neutral-800/70">
              <p className="max-w-sm text-xs text-red-700 dark:text-red-300">{error}</p>
              <input
                ref={fallbackInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) {
                    stopStream();
                    onCapture(file);
                    onClose();
                  }
                }}
              />
              {unsupported && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => fallbackInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {labels.uploadFallback}
                </Button>
              )}
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-neutral-950 aspect-[4/3]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {starting && (
                <div className="absolute inset-0 grid place-items-center bg-neutral-950/60 text-white">
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-2">
            <div>
              {hasMultipleCameras && !error && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={starting || capturing}
                  onClick={() =>
                    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
                  }
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {labels.switchCamera}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {autoCapture && labels.holdSteady && !error && (
                <span role="status" className="text-xs text-neutral-300">
                  {frameStatus === "stabilizing" || frameStatus === "scanning" ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" aria-hidden="true" /> : null}
                  {labels.holdSteady}
                </span>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  stopStream();
                  onClose();
                }}
              >
                {labels.cancel}
              </Button>
              {!error && (
                <Button
                  type="button"
                  size="sm"
                  disabled={starting || capturing}
                  onClick={handleTakePhoto}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  {labels.capture}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
