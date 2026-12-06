import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import {
  ProtectedRoute,
  PublicOnlyRoute,
  RoleRoute,
} from "./components/layout/RouteGuards";
import { getHomePathForRole, useAuth } from "./context/authContext";
import AccountPage from "./pages/auth/AccountPage";
import ChangePasswordPage from "./pages/auth/ChangePasswordPage";
import LoginPage from "./pages/auth/LoginPage";

function RootRedirect() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/connexion" replace />;
  if (user.doit_changer_mot_de_passe) return <Navigate to="/changer-mot-de-passe" replace />;
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

function PlaceholderShell() {
  return (
    <div style={{ padding: 24 }}>
      <Outlet />
    </div>
  );
}

function PlaceholderPage({ title }) {
  return (
    <div className="sg-card">
      <h2 className="sg-card-title">{title}</h2>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/connexion" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/changer-mot-de-passe" element={<ChangePasswordPage />} />
        <Route element={<PlaceholderShell />}>
          <Route path="/mon-compte" element={<AccountPage />} />

          <Route element={<RoleRoute allowedRoles={["ADMINISTRATEUR"]} />}>
            <Route
              path="/admin/tableau-de-bord"
              element={<PlaceholderPage title="Tableau de bord" />}
            />
          </Route>

          <Route element={<RoleRoute allowedRoles={["CLIENT"]} />}>
            <Route path="/client/contrats" element={<PlaceholderPage title="Mes contrats" />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
