import styled from '@emotion/styled'
import { useId, type InputHTMLAttributes } from 'react'

const Wrap = styled.div`
  display: grid;
  /* The input fills the field and shrinks with it, instead of growing to fit a long option in a list. */
  grid-template-columns: minmax(0, 1fr);
  gap: ${(p) => p.theme.space(1)};
  label {
    font-weight: 600;
  }
`

const Hint = styled.p`
  margin: 0;
  color: ${(p) => p.theme.colors.muted};
  font-size: 0.875rem;
`

const Error = styled.p`
  margin: 0;
  color: ${(p) => p.theme.colors.conflict};
  font-size: 0.875rem;
`

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  name: string
  hint?: string
  errors?: string[]
}

/** A labelled input whose hint and errors are announced with it. */
export function Field({ label, hint, errors, ...input }: FieldProps) {
  const id = useId()
  const invalid = Boolean(errors?.length)
  const describedBy = [hint && `${id}-hint`, invalid && `${id}-error`].filter(Boolean).join(' ')
  return (
    <Wrap>
      <label htmlFor={id}>{label}</label>
      {hint && <Hint id={`${id}-hint`}>{hint}</Hint>}
      <input id={id} aria-invalid={invalid || undefined} aria-describedby={describedBy || undefined} {...input} />
      {invalid && <Error id={`${id}-error`}>{errors?.join(' ')}</Error>}
    </Wrap>
  )
}
