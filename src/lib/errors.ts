export type ErrorCode =
  | 'ISSUE_NOT_FOUND'
  | 'STALE_WRITE'
  | 'VALIDATION_FAILED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INTERNAL'
export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export const fail = (code: ErrorCode, message: string, status = 400) => {
  throw new AppError(code, message, status)
}
