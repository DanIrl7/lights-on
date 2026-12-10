import { isRouteErrorResponse, useRouteError } from 'react-router'

export function ErrorPage() {
  const error = useRouteError()
  const title = isRouteErrorResponse(error) && error.status === 404 ? 'Page not found' : 'Something went wrong'
  return (
    <section role="alert">
      <h2>{title}</h2>
      <a href="/">Back to start</a>
    </section>
  )
}
