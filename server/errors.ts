import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export const handleError: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  let safe = error instanceof ApiError ? error : new ApiError(500, 'INTERNAL_ERROR', 'CivicReady could not process this request.');
  if (error instanceof ZodError || (error instanceof SyntaxError && 'status' in error && error.status === 400)) {
    safe = new ApiError(400, 'INVALID_INPUT', 'Check the information supplied and try again.');
  } else if (typeof error === 'object' && error && 'status' in error && error.status === 413) {
    safe = new ApiError(413, 'FILE_TOO_LARGE', 'This request exceeds the size limit.');
  }
  res.status(safe.status).json({ ok: false, error: { code: safe.code, message: safe.message } });
};
