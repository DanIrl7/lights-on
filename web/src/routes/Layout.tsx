import styled from '@emotion/styled'
import { Outlet } from 'react-router'

const Header = styled.header`
  padding: ${(p) => p.theme.space(4)};
  border-bottom: 1px solid ${(p) => p.theme.colors.surface};
  h1 {
    margin: 0;
    font-size: 1.25rem;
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
        <h1>Lights On</h1>
      </Header>
      <Main>
        <Outlet />
      </Main>
    </>
  )
}
