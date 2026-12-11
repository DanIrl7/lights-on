import styled from '@emotion/styled'
import { Link, NavLink, Outlet } from 'react-router'

const Header = styled.header`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: ${(p) => p.theme.space(4)};
  padding: ${(p) => p.theme.space(4)};
  border-bottom: 1px solid ${(p) => p.theme.colors.surface};
  h1 {
    margin: 0;
    font-size: 1.25rem;
  }
  h1 a {
    color: inherit;
    text-decoration: none;
  }
  nav {
    display: flex;
    gap: ${(p) => p.theme.space(4)};
  }
  nav a {
    color: ${(p) => p.theme.colors.muted};
    text-decoration: none;
  }
  nav a[aria-current='page'] {
    color: ${(p) => p.theme.colors.text};
    text-decoration: underline;
    text-underline-offset: 6px;
  }
`

const Main = styled.main`
  padding: ${(p) => p.theme.space(4)};
  max-width: 1100px;
  margin: 0 auto;
`

export function Layout() {
  return (
    <>
      <Header>
        <h1>
          <Link to="/">Lights On</Link>
        </h1>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Areas
          </NavLink>
          <NavLink to="/appliances">Appliances</NavLink>
        </nav>
      </Header>
      <Main>
        <Outlet />
      </Main>
    </>
  )
}
