import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

/** Taps a task on the ring and returns it with the panel of buttons that opens for it. */
async function tapTask(user: ReturnType<typeof userEvent.setup>, name: string) {
  const slider = await screen.findByRole('slider', { name })
  await user.click(slider.querySelector('path')!)
  return { slider, panel: screen.getByRole('region', { name: `Change ${name}` }) }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getPlan).mockResolvedValue(mondayPlan)
  vi.mocked(listAppliances).mockResolvedValue([pump, iron])
})

describe('ring clock task panel', () => {
  it('opens buttons for a tapped task, and moves it with them in one save', async () => {
    vi.mocked(moveTask).mockResolvedValue({ ...pumpTask, start: 390 })
    const user = renderPlan()
    const { slider, panel } = await tapTask(user, 'Borehole pump')
    expect(panel).toHaveTextContent('Borehole pump06:00–07:00 · With power')

    const later = within(panel).getByRole('button', { name: '15 min later →' })
    await user.click(later)
    await user.click(later)

    expect(slider).toHaveAttribute('aria-valuetext', '06:30 to 07:30, with power')
    expect(panel).toHaveTextContent('06:30–07:30')
    await vi.waitFor(() => expect(moveTask).toHaveBeenCalledWith(7, { start: 390, minutes: 60 }))
    expect(moveTask).toHaveBeenCalledTimes(1)
  })

  it('changes how long a task runs', async () => {
    vi.mocked(moveTask).mockResolvedValue({ ...pumpTask, minutes: 75 })
    const user = renderPlan()
    const { slider, panel } = await tapTask(user, 'Borehole pump')

    await user.click(within(panel).getByRole('button', { name: '+ 15 min longer' }))

    expect(slider).toHaveAttribute('aria-valuetext', '06:00 to 07:15, with power')
    await vi.waitFor(() => expect(moveTask).toHaveBeenCalledWith(7, { start: 360, minutes: 75 }))
  })

  it('finds a time with power and shows where the task went', async () => {
    const suggested: Task = { ...ironTask, start: 1020, status: 'ok', outageMinutes: 0 }
    vi.mocked(moveTask).mockResolvedValueOnce(ironTask).mockResolvedValueOnce(suggested)
    vi.mocked(suggestSlot).mockResolvedValue(1020)
    const user = renderPlan()
    const { panel } = await tapTask(user, 'Iron')
    expect(panel).toHaveTextContent('15 min without power')

    await user.click(within(panel).getByRole('button', { name: 'Find a time with power' }))

    expect(await within(panel).findByText('Iron moved to 17:00 to 20:00, with power.')).toBeInTheDocument()
    expect(moveTask).toHaveBeenLastCalledWith(8, { start: 1020, minutes: 180 })
  })

  it('opens from the keyboard with Enter, and Escape goes back to the task', async () => {
    const user = renderPlan()
    const slider = await screen.findByRole('slider', { name: 'Borehole pump' })
    slider.focus()
    expect(screen.queryByRole('region', { name: 'Change Borehole pump' })).not.toBeInTheDocument()

    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: '← 15 min earlier' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'Change Borehole pump' })).not.toBeInTheDocument()
    expect(slider).toHaveFocus()
  })

  it('opens the same buttons from Change in the task list, with focus on them', async () => {
    const user = renderPlan()
    const table = await screen.findByRole('table', { name: 'Tasks' })

    await user.click(within(table).getByRole('button', { name: 'Change Iron at 06:15' }))

    const panel = screen.getByRole('region', { name: 'Change Iron' })
    expect(within(panel).getByRole('button', { name: '← 15 min earlier' })).toHaveFocus()
  })

  it('removes a task and closes its buttons', async () => {
    vi.mocked(deleteTask).mockResolvedValue(undefined)
    const user = renderPlan()
    const { slider, panel } = await tapTask(user, 'Borehole pump')

    await user.click(within(panel).getByRole('button', { name: 'Remove' }))

    expect(slider).not.toBeInTheDocument()
    expect(panel).not.toBeInTheDocument()
    await vi.waitFor(() => expect(deleteTask).toHaveBeenCalledWith(7))
  })
})
