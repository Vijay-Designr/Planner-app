import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { PageTransitionProvider, usePageTransition } from './components/PageTransition.jsx'
import { AppShell } from './components/Shell.jsx'
import { StoreProvider, usePlannerStore } from './context/StoreContext.jsx'
import { DashboardPage } from './pages/DashboardPage.jsx'
import { CalendarPage, Tasks, TimerPage, Today, Work } from './pages/DayGroup.jsx'
import { Care, Fitness, Habits, Supplements } from './pages/HealthGroup.jsx'
import { Goals, Groceries, Money } from './pages/HomeMoneyGroup.jsx'
import { Assistant, Notebook, Vision } from './pages/NotesGroup.jsx'
import { AdminPage, SettingsShell, SimplePublic } from './pages/SettingsPages.jsx'

function RootRedirect() {
  const { store } = usePlannerStore()
  const target = store.navigationPreferences?.startPage || '/app/today'
  return <Navigate to={target} replace />
}

function WorkspaceView({ displayLocation }) {
  const isSettingsDisplay = displayLocation.pathname.startsWith('/settings')

  return (
    <AppShell
      displayIsSettings={isSettingsDisplay}
      settingsElement={<SettingsShell />}
    >
      <Routes location={displayLocation}>
        <Route path="/app/dashboard" element={<DashboardPage />} />
        <Route path="/app/today" element={<Today />} />
        <Route path="/app/tasks" element={<Tasks />} />
        <Route path="/app/calendar" element={<CalendarPage />} />
        <Route path="/app/work" element={<Work />} />
        <Route path="/app/timer" element={<TimerPage />} />
        <Route path="/app/habits" element={<Habits />} />
        <Route path="/app/care" element={<Care />} />
        <Route path="/app/supplements" element={<Supplements />} />
        <Route path="/app/fitness" element={<Fitness />} />
        <Route path="/app/groceries" element={<Groceries />} />
        <Route path="/app/money" element={<Money />} />
        <Route path="/app/goals" element={<Goals />} />
        <Route path="/app/notebook" element={<Notebook />} />
        <Route path="/app/vision" element={<Vision />} />
        <Route path="/app/assistant" element={<Assistant />} />
        <Route path="*" element={<Navigate to="/app/today" replace />} />
      </Routes>
    </AppShell>
  )
}

function AppRoutes() {
  const { displayLocation } = usePageTransition()
  const inWorkspace =
    displayLocation.pathname.startsWith('/app') ||
    displayLocation.pathname.startsWith('/settings')

  if (inWorkspace) {
    return <WorkspaceView displayLocation={displayLocation} />
  }

  return (
    <Routes location={displayLocation}>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Navigate to="/app/today" replace />} />
      <Route path="/buy" element={<Navigate to="/app/today" replace />} />
      <Route path="/help/login" element={<SimplePublic title="Can’t sign in?" />} />
      <Route path="/privacy" element={<SimplePublic title="Privacy" />} />
      <Route path="/terms" element={<SimplePublic title="Terms" />} />
      <Route path="/cookies" element={<SimplePublic title="Cookie policy" />} />
      <Route path="/refunds" element={<SimplePublic title="Refunds and cancellation" />} />
      <Route path="/ai-and-data" element={<SimplePublic title="AI and data use" />} />
      <Route path="/accessibility" element={<SimplePublic title="Accessibility" />} />
      <Route path="/contact" element={<SimplePublic title="Contact" />} />
      <Route path="/admin/users" element={<AdminPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <PageTransitionProvider>
          <AppRoutes />
        </PageTransitionProvider>
      </BrowserRouter>
    </StoreProvider>
  )
}
