import { ThemeProvider } from '@emotion/react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createArea, listAppliances, listAreas } from '../api/endpoints'
import { showToast } from '../lib/toast'
import { routes } from '../router'
import { pump } from '../test/fixtures'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

const roma = { id: 1, name: 'Roma, Lusaka', inverterLimitWatts: 3000, createdAt: '2026-12-11T13:21:37+00:00' }

/** A promise the test settles when it wants, to hold the app in its busy state. */
function later<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

function renderApp() {
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes)} />
    </ThemeProvider>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listAreas).mockResolvedValue([roma])
  vi.mocked(listAppliances).mockResolvedValue([])
})

afterEach(() => {
  vi.useRealTimers()
})

describe('feedback while the app works', () => {
  it('says it is loading while the next page loads, then focuses and names that page', async () => {
    const appliances = later<(typeof pump)[]>()
    vi.mocked(listAppliances).mockReturnValue(appliances.promise)
    renderApp()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('link', { name: 'Appliances' }))
    expect(screen.getByText('Loading…')).toBeInTheDocument()

    appliances.resolve([pump])
    const heading = await screen.findByRole('heading', { name: 'Appliances' })
    await vi.waitFor(() => expect(heading).toHaveFocus())
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
    expect(document.title).toBe('Appliances · Lights On')
  })

  it('says it is saving while a change is sent', async () => {
    const saved = later<typeof roma>()
    vi.mocked(createArea).mockReturnValue(saved.promise)
    renderApp()
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Area name'), 'Kabulonga')
    await user.click(screen.getByRole('button', { name: 'Add area' }))

    expect(await screen.findByText('Saving…')).toBeInTheDocument()
  })

  it('shows a message for a few seconds, longer while the pointer is on it, and closes it on request', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderApp()
    await screen.findByRole('heading', { name: 'Your areas' })

    act(() => showToast('Saved Fridge.'))
    expect(screen.getByText('Saved Fridge.')).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(6000))
    expect(screen.queryByText('Saved Fridge.')).not.toBeInTheDocument()

    act(() => showToast('Added Kettle.'))
    fireEvent.mouseEnter(screen.getByText('Added Kettle.'))
    await act(() => vi.advanceTimersByTimeAsync(20_000))
    expect(screen.getByText('Added Kettle.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Close message' }))
    expect(screen.queryByText('Added Kettle.')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your areas' })).toHaveFocus()
  })

  it('explains a slow wait after a few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.mocked(listAppliances).mockReturnValue(new Promise(() => {}))
    renderApp()

    fireEvent.click(await screen.findByRole('link', { name: 'Appliances' }))
    const notice = screen.getAllByRole('status').find((el) => !el.closest('main'))!
    expect(notice).toHaveTextContent('')

    await act(() => vi.advanceTimersByTimeAsync(4000))
    expect(notice).toHaveTextContent(/Still working on it/)
  })
})
