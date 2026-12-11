import { data, type RouteObject } from 'react-router'
import { Loading } from './components/Loading'
import { Appliances } from './routes/Appliances'
import { appliancesAction } from './routes/appliances.action'
import { appliancesLoader } from './routes/appliances.loader'
import { areaLoader } from './routes/area.loader'
import { AreaPlan } from './routes/AreaPlan'
import { AreaSchedule } from './routes/AreaSchedule'
import { ErrorPage } from './routes/ErrorPage'
import { Home } from './routes/Home'
import { homeAction } from './routes/home.action'
import { homeLoader } from './routes/home.loader'
import { Layout } from './routes/Layout'
import { planAction } from './routes/plan.action'
import { planLoader } from './routes/plan.loader'
import { scheduleAction } from './routes/schedule.action'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      {
        // Errors show inside the page, so the menu stays.
        errorElement: <ErrorPage />,
        children: [
          {
            index: true,
            element: <Home />,
            loader: homeLoader,
            action: homeAction,
            hydrateFallbackElement: <Loading />,
          },
          {
            path: 'areas/:id/plan',
            element: <AreaPlan />,
            loader: planLoader,
            action: planAction,
            hydrateFallbackElement: <Loading />,
          },
          {
            path: 'areas/:id/schedule',
            element: <AreaSchedule />,
            loader: areaLoader,
            action: scheduleAction,
            hydrateFallbackElement: <Loading />,
          },
          {
            path: 'appliances',
            element: <Appliances />,
            loader: appliancesLoader,
            action: appliancesAction,
            hydrateFallbackElement: <Loading />,
          },
          {
            path: '*',
            loader: () => {
              throw data('Page not found', { status: 404 })
            },
            hydrateFallbackElement: <Loading />,
          },
        ],
      },
    ],
  },
]
