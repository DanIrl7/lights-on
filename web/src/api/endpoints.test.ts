import { AxiosError, type AxiosAdapter } from 'axios'
import { afterEach, describe, expect, it } from 'vitest'
import { ApiError, api } from './client'
import { getArea, listAreas } from './endpoints'

const originalAdapter = api.defaults.adapter

/** Answers every request with the given status and body, the way the Symfony API would. */
function respondWith(status: number, data: unknown) {
  const adapter: AxiosAdapter = async (config) => {
    const response = { data, status, statusText: '', headers: {}, config }
    if (status >= 400) {
      throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response)
    }
    return response
  }
  api.defaults.adapter = adapter
}

afterEach(() => {
  api.defaults.adapter = originalAdapter
})

describe('endpoints', () => {
  it('parses an area with its windows', async () => {
    respondWith(200, {
      id: 1,
      name: 'Roma, Lusaka',
      inverterLimitWatts: 3000,
      createdAt: '2026-12-11T13:21:37+00:00',
      windows: [{ weekday: 'mon', start: 300, end: 540 }],
    })

    const area = await getArea(1)

    expect(area.windows).toEqual([{ weekday: 'mon', start: 300, end: 540 }])
  })

  it('fails loudly when the API returns an unexpected shape', async () => {
    respondWith(200, [{ id: '1', name: 'Roma' }])

    await expect(listAreas()).rejects.toThrow()
  })

  it('turns a 422 into an ApiError with per-field messages', async () => {
    respondWith(422, { error: 'validation_failed', fields: { name: ['This value should not be blank.'] } })

    const error = await listAreas().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 422,
      message: 'validation_failed',
      fields: { name: ['This value should not be blank.'] },
    })
  })
})
