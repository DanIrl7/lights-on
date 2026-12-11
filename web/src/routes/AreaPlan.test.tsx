import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { getPlan } from '../api/endpoints'
import { today } from '../lib/date'
import { routes } from '../router'
import type { Plan } from '../schemas/api'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

const pump = { id: 1, name: 'Borehole pump', watts: 750, defaultMinutes: 60, essential: true }
const iron = { id: 5, name: 'Iron', watts: 1200, defaultMinutes: 45, essential: false }

export const mondayPlan: Plan = {
  date: '2026-12-14',
  area: { id: 1, name: 'Roma, Lusaka', inverterLimitWatts: 1500, createdAt: '2026-12-11T13:21:37+00:00' },
  powerOn: [
    { start: 300, end: 540 },
    { start: 1020, end: 1260 },
  ],
  outages: [
    { start: 0, end: 300 },
    { start: 540, end: 1020 },
    { start: 1260, end: 1440 },
  ],
  tasks: [
    {
      id: 7,
      appliance: pump,
      date: '2026-12-14',
      start: 360,
      minutes: 60,
      note: 'Fill the tank',
      status: 'ok',
      outageMinutes: 0,
    },
    {
      id: 8,
      appliance: iron,
      date: '2026-12-14',
      start: 375,
      minutes: 180,
      note: '',
      status: 'partial',
      outageMinutes: 15,
    },
  ],
  load: [
    { start: 0, end: 360, watts: 0 },
    { start: 360, end: 375, watts: 750 },
    { start: 375, end: 420, watts: 1950 },
    { start: 420, end: 555, watts: 1200 },
    { start: 555, end: 1440, watts: 0 },
  ],
  overLimit: [{ start: 375, end: 420 }],
}

function renderPlan(path: string) {
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </ThemeProvider>,
  )
  return userEvent.setup()
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getPlan).mockImplementation(async (_id, date) => ({ ...mondayPlan, date }))
})

describe('day plan route', () => {
  it('shows the day, its power and its tasks with their conflict status in words', async () => {
    renderPlan('/areas/1/plan?date=2026-12-14')

    expect(await screen.findByRole('heading', { name: 'Monday, 14 December 2026' })).toBeInTheDocument()
    expect(getPlan).toHaveBeenCalledWith(1, '2026-12-14')
    expect(screen.getByText(/Power on 05:00–09:00, 17:00–21:00\./)).toBeInTheDocument()
    expect(screen.getByText('Over the 1.5 kW inverter limit 06:15–07:00.')).toBeInTheDocument()

    const rows = within(screen.getByRole('table', { name: 'Tasks' }))
      .getAllByRole('row')
      .slice(1)
    expect(rows.map((row) => row.textContent)).toEqual([
      'Borehole pumpFill the tank06:00–07:00750 WIn a power window',
      'Iron06:15–09:151.2 kW15 min in an outage',
    ])
  })

  it('moves between days through the URL', async () => {
    const user = renderPlan('/areas/1/plan?date=2026-12-31')

    await user.click(await screen.findByRole('link', { name: 'Next day →' }))
    expect(await screen.findByRole('heading', { name: 'Friday, 1 January 2027' })).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Day'))
    await user.type(screen.getByLabelText('Day'), '2026-12-25')
    await user.click(screen.getByRole('button', { name: 'Show' }))
    expect(await screen.findByRole('heading', { name: 'Friday, 25 December 2026' })).toBeInTheDocument()
    expect(getPlan).toHaveBeenLastCalledWith(1, '2026-12-25')
  })

  it.each(['/areas/1/plan', '/areas/1/plan?date=2026-02-30'])('falls back to today for %s', async (path) => {
    renderPlan(path)

    await screen.findByRole('heading', { name: 'Roma, Lusaka' })
    expect(getPlan).toHaveBeenCalledWith(1, today())
  })

  it('says when nothing is planned', async () => {
    vi.mocked(getPlan).mockResolvedValue({ ...mondayPlan, tasks: [], overLimit: [] })
    renderPlan('/areas/1/plan?date=2026-12-14')

    expect(await screen.findByText('No tasks planned for this day.')).toBeInTheDocument()
    expect(screen.queryByText(/inverter limit/)).not.toBeInTheDocument()
  })

  it('shows not found for an unknown area', async () => {
    vi.mocked(getPlan).mockRejectedValue(new ApiError('not_found', 404))
    renderPlan('/areas/999/plan')

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
