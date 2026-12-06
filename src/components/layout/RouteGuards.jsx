import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getHomePathForRole, useAuth } from "../../context/authContext";
import { fr } from "../../i18n/fr";

function FullPageLoader() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--sg-navy)",
        fontWeight: 600,
      }}
    >
      {fr.common.chargement}
    </div>
  );
}

export function PublicOnlyRoute() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (isAuthenticated && user) {
    if (user.doit_changer_mot_de_passe) {
      return <Navigate to="/changer-mot-de-passe" replace />;
    }
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }
  return <Outlet />;
}

export function ProtectedRoute() {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!isAuthenticated || !user) {
    return <Navigate to="/connexion" state={{ from: location }} replace />;
  }

  if (user.doit_changer_mot_de_passe && location.pathname !== "/changer-mot-de-passe") {
    return <Navigate to="/changer-mot-de-passe" replace />;
  }

  return <Outlet />;
}

export function RoleRoute({ allowedRoles }) {
  const { user } = useAuth();
  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user?.role)} replace />;
  }
  return <Outlet />;
}
