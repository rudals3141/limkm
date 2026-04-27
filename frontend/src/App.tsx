import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AppLayout } from "@/components/layout/AppLayout"
import { LoginPage } from "@/pages/LoginPage"
import { JournalPage } from "@/pages/JournalPage"
import { ProjectPage } from "@/pages/ProjectPage"
import { TeamOKRPage } from "@/pages/TeamOKRPage"
import { MyOKRPage } from "@/pages/MyOKRPage"
import { DashboardPage } from "@/pages/DashboardPage"
import { TeamDashboardPage } from "@/pages/TeamDashboardPage"
import { ProfilePage } from "@/pages/ProfilePage"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/journal" replace />} />
            <Route path="/journal" element={<JournalPage />} />
            <Route path="/projects" element={<ProjectPage />} />
            <Route path="/okr/team" element={<TeamOKRPage />} />
            <Route path="/okr/my" element={<MyOKRPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/team-dashboard" element={<TeamDashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
