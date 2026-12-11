import styled from '@emotion/styled'
import { useId, useState } from 'react'
import { dayNames } from '../lib/format'
import { parseSchedule, type ImportResult } from '../lib/scheduleImport'
import { formatMinutes } from '../lib/time'
import { weekdays, type PowerWindow } from '../schemas/api'

const Details = styled.details`
  margin: ${(p) => p.theme.space(4)} 0;
  padding: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
  background: ${(p) => p.theme.colors.surface};
  border-radius: ${(p) => p.theme.radius};
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  .body {
    display: grid;
    gap: ${(p) => p.theme.space(2)};
    margin-top: ${(p) => p.theme.space(3)};
  }
  label {
    font-weight: 600;
  }
  .hint {
    margin: 0;
    color: ${(p) => p.theme.colors.muted};
    font-size: 0.875rem;
  }
  textarea {
    font-family: ui-monospace, monospace;
  }
  button {
    justify-self: start;
  }
  .problems {
    color: ${(p) => p.theme.colors.warning};
  }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: ${(p) => p.theme.space(1)} ${(p) => p.theme.space(4)};
    margin: 0;
  }
  dt {
    font-weight: 600;
  }
  dd {
    margin: 0;
  }
`

/** Paste a published schedule, preview what was understood, then hand the windows to the editor. */
export function ScheduleImport({ onUse }: { onUse: (windows: PowerWindow[]) => void }) {
  const id = useId()
  const [text, setText] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)

  return (
    <Details>
      <summary>Paste a schedule from a message or website</summary>
      <div className="body">
        <label htmlFor={id}>Schedule text</label>
        <p className="hint" id={`${id}-hint`}>
          One line per day or group of days, for example “Mon–Fri 05:00–09:00, 17:00–21:00” or “Sat 22:00–02:00”. A time
          that runs past midnight carries on into the next day.
        </p>
        <textarea
          id={id}
          rows={6}
          value={text}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            setText(e.target.value)
            setResult(null)
          }}
        />
        <button type="button" onClick={() => setResult(parseSchedule(text))}>
          Preview
        </button>
        <div aria-live="polite">
          {result && (
            <>
              {result.problems.length > 0 && (
                <ul className="problems" aria-label="Lines that couldn’t be read">
                  {result.problems.map((p) => (
                    <li key={p.line}>
                      Line {p.line}, “{p.text}”: {p.message}
                    </li>
                  ))}
                </ul>
              )}
              {result.windows.length === 0 ? (
                <p>No power times found in that text.</p>
              ) : (
                <>
                  <dl aria-label="Preview of the imported week">
                    {weekdays.map((day) => {
                      const windows = result.windows.filter((w) => w.weekday === day)
                      return [
                        <dt key={`${day}-name`}>{dayNames[day]}</dt>,
                        <dd key={`${day}-windows`}>
                          {windows.length === 0
                            ? 'No power'
                            : windows.map((w) => `${formatMinutes(w.start)}–${formatMinutes(w.end)}`).join(', ')}
                        </dd>,
                      ]
                    })}
                  </dl>
                  <button
                    type="button"
                    onClick={() => {
                      onUse(result.windows)
                      setResult(null)
                      setText('')
                    }}
                  >
                    Replace the schedule with this
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </Details>
  )
}
