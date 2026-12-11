import { ThemeProvider } from '@emotion/react'
import { render, screen } from '@testing-library/react'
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
  it('lists the areas with links to their day plans', async () => {
    vi.mocked(listAreas).mockResolvedValue([roma, { ...roma, id: 2, name: 'Kabulonga', inverterLimitWatts: null }])
    renderAt('/')

    expect(await screen.findByRole('link', { name: 'Roma, Lusaka' })).toHaveAttribute('href', '/areas/1/plan')
    expect(screen.getByText('3 kW inverter')).toBeInTheDocument()
    expect(screen.getByText('No inverter')).toBeInTheDocument()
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
    await user.type(await screen.findByLabelText(/Inverter size/), 'lots')
    await user.click(screen.getByRole('button', { name: 'Add area' }))

    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Area name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(/Inverter size/)).toHaveAccessibleDescription(
      'Optional. The most your inverter or solar system can run at once, such as 3000. Leave it empty if you don’t have one. Enter a number of watts, like 3000.',
    )
    expect(createArea).not.toHaveBeenCalled()
  })

  it('creates the area and opens its schedule', async () => {
    vi.mocked(createArea).mockResolvedValue({ ...roma, id: 7, name: 'Kabulonga' })
    vi.mocked(getArea).mockResolvedValue({ ...roma, id: 7, name: 'Kabulonga', windows: [] })
    const user = userEvent.setup()
    renderAt('/')
    await user.type(await screen.findByLabelText('Area name'), '  Kabulonga ')
    await user.type(screen.getByLabelText(/Inverter size/), '5000')
    await user.click(screen.getByRole('button', { name: 'Add area' }))

    expect(await screen.findByRole('heading', { name: 'Kabulonga' })).toBeInTheDocument()
    expect(createArea).toHaveBeenCalledWith({ name: 'Kabulonga', inverterLimitWatts: 5000 })
    expect(screen.getByText('Added Kabulonga. Next, set when it has power.')).toBeInTheDocument()
    expect(getArea).toHaveBeenCalledWith(7)
  })

  it('shows the API’s own field errors', async () => {
    vi.mocked(createArea).mockRejectedValue(
      new ApiError('validation_failed', 422, { name: ['This value is too long.'] }),
    )
    const user = userEvent.setup()
    renderAt('/')
    await user.type(await screen.findByLabelText('Area name'), 'Roma')
    await user.click(screen.getByRole('button', { name: 'Add area' }))

    expect(await screen.findByText('This value is too long.')).toBeInTheDocument()
    expect(createArea).toHaveBeenCalledWith({ name: 'Roma', inverterLimitWatts: null })
  })
})
