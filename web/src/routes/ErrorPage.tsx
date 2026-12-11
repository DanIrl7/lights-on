import styled from '@emotion/styled'
import { isRouteErrorResponse, Link, useRevalidator, useRouteError } from 'react-router'
import { ApiError } from '../api/client'

const Actions = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${(p) => p.theme.space(4)};
`

/** What went wrong, in words, and whether trying again could help. */
function explain(error: unknown) {
  if (isRouteErrorResponse(error) && error.status === 404) {
    return error.data === 'Area not found'
      ? { title: 'We couldn’t find that area', text: 'It may have been removed. Choose one from your areas.' }
      : { title: 'We couldn’t find that page', text: 'The link may be old or mistyped.' }
  }
  if (error instanceof ApiError && error.status === 0) {
    return {
      title: 'Can’t reach the planner',
      text: 'Check that you’re connected to the internet, then try again. If nobody has used the planner for a while, it can take up to a minute to wake up.',
      retry: true,
    }
  }
  return { title: 'Something went wrong', text: 'Sorry, that didn’t work. Please try again in a moment.', retry: true }
}

export function ErrorPage() {
  const { title, text, retry } = explain(useRouteError())
  const revalidator = useRevalidator()
  const trying = revalidator.state !== 'idle'
  return (
    <section role="alert">
      <title>{`${title} · Lights On`}</title>
      <h2>{title}</h2>
      <p>{text}</p>
      <Actions>
        {retry && (
          <button type="button" disabled={trying} onClick={() => void revalidator.revalidate()}>
            {trying ? 'Trying again…' : 'Try again'}
          </button>
        )}
        <Link to="/">Go to your areas</Link>
      </Actions>
    </section>
  )
}
