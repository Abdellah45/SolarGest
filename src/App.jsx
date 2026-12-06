import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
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
        <Route element={<AppShell />}>
          <Route path="/mon-compte" element={<AccountPage />} />

          <Route element={<RoleRoute allowedRoles={["ADMINISTRATEUR"]} />}>
            <Route path="/admin/tableau-de-bord" element={<PlaceholderPage title="Tableau de bord" />} />
            <Route path="/admin/clients" element={<PlaceholderPage title="Clients" />} />
            <Route path="/admin/centrales" element={<PlaceholderPage title="Centrales" />} />
            <Route path="/admin/equipements" element={<PlaceholderPage title="Équipements" />} />
            <Route path="/admin/contrats" element={<PlaceholderPage title="Contrats" />} />
            <Route path="/admin/releves" element={<PlaceholderPage title="Relevés de production" />} />
            <Route path="/admin/alertes" element={<PlaceholderPage title="Alertes" />} />
            <Route path="/admin/consommations" element={<PlaceholderPage title="Consommations" />} />
            <Route path="/admin/rapports" element={<PlaceholderPage title="Rapports PDF" />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={["CLIENT"]} />}>
            <Route path="/client/contrats" element={<PlaceholderPage title="Mes contrats" />} />
            <Route path="/client/consommation" element={<PlaceholderPage title="Ma consommation" />} />
            <Route path="/client/rapports" element={<PlaceholderPage title="Rapports PDF" />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
