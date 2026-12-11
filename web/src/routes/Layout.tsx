import styled from '@emotion/styled'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { BusyIndicator } from '../components/BusyIndicator'
import { Toaster } from '../components/Toaster'
import { focusHeading } from '../lib/focus'

const Header = styled.header`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: ${(p) => p.theme.space(4)};
  padding: ${(p) => p.theme.space(4)};
  border-bottom: 1px solid ${(p) => p.theme.colors.border};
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
  nav a:hover {
    color: ${(p) => p.theme.colors.text};
  }
  nav a[aria-current='page'] {
    color: ${(p) => p.theme.colors.text};
    text-decoration: underline;
    text-decoration-color: ${(p) => p.theme.colors.accent};
    text-decoration-thickness: 2px;
    text-underline-offset: 6px;
  }
`

const Main = styled.main`
  padding: ${(p) => p.theme.space(4)};
  max-width: 1100px;
  margin: 0 auto;
  /* The heading is focused after moving to another page; the move itself is the visible change. */
  h2[tabindex='-1']:focus {
    outline: none;
  }
`

/** After moving to another page, puts focus on its heading so screen readers announce where you are. */
function useFocusHeadingOnPageChange() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    focusHeading()
  }, [pathname])
}

export function Layout() {
  useFocusHeadingOnPageChange()
  return (
    <>
      <BusyIndicator />
      <ScrollRestoration />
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
      <Toaster />
    </>
  )
}
