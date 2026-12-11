import { z } from 'zod'
import { ApiError } from '../api/client'

export type FieldErrors = Partial<Record<string, string[]>>

/** Zod's messages per form field. */
export const formErrors = (error: z.ZodError): FieldErrors => z.flattenError(error).fieldErrors

/** The API's per-field messages for a 422; anything else goes on to the error boundary. */
export function apiFieldErrors(error: unknown): FieldErrors {
  if (error instanceof ApiError && error.status === 422) return error.fields
  throw error
}

/** An optional whole number of watts typed into a text field: "" means none. */
export const optionalWatts = z
  .string()
  .trim()
  .transform((value) => (value === '' ? null : Number(value)))
  .pipe(
    z
      .number({ error: 'Enter a number of watts, like 3000.' })
      .int('Use a whole number.')
      .positive('Must be more than 0.')
      .nullable(),
  )
