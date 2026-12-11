import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { getArea, replaceWindows } from '../api/endpoints'
import { routes } from '../router'
import type { AreaDetail } from '../schemas/api'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

const roma: AreaDetail = {
  id: 1,
  name: 'Roma, Lusaka',
  inverterLimitWatts: 3000,
  createdAt: '2026-12-11T13:21:37+00:00',
  windows: [
    { weekday: 'mon', start: 300, end: 540 },
    { weekday: 'mon', start: 1020, end: 1260 },
    { weekday: 'tue', start: 540, end: 1440 },
  ],
}

function renderSchedule(path = '/areas/1/schedule') {
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </ThemeProvider>,
  )
  return userEvent.setup()
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getArea).mockResolvedValue(roma)
  vi.mocked(replaceWindows).mockResolvedValue(roma)
})

describe('area schedule route', () => {
  it('shows each day’s windows as times with the hours of power', async () => {
    renderSchedule()

    expect(await screen.findByRole('heading', { name: 'Roma, Lusaka' })).toBeInTheDocument()
    const monday = screen.getByRole('row', { name: /Monday/ })
    expect(within(monday).getByLabelText('Monday power time 1 starts')).toHaveValue('05:00')
    expect(within(monday).getByLabelText('Monday power time 2 ends')).toHaveValue('21:00')
    expect(within(monday).getByText('8 h')).toBeInTheDocument()
    // The end of the day shows as 00:00.
    expect(screen.getByLabelText('Tuesday power time 1 ends')).toHaveValue('00:00')
    expect(within(screen.getByRole('row', { name: /Tuesday/ })).getByText('15 h')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Sunday/ })).getByText('No power')).toBeInTheDocument()
  })

  it('saves the whole week, with added and removed windows', async () => {
    const user = renderSchedule()
    await user.click(await screen.findByRole('button', { name: 'Remove Monday power time 2' }))
    await user.click(screen.getByRole('button', { name: 'Add a power time on Sunday' }))
    await user.clear(screen.getByLabelText('Sunday power time 1 ends'))
    await user.type(screen.getByLabelText('Sunday power time 1 ends'), '12:30')
    await user.click(screen.getByRole('button', { name: 'Save schedule' }))

    await vi.waitFor(() =>
      expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent('Schedule saved.'),
    )
    expect(replaceWindows).toHaveBeenCalledWith(1, [
      { weekday: 'mon', start: 300, end: 540 },
      { weekday: 'tue', start: 540, end: 1440 },
      { weekday: 'sun', start: 360, end: 750 },
    ])
    expect(getArea).toHaveBeenCalledTimes(2)
  })

  it('shows the API’s error next to the window it is about', async () => {
    vi.mocked(replaceWindows).mockRejectedValue(
      new ApiError('validation_failed', 422, { 'windows[1]': ['Overlaps another window on the same day.'] }),
    )
    const user = renderSchedule()
    await user.click(await screen.findByRole('button', { name: 'Save schedule' }))

    const second = await screen.findByLabelText('Monday power time 2 starts')
    await vi.waitFor(() => expect(second).toHaveAccessibleDescription('Overlaps another window on the same day.'))
    expect(second).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Monday power time 1 starts')).not.toHaveAttribute('aria-invalid')
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent('')
  })

  it('imports a pasted schedule after a preview, then saves it', async () => {
    const user = renderSchedule()
    await user.click(await screen.findByText('Paste a schedule from a message or website'))
    await user.type(
      screen.getByLabelText('Schedule text'),
      'Mon-Fri 05:00-09:00{Enter}Sun 22:00-02:00{Enter}Power at 6',
    )
    await user.click(screen.getByRole('button', { name: 'Preview' }))

    const preview = screen.getByLabelText('Preview of the imported week')
    expect(within(preview).getByText('Monday').nextElementSibling).toHaveTextContent('00:00–02:00, 05:00–09:00')
    expect(within(preview).getByText('Saturday').nextElementSibling).toHaveTextContent('No power')
    expect(
      within(screen.getByRole('list', { name: 'Lines that couldn’t be read' })).getByRole('listitem'),
    ).toHaveTextContent('Line 3, “Power at 6”')

    await user.click(screen.getByRole('button', { name: 'Replace the schedule with this' }))
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent(
      'Check them, then save to keep them.',
    )
    expect(screen.getByLabelText('Monday power time 1 ends')).toHaveValue('02:00')
    expect(screen.getByLabelText('Sunday power time 1 starts')).toHaveValue('22:00')
    expect(replaceWindows).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Save schedule' }))
    await vi.waitFor(() =>
      expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent('Schedule saved.'),
    )
    expect(vi.mocked(replaceWindows).mock.calls[0][1]).toHaveLength(7)
  })

  it('shows not found for an unknown area', async () => {
    vi.mocked(getArea).mockRejectedValue(new ApiError('not_found', 404))
    renderSchedule('/areas/999/schedule')

    expect(await screen.findByRole('heading', { name: 'We couldn’t find that area' })).toBeInTheDocument()
  })
})
