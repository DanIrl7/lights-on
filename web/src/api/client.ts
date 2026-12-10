import axios, { AxiosError } from 'axios'

/** Error shape returned by the Symfony API, normalised for the UI. */
export class ApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string[]>

  constructor(message: string, status: number, fields: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api',
  headers: { Accept: 'application/json' },
})

api.interceptors.response.use(undefined, (error: AxiosError<{ error?: string; fields?: Record<string, string[]> }>) => {
  const data = error.response?.data
  return Promise.reject(new ApiError(data?.error ?? error.message, error.response?.status ?? 0, data?.fields))
})

export type Health = { status: 'ok' }

export const getHealth = () => api.get<Health>('/health').then((r) => r.data)
