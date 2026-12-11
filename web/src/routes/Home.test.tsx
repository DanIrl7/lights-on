import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { getArea, listAreas } from '../api/endpoints'
import { routes } from '../router'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

const roma = { id: 1, name: 'Roma, Lusaka', inverterLimitWatts: 3000, createdAt: '2026-12-11T13:21:37+00:00' }

const renderAt = (path: string) =>
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </ThemeProvider>,
  )

beforeEach(() => {
  vi.resetAllMocks()
})

describe('home route', () => {
  it('lists the areas with links to their schedules', async () => {
    vi.mocked(listAreas).mockResolvedValue([roma, { ...roma, id: 2, name: 'Kabulonga', inverterLimitWatts: null }])
    renderAt('/')

    expect(await screen.findByRole('link', { name: 'Roma, Lusaka' })).toHaveAttribute('href', '/areas/1/schedule')
    expect(screen.getByText('3 kW inverter')).toBeInTheDocument()
    expect(screen.getByText('No inverter limit')).toBeInTheDocument()
  })

  it('says when there are no areas yet', async () => {
    vi.mocked(listAreas).mockResolvedValue([])
    renderAt('/')

    expect(await screen.findByText('No areas yet.')).toBeInTheDocument()
  })

  it('renders the error page for unknown routes', async () => {
    renderAt('/nope')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})

describe('area schedule route', () => {
  it('shows the power windows for each weekday', async () => {
    vi.mocked(getArea).mockResolvedValue({
      ...roma,
      windows: [
        { weekday: 'mon', start: 300, end: 540 },
        { weekday: 'mon', start: 1020, end: 1260 },
        { weekday: 'tue', start: 540, end: 1440 },
      ],
    })
    renderAt('/areas/1/schedule')

    expect(await screen.findByRole('heading', { name: 'Roma, Lusaka' })).toBeInTheDocument()
    const monday = screen.getByRole('row', { name: /Monday/ })
    expect(within(monday).getByText('05:00–09:00, 17:00–21:00')).toBeInTheDocument()
    expect(within(monday).getByText('8 h')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Tuesday/ })).getByText('09:00–24:00')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Sunday/ })).getByText('No power')).toBeInTheDocument()
    expect(getArea).toHaveBeenCalledWith(1)
  })

  it('shows not found for an unknown area', async () => {
    vi.mocked(getArea).mockRejectedValue(new ApiError('not_found', 404))
    renderAt('/areas/999/schedule')

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
