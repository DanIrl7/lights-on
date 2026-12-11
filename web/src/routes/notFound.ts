import { data } from 'react-router'
import { ApiError } from '../api/client'

/** Turns the API's 404 for an area into the router's, so the error page says "Page not found". */
export async function orAreaNotFound<T>(request: Promise<T>): Promise<T> {
  try {
    return await request
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) throw data('Area not found', { status: 404 })
    throw error
  }
}
