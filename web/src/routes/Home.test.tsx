import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { createArea, getArea, listAreas } from '../api/endpoints'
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

describe('adding an area', () => {
  beforeEach(() => {
    vi.mocked(listAreas).mockResolvedValue([])
  })

  it('checks the form before calling the API', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.type(await screen.findByLabelText(/Inverter limit/), 'lots')
    await user.click(screen.getByRole('button', { name: 'Add area' }))

    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(/Inverter limit/)).toHaveAccessibleDescription(
      'Optional. Leave it empty if you have no inverter. Enter watts as a number.',
    )
    expect(createArea).not.toHaveBeenCalled()
  })

  it('creates the area and opens its schedule', async () => {
    vi.mocked(createArea).mockResolvedValue({ ...roma, id: 7, name: 'Kabulonga' })
    vi.mocked(getArea).mockResolvedValue({ ...roma, id: 7, name: 'Kabulonga', windows: [] })
    const user = userEvent.setup()
    renderAt('/')
    await user.type(await screen.findByLabelText('Name'), '  Kabulonga ')
    await user.type(screen.getByLabelText(/Inverter limit/), '5000')
    await user.click(screen.getByRole('button', { name: 'Add area' }))

    expect(await screen.findByRole('heading', { name: 'Kabulonga' })).toBeInTheDocument()
    expect(createArea).toHaveBeenCalledWith({ name: 'Kabulonga', inverterLimitWatts: 5000 })
    expect(getArea).toHaveBeenCalledWith(7)
  })

  it('shows the API’s own field errors', async () => {
    vi.mocked(createArea).mockRejectedValue(
      new ApiError('validation_failed', 422, { name: ['This value is too long.'] }),
    )
    const user = userEvent.setup()
    renderAt('/')
    await user.type(await screen.findByLabelText('Name'), 'Roma')
    await user.click(screen.getByRole('button', { name: 'Add area' }))

    expect(await screen.findByText('This value is too long.')).toBeInTheDocument()
    expect(createArea).toHaveBeenCalledWith({ name: 'Roma', inverterLimitWatts: null })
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
