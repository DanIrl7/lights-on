import type { ActionFunctionArgs } from 'react-router'
import { replaceWindows } from '../api/endpoints'
import { apiFieldErrors, type FieldErrors } from '../lib/forms'
import type { PowerWindow } from '../schemas/api'

type Result = { ok: true; errors?: undefined } | { ok?: undefined; errors: FieldErrors }

/** Saves the whole week. The API validates it and answers per window, e.g. "windows[3].end". */
export async function scheduleAction({ request, params }: ActionFunctionArgs): Promise<Result> {
  // Our own editor sends this body; times it couldn't read arrive as null and fail the API's checks.
  const { windows } = (await request.json()) as { windows: PowerWindow[] }
  try {
    await replaceWindows(Number(params.id), windows)
    return { ok: true }
  } catch (error) {
    return { errors: apiFieldErrors(error) }
  }
}
