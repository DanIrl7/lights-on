import styled from '@emotion/styled'
import { Link, useLoaderData } from 'react-router'
import { formatWatts } from '../lib/format'
import type { homeLoader } from './home.loader'

const AreaList = styled.ul`
  list-style: none;
  padding: 0;
  display: grid;
  gap: ${(p) => p.theme.space(2)};
  li {
    display: flex;
    justify-content: space-between;
    gap: ${(p) => p.theme.space(4)};
    padding: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
    background: ${(p) => p.theme.colors.surface};
    border-radius: ${(p) => p.theme.radius};
  }
  a {
    color: inherit;
    font-weight: 600;
  }
`

const Muted = styled.span`
  color: ${(p) => p.theme.colors.muted};
`

export function Home() {
  const { areas } = useLoaderData<typeof homeLoader>()
  return (
    <section aria-labelledby="areas-title">
      <h2 id="areas-title">Your areas</h2>
      <p>Pick the area whose load-shedding schedule you follow.</p>
      {areas.length === 0 ? (
        <p>No areas yet.</p>
      ) : (
        <AreaList>
          {areas.map((area) => (
            <li key={area.id}>
              <Link to={`/areas/${area.id}/schedule`}>{area.name}</Link>
              <Muted>
                {area.inverterLimitWatts === null
                  ? 'No inverter limit'
                  : `${formatWatts(area.inverterLimitWatts)} inverter`}
              </Muted>
            </li>
          ))}
        </AreaList>
      )}
    </section>
  )
}
