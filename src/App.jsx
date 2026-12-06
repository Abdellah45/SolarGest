import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
import {
  ProtectedRoute,
  PublicOnlyRoute,
  RoleRoute,
} from "./components/layout/RouteGuards";
import { getHomePathForRole, useAuth } from "./context/authContext";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AlertesPage from "./pages/admin/AlertesPage";
import CentraleDetailPage from "./pages/admin/CentraleDetailPage";
import CentralesPage from "./pages/admin/CentralesPage";
import ClientDetailPage from "./pages/admin/ClientDetailPage";
import ClientsPage from "./pages/admin/ClientsPage";
import ConsommationsPage from "./pages/admin/ConsommationsPage";
import ContratDetailPage from "./pages/admin/ContratDetailPage";
import ContratsPage from "./pages/admin/ContratsPage";
import DashboardPage from "./pages/admin/DashboardPage";
import EquipementsPage from "./pages/admin/EquipementsPage";
import RelevesPage from "./pages/admin/RelevesPage";
import AccountPage from "./pages/auth/AccountPage";
import ChangePasswordPage from "./pages/auth/ChangePasswordPage";
import LoginPage from "./pages/auth/LoginPage";
import ClientConsumptionPage from "./pages/client/ClientConsumptionPage";
import ClientContractsPage from "./pages/client/ClientContractsPage";
import ClientReportsPage from "./pages/client/ClientReportsPage";

function RootRedirect() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/connexion" replace />;
  if (user.doit_changer_mot_de_passe) return <Navigate to="/changer-mot-de-passe" replace />;
  return <Navigate to={getHomePathForRole(user.role)} replace />;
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
            <Route path="/admin/tableau-de-bord" element={<DashboardPage />} />
            <Route path="/admin/clients" element={<ClientsPage />} />
            <Route path="/admin/clients/:clientId" element={<ClientDetailPage />} />
            <Route path="/admin/centrales" element={<CentralesPage />} />
            <Route path="/admin/centrales/:centraleId" element={<CentraleDetailPage />} />
            <Route path="/admin/equipements" element={<EquipementsPage />} />
            <Route path="/admin/contrats" element={<ContratsPage />} />
            <Route path="/admin/contrats/:contratId" element={<ContratDetailPage />} />
            <Route path="/admin/releves" element={<RelevesPage />} />
            <Route path="/admin/alertes" element={<AlertesPage />} />
            <Route path="/admin/consommations" element={<ConsommationsPage />} />
            <Route path="/admin/rapports" element={<AdminReportsPage />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={["CLIENT"]} />}>
            <Route path="/client/contrats" element={<ClientContractsPage />} />
            <Route path="/client/consommation" element={<ClientConsumptionPage />} />
            <Route path="/client/rapports" element={<ClientReportsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
