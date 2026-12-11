import type { Page, Route } from '@playwright/test'

// One area with two power windows on Monday 14 December 2026, and one appliance.
const area = { id: 1, name: 'Roma, Lusaka', inverterLimitWatts: 3000, createdAt: '2026-12-11T00:00:00+00:00' }
const powerOn = [
  { start: 300, end: 540 },
  { start: 1020, end: 1260 },
]
const outages = [
  { start: 0, end: 300 },
  { start: 540, end: 1020 },
  { start: 1260, end: 1440 },
]
const pump = { id: 1, name: 'Borehole pump', watts: 750, defaultMinutes: 60, essential: true }

type Stored = { id: number; start: number; minutes: number }

/** Enough of the API's ConflictDetector for these two windows. */
function withStatus(task: Stored) {
  const end = task.start + task.minutes
  const powered = powerOn.reduce((sum, w) => sum + Math.max(0, Math.min(end, w.end) - Math.max(task.start, w.start)), 0)
  const outageMinutes = task.minutes - powered
  const status = outageMinutes === 0 ? 'ok' : powered === 0 ? 'outage' : 'partial'
  return { ...task, appliance: pump, date: '2026-12-14', note: '', status, outageMinutes }
}

// The app calls the API on another origin, so answers carry CORS headers and preflights are answered.
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
}
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, json: body, headers: cors })

/** Serves the Lights On API from memory for one page, with a pump task at 06:00–07:00. */
export async function fakeApi(page: Page) {
  const tasks = new Map<number, Stored>([[7, { id: 7, start: 360, minutes: 60 }]])

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const id = Number(/\/tasks\/(\d+)/.exec(url.pathname)?.[1])
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (url.pathname.endsWith('/areas/1/plan')) {
      return json(route, {
        date: url.searchParams.get('date'),
        area,
        powerOn,
        outages,
        tasks: [...tasks.values()].map(withStatus),
        load: [{ start: 0, end: 1440, watts: 0 }],
        overLimit: [],
      })
    }
    if (url.pathname.endsWith('/appliances')) return json(route, [pump])
    if (url.pathname.endsWith('/suggest')) return json(route, { start: 1020 })
    if (request.method() === 'PATCH' && tasks.has(id)) {
      const task = { ...tasks.get(id)!, ...(request.postDataJSON() as Omit<Stored, 'id'>) }
      tasks.set(id, task)
      return json(route, withStatus(task))
    }
    if (request.method() === 'DELETE' && tasks.delete(id)) return route.fulfill({ status: 204, headers: cors })
    return json(route, { error: 'not_found' }, 404)
  })
}
