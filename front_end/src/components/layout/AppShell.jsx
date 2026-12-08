import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  MdBolt,
  MdDashboard,
  MdDescription,
  MdElectricMeter,
  MdLogout,
  MdMenu,
  MdNotificationsActive,
  MdPeople,
  MdPerson,
  MdPictureAsPdf,
  MdSolarPower,
  MdTimeline,
} from "react-icons/md";
import logo from "../../assets/SolarGest_Logo.png";
import { useAlertsBadge } from "../../context/alertsBadgeContext";
import { useAuth } from "../../context/authContext";
import { fr } from "../../i18n/fr";
import "./AppShell.css";

const ADMIN_NAV = [
  { to: "/admin/tableau-de-bord", label: fr.nav.tableauDeBord, Icon: MdDashboard },
  { to: "/admin/clients", label: fr.nav.clients, Icon: MdPeople },
  { to: "/admin/centrales", label: fr.nav.centrales, Icon: MdSolarPower },
  { to: "/admin/equipements", label: fr.nav.equipements, Icon: MdBolt },
  { to: "/admin/contrats", label: fr.nav.contrats, Icon: MdDescription },
  { to: "/admin/releves", label: fr.nav.releves, Icon: MdTimeline },
  { to: "/admin/alertes", label: fr.nav.alertes, Icon: MdNotificationsActive, hasAlertsBadge: true },
  { to: "/admin/consommations", label: fr.nav.consommations, Icon: MdElectricMeter },
  { to: "/admin/rapports", label: fr.nav.rapports, Icon: MdPictureAsPdf },
];

const CLIENT_NAV = [
  { to: "/client/contrats", label: fr.nav.mesContrats, Icon: MdDescription },
  { to: "/client/consommation", label: fr.nav.maConsommation, Icon: MdElectricMeter },
  { to: "/client/rapports", label: fr.nav.rapports, Icon: MdPictureAsPdf },
];

const ROUTE_TITLES = [
  { prefix: "/admin/tableau-de-bord", title: fr.nav.tableauDeBord, subtitle: "Vue d'ensemble de votre activité solaire" },
  { prefix: "/admin/clients/", title: "Détail d'un client", subtitle: "Consultation et gestion du compte client" },
  { prefix: "/admin/clients", title: fr.nav.clients, subtitle: "Gérez les comptes clients de SolarGest" },
  { prefix: "/admin/centrales/", title: "Détail d'une centrale", subtitle: "Caractéristiques, équipements et contrats associés" },
  { prefix: "/admin/centrales", title: fr.nav.centrales, subtitle: "Liste et paramètres des centrales solaires" },
  { prefix: "/admin/equipements", title: fr.nav.equipements, subtitle: "Onduleurs installés sur les centrales" },
  { prefix: "/admin/contrats/", title: "Détail d'un contrat", subtitle: "Suivi contractuel et période de validité" },
  { prefix: "/admin/contrats", title: fr.nav.contrats, subtitle: "Contrats liant les clients aux centrales" },
  { prefix: "/admin/releves", title: fr.nav.releves, subtitle: "Historique des relevés envoyés par le simulateur" },
  { prefix: "/admin/alertes", title: fr.nav.alertes, subtitle: "Suivi et traitement des anomalies de production" },
  { prefix: "/admin/consommations", title: fr.nav.consommations, subtitle: "Saisie et consultation des consommations par contrat" },
  { prefix: "/admin/rapports", title: fr.nav.rapports, subtitle: "Exportation à la demande des rapports de production et consommation" },
  { prefix: "/client/contrats", title: fr.nav.mesContrats, subtitle: "Vos contrats d'énergie solaire" },
  { prefix: "/client/consommation", title: fr.nav.maConsommation, subtitle: "Historique de votre consommation électrique" },
  { prefix: "/client/rapports", title: fr.nav.rapports, subtitle: "Exportez vos rapports de consommation en PDF" },
  { prefix: "/mon-compte", title: fr.auth.monCompteTitre, subtitle: fr.auth.monCompteSousTitre },
  { prefix: "/changer-mot-de-passe", title: fr.auth.changerMotDePasseTitre, subtitle: "Sécurité de votre compte" },
];

export default function AppShell() {
  const { user, signOut } = useAuth();
  const { unresolvedCount } = useAlertsBadge();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = user?.role === "ADMINISTRATEUR" ? ADMIN_NAV : CLIENT_NAV;
  const headerInfo = ROUTE_TITLES.find((item) => location.pathname.startsWith(item.prefix)) || {
    title: fr.appName,
    subtitle: fr.appSubtitle,
  };

  async function handleLogout() {
    await signOut();
    navigate("/connexion", { replace: true });
  }

  const initial = (user?.nom || user?.email || "U").trim().charAt(0).toUpperCase();

  return (
    <div className="sg-shell">
      <div
        className={`sg-sidebar-overlay ${drawerOpen ? "open" : ""}`}
        onClick={() => setDrawerOpen(false)}
      />

      <aside className={`sg-sidebar ${drawerOpen ? "open" : ""}`}>
        <div>
          <div className="sg-sidebar-brand">
            <img src={logo} alt={fr.appName} />
          </div>

          <nav className="sg-nav-list" aria-label="Navigation principale">
            {navItems.map((item) => {
              const Icon = item.Icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `sg-nav-link ${isActive ? "active" : ""}`}
                  onClick={() => setDrawerOpen(false)}
                >
                  <span className="sg-nav-link-inner">
                    <Icon size={20} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.hasAlertsBadge && unresolvedCount > 0 && (
                    <span className="sg-nav-badge" aria-label={`${unresolvedCount} alertes non traitées`}>
                      {unresolvedCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="sg-sidebar-footer">
          <NavLink
            to="/mon-compte"
            className={({ isActive }) => `sg-nav-link ${isActive ? "active" : ""}`}
            onClick={() => setDrawerOpen(false)}
          >
            <span className="sg-nav-link-inner">
              <MdPerson size={20} aria-hidden="true" />
              <span>{fr.nav.monCompte}</span>
            </span>
          </NavLink>

          <button type="button" className="sg-nav-link" onClick={handleLogout}>
            <span className="sg-nav-link-inner">
              <MdLogout size={20} aria-hidden="true" />
              <span>{fr.nav.deconnexion}</span>
            </span>
          </button>
        </div>
      </aside>

      <div className="sg-main-wrap">
        <header className="sg-topbar">
          <div className="sg-topbar-left">
            <button
              type="button"
              className="sg-menu-toggle"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label="Ouvrir le menu"
            >
              <MdMenu size={22} />
            </button>
            <div>
              <h1 className="sg-page-title">{headerInfo.title}</h1>
              <p className="sg-page-subtitle">{headerInfo.subtitle}</p>
            </div>
          </div>

          <NavLink to="/mon-compte" className="sg-user-chip">
            <span className="sg-user-avatar" aria-hidden="true">
              {initial}
            </span>
            <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
              <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "var(--sg-navy)" }}>
                {user?.nom || user?.email}
              </span>
              <span style={{ fontSize: "0.74rem", color: "var(--sg-text-muted)" }}>
                {fr.roles[user?.role] || user?.role}
              </span>
            </span>
          </NavLink>
        </header>

        <main className="sg-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
