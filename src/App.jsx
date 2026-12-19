import { Navigate, Route, Routes } from "react-router-dom";
import { Bell } from "lucide-react";
import { useAuth } from "./lib/auth";
import AppLayout from "./components/AppLayout";
import LoginPage from "./pages/LoginPage";
import MembersPage from "./pages/MembersPage";
import NotificationsPage from "./pages/NotificationsPage";
import RequestsPage from "./pages/RequestsPage";

function FullPageLoader() {
  return (
    <div className="full-loader">
      <div className="full-loader__brand">
        <span className="logo-mark logo-mark--lg">
          <Bell size={22} strokeWidth={2.1} />
        </span>
        <div>
          <strong>NOTIFIER</strong>
          <span>Northgate University</span>
        </div>
      </div>
      <span className="spinner spinner--lg" role="status">
        <span className="sr-only">Loading NOTIFIER</span>
      </span>
    </div>
  );
}

function LoginRoute() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (user) return <Navigate to="/app/notifications" replace />;
  return <LoginPage />;
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") {
    return <Navigate to="/app/notifications" replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="notifications" replace />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route
          path="requests"
          element={
            <AdminRoute>
              <RequestsPage />
            </AdminRoute>
          }
        />
        <Route
          path="members"
          element={
            <AdminRoute>
              <MembersPage />
            </AdminRoute>
          }
        />
        <Route path="*" element={<Navigate to="notifications" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/app/notifications" replace />} />
    </Routes>
  );
}
