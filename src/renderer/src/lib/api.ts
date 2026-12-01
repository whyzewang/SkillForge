import type { ApiError, ApiResult } from '@shared/schema/ipc'

export class BridgeError extends Error {
  readonly code: string
  readonly fieldErrors?: Record<string, string>

  constructor(error: ApiError) {
    super(error.message)
    this.name = 'BridgeError'
    this.code = error.code
    this.fieldErrors = error.fieldErrors
  }
}

export const bridge = window.skillforge

export async function unwrap<T>(promise: Promise<ApiResult<T>>): Promise<T> {
  const result = await promise
  if (result.ok) return result.data
  throw new BridgeError(result.error)
}

export function errorMessage(error: unknown): string {
  if (error instanceof BridgeError || error instanceof Error) return error.message
  return '发生未知错误，请重试。'
}

export function isBridgeError(error: unknown): error is BridgeError {
  return error instanceof BridgeError
}
