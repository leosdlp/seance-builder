import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { useAuth } from './context/AuthContext';
import { LoginPage } from './pages/Auth/LoginPage';
import { RegisterPage } from './pages/Auth/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { SessionRunnerPage } from './pages/SessionRunnerPage';
import { HistoryPage } from './pages/HistoryPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();

  if (status === 'loading') {
    return <p>Chargement...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/inscription" element={<RegisterPage />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="exercices" element={<ExercisesPage />} />
        <Route path="modeles" element={<TemplatesPage />} />
        <Route path="seance" element={<SessionRunnerPage />} />
        <Route path="historique" element={<HistoryPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/app/dashboard" replace />} />
    </Routes>
  );
}

export default App;
