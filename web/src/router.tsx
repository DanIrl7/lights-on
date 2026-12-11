import type { RouteObject } from 'react-router'
import { Loading } from './components/Loading'
import { areaLoader } from './routes/area.loader'
import { AreaSchedule } from './routes/AreaSchedule'
import { ErrorPage } from './routes/ErrorPage'
import { Home } from './routes/Home'
import { homeAction } from './routes/home.action'
import { homeLoader } from './routes/home.loader'
import { Layout } from './routes/Layout'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Home />, loader: homeLoader, action: homeAction, hydrateFallbackElement: <Loading /> },
      {
        path: 'areas/:id/schedule',
        element: <AreaSchedule />,
        loader: areaLoader,
        hydrateFallbackElement: <Loading />,
      },
    ],
  },
]
