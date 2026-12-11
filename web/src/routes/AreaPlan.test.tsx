import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { createTask, deleteTask, getPlan, listAppliances } from '../api/endpoints'
import { today } from '../lib/date'
import { routes } from '../router'
import { iron, mondayPlan, pump } from '../test/fixtures'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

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
  vi.mocked(listAppliances).mockResolvedValue([pump, iron])
})

describe('day plan route', () => {
  it('shows the day, its power and its tasks with their conflict status in words', async () => {
    renderPlan('/areas/1/plan?date=2026-12-14')

    expect(await screen.findByRole('heading', { name: 'Monday, 14 December 2026' })).toBeInTheDocument()
    expect(getPlan).toHaveBeenCalledWith(1, '2026-12-14')
    expect(screen.getByText(/Power on 05:00–09:00 and 17:00–21:00\./)).toBeInTheDocument()
    expect(
      screen.getByText('Too much running at once 06:15–07:00: more than the 1.5 kW your inverter can run.'),
    ).toBeInTheDocument()

    const rows = within(screen.getByRole('table', { name: 'Tasks' }))
      .getAllByRole('row')
      .slice(1)
    expect(rows.map((row) => row.textContent)).toEqual([
      'Borehole pumpFill the tank06:00–07:00750 WWith powerChangeRemove',
      'Iron06:15–09:151.2 kW15 min without powerChangeRemove',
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

    expect(
      await screen.findByText('Nothing planned for this day yet. Add a task below, then move it around the clock.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Too much running at once/)).not.toBeInTheDocument()
  })

  it('adds a task, starting from the appliance’s usual run time', async () => {
    vi.mocked(createTask).mockResolvedValue(mondayPlan.tasks[1])
    const user = renderPlan('/areas/1/plan?date=2026-12-14')
    const form = await screen.findByRole('form', { name: 'Add a task' })

    expect(within(form).getByLabelText('Start')).toHaveValue('05:00')
    await user.selectOptions(within(form).getByLabelText('Appliance'), 'Iron (1.2 kW)')
    expect(within(form).getByLabelText('How long (minutes)')).toHaveValue(45)
    await user.clear(within(form).getByLabelText('Start'))
    await user.type(within(form).getByLabelText('Start'), '17:30')
    await user.type(within(form).getByLabelText(/Note/), ' Work shirts ')
    await user.click(within(form).getByRole('button', { name: 'Add task' }))

    await vi.waitFor(() => expect(within(form).getByLabelText('Appliance')).toHaveValue(''))
    expect(createTask).toHaveBeenCalledWith(1, {
      applianceId: 5,
      date: '2026-12-14',
      start: 1050,
      minutes: 45,
      note: 'Work shirts',
    })
    expect(getPlan).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Added Iron at 06:15.')).toBeInTheDocument()
  })

  it('checks the task before sending it', async () => {
    const user = renderPlan('/areas/1/plan?date=2026-12-14')
    const form = await screen.findByRole('form', { name: 'Add a task' })

    await user.click(within(form).getByRole('button', { name: 'Add task' }))
    await vi.waitFor(() =>
      expect(within(form).getByLabelText('Appliance')).toHaveAccessibleDescription('Choose an appliance.'),
    )

    await user.selectOptions(within(form).getByLabelText('Appliance'), 'Borehole pump (750 W)')
    await user.clear(within(form).getByLabelText('Start'))
    await user.type(within(form).getByLabelText('Start'), '23:30')
    await user.click(within(form).getByRole('button', { name: 'Add task' }))
    await vi.waitFor(() =>
      expect(within(form).getByLabelText('How long (minutes)')).toHaveAccessibleDescription(
        'The task has to finish by midnight.',
      ),
    )
    expect(createTask).not.toHaveBeenCalled()
  })

  it('shows the API’s errors on the form', async () => {
    vi.mocked(createTask).mockRejectedValue(
      new ApiError('validation_failed', 422, { applianceId: ['Unknown appliance.'] }),
    )
    const user = renderPlan('/areas/1/plan?date=2026-12-14')
    const form = await screen.findByRole('form', { name: 'Add a task' })

    await user.selectOptions(within(form).getByLabelText('Appliance'), 'Iron (1.2 kW)')
    await user.click(within(form).getByRole('button', { name: 'Add task' }))

    expect(await within(form).findByText('Unknown appliance.')).toBeInTheDocument()
  })

  it('deletes a task, says so, and puts it back with Undo', async () => {
    vi.mocked(deleteTask).mockResolvedValue(undefined)
    vi.mocked(createTask).mockResolvedValue(mondayPlan.tasks[0])
    const user = renderPlan('/areas/1/plan?date=2026-12-14')

    await user.click(await screen.findByRole('button', { name: 'Remove Borehole pump at 06:00' }))

    expect(await screen.findByText('Removed Borehole pump (06:00–07:00).')).toBeInTheDocument()
    expect(deleteTask).toHaveBeenCalledWith(7)

    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(await screen.findByText('Added Borehole pump at 06:00.')).toBeInTheDocument()
    expect(createTask).toHaveBeenCalledWith(1, {
      applianceId: 1,
      date: '2026-12-14',
      start: 360,
      minutes: 60,
      note: 'Fill the tank',
    })
  })

  it('takes a task off the page at once, and brings it back with a message if it can’t be removed', async () => {
    vi.mocked(deleteTask).mockRejectedValue(new ApiError('Server error', 500))
    const user = renderPlan('/areas/1/plan?date=2026-12-14')
    const table = await screen.findByRole('table', { name: 'Tasks' })

    await user.click(within(table).getByRole('button', { name: 'Remove Borehole pump at 06:00' }))

    expect(await screen.findByText('Borehole pump couldn’t be removed. Please try again.')).toBeInTheDocument()
    expect(await within(table).findByRole('rowheader', { name: /Borehole pump/ })).toBeInTheDocument()
  })

  it('downloads the day as a calendar file and says what to do with it', async () => {
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:day')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const user = renderPlan('/areas/1/plan?date=2026-12-14')

    await user.click(await screen.findByRole('button', { name: 'Add this day to my calendar' }))

    const file = click.mock.contexts[0] as HTMLAnchorElement
    expect(file.download).toBe('lights-on-2026-12-14.ics')
    const blob = createObjectURL.mock.calls[0][0]
    expect(blob.type).toBe('text/calendar')
    expect(await blob.text()).toContain('SUMMARY:Borehole pump')
    expect(
      screen.getByText('Downloaded lights-on-2026-12-14.ics. Open it to add this day to your calendar.'),
    ).toBeInTheDocument()
    click.mockRestore()
    vi.unstubAllGlobals()
  })

  it('points to the appliances page when there are none', async () => {
    vi.mocked(listAppliances).mockResolvedValue([])
    renderPlan('/areas/1/plan?date=2026-12-14')

    expect(await screen.findByRole('link', { name: 'add an appliance' })).toHaveAttribute('href', '/appliances')
    expect(screen.queryByRole('form', { name: 'Add a task' })).not.toBeInTheDocument()
  })

  it('shows not found for an unknown area', async () => {
    vi.mocked(getPlan).mockRejectedValue(new ApiError('not_found', 404))
    renderPlan('/areas/999/plan')

    expect(await screen.findByRole('heading', { name: 'We couldn’t find that area' })).toBeInTheDocument()
  })
})
