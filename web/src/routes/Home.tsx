import { useLoaderData } from 'react-router'
import type { homeLoader } from './home.loader'

export function Home() {
  const { apiOnline } = useLoaderData<typeof homeLoader>()
  return (
    <section aria-labelledby="home-title">
      <h2 id="home-title">Plan your day around load-shedding</h2>
      <p role="status">API: {apiOnline ? 'online' : 'offline'}</p>
    </section>
  )
}
