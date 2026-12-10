import type { RouteObject } from 'react-router'
import { ErrorPage } from './routes/ErrorPage'
import { Home } from './routes/Home'
import { homeLoader } from './routes/home.loader'
import { Layout } from './routes/Layout'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [{ index: true, element: <Home />, loader: homeLoader }],
  },
]
