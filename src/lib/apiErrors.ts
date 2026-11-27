import { NextResponse } from 'next/server'
import type { ZodIssue } from 'zod'

export type FieldError = { field: string; message: string }

export function apiError(message: string, status: number, code = 'REQUEST_ERROR', fields?: FieldError[]) {
  return NextResponse.json({
    ok: false,
    error: message,
    code,
    ...(fields ? { fields } : {}),
  }, { status })
}

export function validationError(issues: readonly ZodIssue[]) {
  return apiError('Input tidak valid', 400, 'VALIDATION_ERROR', issues.map((issue) => ({
    field: issue.path.map(String).join('.') || 'body',
    message: issue.message,
  })))
}

export function invalidJsonError() {
  return apiError('Format JSON tidak valid', 400, 'INVALID_JSON', [{ field: 'body', message: 'Request body harus berupa JSON yang valid' }])
}

export function internalError(context: string, error: unknown) {
  console.error(`[api] ${context}:`, error)
  return apiError('Terjadi kesalahan internal', 500, 'INTERNAL_ERROR')
}
