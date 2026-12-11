import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { deleteTask, getPlan, listAppliances, moveTask, suggestSlot } from '../api/endpoints'
import { routes } from '../router'
import type { Task } from '../schemas/api'
import { iron, mondayPlan, pump } from '../test/fixtures'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

const [pumpTask, ironTask] = mondayPlan.tasks

function renderPlan() {
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/areas/1/plan?date=2026-12-14'] })} />
    </ThemeProvider>,
  )
  return userEvent.setup()
}

/** Focuses a task on the ring, as Tab would. */
async function focusTask(name: string) {
  const slider = await screen.findByRole('slider', { name })
  slider.focus()
  return slider
}

const status = () => within(screen.getByRole('main')).getByRole('status')

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getPlan).mockResolvedValue(mondayPlan)
  vi.mocked(listAppliances).mockResolvedValue([pump, iron])
})

describe('ring clock keyboard', () => {
  it('moves and resizes a task at once, then saves it in one request', async () => {
    const moved: Task = { ...pumpTask, start: 390, minutes: 45 }
    vi.mocked(moveTask).mockResolvedValue(moved)
    const user = renderPlan()
    const slider = await focusTask('Borehole pump')
    expect(slider).toHaveAttribute('aria-valuetext', '06:00 to 07:00, with power')
    expect(slider).toHaveAccessibleDescription(/Tab to a task/)
    vi.mocked(getPlan).mockResolvedValue({ ...mondayPlan, tasks: [moved, ironTask] })

    await user.keyboard('{ArrowRight}{ArrowRight}{Shift>}{ArrowLeft}{/Shift}')
    expect(slider).toHaveAttribute('aria-valuetext', '06:30 to 07:15, with power')
    expect(slider).toHaveAttribute('aria-valuenow', '390')
    expect(moveTask).not.toHaveBeenCalled()

    await vi.waitFor(() => expect(getPlan).toHaveBeenCalledTimes(2))
    expect(moveTask).toHaveBeenCalledTimes(1)
    expect(moveTask).toHaveBeenCalledWith(7, { start: 390, minutes: 45 })
    expect(slider).toHaveAttribute('aria-valuetext', '06:30 to 07:15, with power')
    expect(slider).toHaveFocus()
  })

  it('shows the load where the focused task starts, following it as it moves', async () => {
    vi.mocked(moveTask).mockResolvedValue(pumpTask)
    const user = renderPlan()
    const load = await screen.findByRole('region', { name: 'Power use' })
    expect(load).toHaveTextContent(/^Busiest time, 06:15/)

    await focusTask('Borehole pump')
    expect(load).toHaveTextContent('At 06:00: using 750 W. Your inverter can run 1.5 kW.')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(load).toHaveTextContent('At 06:30: using 1.95 kW. Your inverter can run 1.5 kW, so that’s too much.')
  })

  it('shows a move into an outage before the API answers', async () => {
    vi.mocked(moveTask).mockResolvedValue({ ...pumpTask, start: 1380, status: 'outage', outageMinutes: 60 })
    const user = renderPlan()
    const slider = await focusTask('Borehole pump')

    await user.keyboard('{End}')

    expect(slider).toHaveAttribute('aria-valuetext', '23:00 to 24:00, without power')
    expect(slider.querySelector('path')).toHaveAttribute('fill', theme.colors.conflict)
  })

  it('rolls a rejected move back and says why', async () => {
    vi.mocked(moveTask).mockRejectedValue(
      new ApiError('validation_failed', 422, { start: ['Must be a multiple of 15.'] }),
    )
    const user = renderPlan()
    const slider = await focusTask('Borehole pump')

    await user.keyboard('{ArrowRight}')
    expect(slider).toHaveAttribute('aria-valuetext', '06:15 to 07:15, with power')

    await vi.waitFor(() =>
      expect(status()).toHaveTextContent(
        'Borehole pump couldn’t be moved. Must be a multiple of 15. It stays at 06:00 to 07:00.',
      ),
    )
    expect(slider).toHaveAttribute('aria-valuetext', '06:00 to 07:00, with power')
  })

  it('moves a task to the suggested slot with S', async () => {
    const suggested: Task = { ...ironTask, start: 1020, status: 'ok', outageMinutes: 0 }
    vi.mocked(moveTask).mockResolvedValueOnce(ironTask).mockResolvedValueOnce(suggested)
    vi.mocked(suggestSlot).mockResolvedValue(1020)
    const user = renderPlan()
    await focusTask('Iron')

    await user.keyboard('s')

    await vi.waitFor(() => expect(status()).toHaveTextContent('Iron moved to 17:00 to 20:00, with power.'))
    // The power-use bar follows the task to its new time, as it does for arrow-key moves.
    expect(screen.getByRole('region', { name: 'Power use' })).toHaveTextContent(/^At 17:00:/)
    expect(suggestSlot).toHaveBeenCalledWith(8)
    expect(moveTask).toHaveBeenLastCalledWith(8, { start: 1020, minutes: 180 })
  })

  it('says when no slot is long enough', async () => {
    vi.mocked(moveTask).mockResolvedValue(ironTask)
    vi.mocked(suggestSlot).mockResolvedValue(null)
    const user = renderPlan()
    await focusTask('Iron')

    await user.keyboard('S')

    await vi.waitFor(() =>
      expect(status()).toHaveTextContent(
        'Iron couldn’t be moved. There’s no time with power long enough for it on this day. It stays at 06:15 to 09:15.',
      ),
    )
  })

  it('deletes a task with Delete and keeps focus on the clock', async () => {
    vi.mocked(deleteTask).mockResolvedValue(undefined)
    const user = renderPlan()
    await focusTask('Borehole pump')
    vi.mocked(getPlan).mockResolvedValue({ ...mondayPlan, tasks: [ironTask] })

    await user.keyboard('{Delete}')

    expect(screen.queryByRole('slider', { name: 'Borehole pump' })).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: /^24-hour clock/ })).toHaveFocus()
    await vi.waitFor(() => expect(deleteTask).toHaveBeenCalledWith(7))
    expect(await screen.findByText('Removed Borehole pump (06:00–07:00).')).toBeInTheDocument()
  })
})
