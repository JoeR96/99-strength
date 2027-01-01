import { createBrowserRouter, RouterProvider, Routes, Route, Navigate } from 'react-router-dom';
import { SignedIn, SignedOut } from '@clerk/clerk-react';
import { useInitializeApiClient } from './api';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { LoginPage } from './features/auth/LoginPage';
import { SignUpPage } from './features/auth/SignUpPage';
import { BuildPlanPage } from './features/plans/BuildPlanPage';
import { SessionPage } from './features/train/SessionPage';
import { ExercisePage } from './features/train/ExercisePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { HabitsPage } from './features/habits/HabitsPage';
import { CurrentWorkoutPage } from './features/current/CurrentWorkoutPage';
import { ProgressPage } from './features/progress/ProgressPage';
import { HistoryPage } from './features/history/HistoryPage';
import { LiftPage } from './features/progress/LiftPage';
import { SimulationPage } from './features/workout/SimulationPage';
import { TrainPage } from './features/train/TrainPage';
import { HomeSessionPage } from './features/home/HomeSessionPage';
import { MobilityCheckPage } from './features/home/MobilityCheckPage';
import { RoutineDetailPage } from './features/routines/RoutineDetailPage';
import { RoutineEditorPage } from './features/routines/RoutineEditorPage';
import { RoutinePlayerPage } from './features/routines/RoutinePlayerPage';
import { GymModePage } from './features/gym/GymModePage';
import { ChoosePlanPage } from './features/plans/ChoosePlanPage';
import { PlanDetailsPage } from './features/plans/PlanDetailsPage';
import { StartPlanPage } from './features/plans/StartPlanPage';
import { useSyncEvents } from './sync/useSyncEvents';

function AppContent() {
  // Initialize API client with Clerk auth
  useInitializeApiClient();
  // Live refetches when another client (Terran CC, another tab or phone) changes something.
  useSyncEvents();

  return (
    <ErrorBoundary>
      <Routes>
        {/* Public routes */}
        <Route
          path="/sign-in/*"
          element={
            <>
              <SignedIn>
                <Navigate to="/today" replace />
              </SignedIn>
              <SignedOut>
                <LoginPage />
              </SignedOut>
            </>
          }
        />
        <Route
          path="/sign-up/*"
          element={
            <>
              <SignedIn>
                <Navigate to="/today" replace />
              </SignedIn>
              <SignedOut>
                <SignUpPage />
              </SignedOut>
            </>
          }
        />

        {/* Protected routes */}
        {/* Current workout. /today stays the path (deep links, push notifications, Terran CC); /current is an alias. */}
        <Route path="/today" element={<ProtectedRoute><CurrentWorkoutPage /></ProtectedRoute>} />
        <Route path="/current" element={<ProtectedRoute><CurrentWorkoutPage /></ProtectedRoute>} />
        <Route path="/dashboard" element={<Navigate to="/today" replace />} />
        <Route path="/progress" element={<ProtectedRoute><ProgressPage /></ProtectedRoute>} />
        <Route path="/habits" element={<ProtectedRoute><HabitsPage /></ProtectedRoute>} />
        <Route path="/workout" element={<Navigate to="/train" replace />} />
        <Route
          path="/gym/:day"
          element={
            <ProtectedRoute>
              <ErrorBoundary>
                <GymModePage />
              </ErrorBoundary>
            </ProtectedRoute>
          }
        />
        <Route path="/workout/session/:day" element={<Navigate to="/today" replace />} />
        <Route path="/setup" element={<ProtectedRoute><BuildPlanPage /></ProtectedRoute>} />
        <Route path="/programs" element={<Navigate to="/train?switch=1" replace />} />
        <Route path="/plans/templates" element={<ProtectedRoute><ChoosePlanPage /></ProtectedRoute>} />
        <Route path="/plans/templates/:key" element={<ProtectedRoute><PlanDetailsPage /></ProtectedRoute>} />
        <Route path="/plans/templates/:key/start" element={<ProtectedRoute><StartPlanPage /></ProtectedRoute>} />
        <Route path="/exercises" element={<Navigate to="/settings" replace />} />
        <Route path="/hevy" element={<Navigate to="/settings" replace />} />
        <Route path="/hevy/data" element={<Navigate to="/progress" replace />} />
        <Route path="/hevy/inbox" element={<Navigate to="/today?match=1" replace />} />
        <Route path="/progression" element={<Navigate to="/train" replace />} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
        <Route path="/simulate" element={<ProtectedRoute><SimulationPage /></ProtectedRoute>} />
        <Route path="/meals" element={<Navigate to="/today" replace />} />
        <Route path="/progress/lift/:id" element={<ProtectedRoute><LiftPage /></ProtectedRoute>} />
        <Route path="/cardio" element={<Navigate to="/progress?view=cardio" replace />} />
        <Route path="/cardio-tracks" element={<Navigate to="/progress?view=cardio" replace />} />
        <Route path="/train" element={<ProtectedRoute><TrainPage /></ProtectedRoute>} />
        <Route path="/train/session/:day" element={<ProtectedRoute><SessionPage /></ProtectedRoute>} />
        <Route path="/train/exercise/:id" element={<ProtectedRoute><ExercisePage /></ProtectedRoute>} />
        <Route path="/mobility-check" element={<ProtectedRoute><MobilityCheckPage /></ProtectedRoute>} />
        <Route path="/home-session" element={<ProtectedRoute><HomeSessionPage /></ProtectedRoute>} />
        <Route path="/routines" element={<Navigate to="/train" replace />} />
        <Route path="/routines/:id" element={<ProtectedRoute><RoutineDetailPage /></ProtectedRoute>} />
        <Route path="/routines/new" element={<ProtectedRoute><RoutineEditorPage /></ProtectedRoute>} />
        <Route path="/routines/:id/edit" element={<ProtectedRoute><RoutineEditorPage /></ProtectedRoute>} />
        <Route path="/routines/:id/play" element={<ProtectedRoute><RoutinePlayerPage /></ProtectedRoute>} />
        <Route path="/shopping-list" element={<Navigate to="/today" replace />} />

        {/* Default route */}
        <Route
          path="/"
          element={
            <>
              <SignedIn>
                <Navigate to="/today" replace />
              </SignedIn>
              <SignedOut>
                <Navigate to="/sign-in" replace />
              </SignedOut>
            </>
          }
        />

        {/* 404 fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}

// A data router (one splat route around the existing <Routes>) so forms can use useBlocker to warn
// before unsaved changes are left behind.
const router = createBrowserRouter([{ path: '*', element: <AppContent /> }]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
