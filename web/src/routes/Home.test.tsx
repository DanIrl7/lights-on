import { ThemeProvider } from '@emotion/react'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, getHealth } from '../api/client'
import { routes } from '../router'
import { theme } from '../theme/theme'

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  getHealth: vi.fn(),
}))

const renderAt = (path: string) =>
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </ThemeProvider>,
  )

describe('home route', () => {
  it('shows the API as online when the health check passes', async () => {
    vi.mocked(getHealth).mockResolvedValue({ status: 'ok' })
    renderAt('/')
    expect(await screen.findByRole('status')).toHaveTextContent('API: online')
  })

  it('shows the API as offline when the health check fails', async () => {
    vi.mocked(getHealth).mockRejectedValue(new ApiError('down', 0))
    renderAt('/')
    expect(await screen.findByRole('status')).toHaveTextContent('API: offline')
  })

  it('renders the error page for unknown routes', async () => {
    renderAt('/nope')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
