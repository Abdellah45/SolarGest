import { Link, useNavigate } from "react-router-dom";
import { MdLockReset, MdLogout, MdPerson } from "react-icons/md";
import { useAuth } from "../../context/authContext";
import { fr } from "../../i18n/fr";

export default function AccountPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate("/connexion", { replace: true });
  }

  return (
    <div className="sg-page">
      <div className="sg-card" style={{ maxWidth: 680 }}>
        <div className="sg-card-header">
          <div>
            <h2 className="sg-card-title">
              <MdPerson size={22} /> {fr.auth.monCompteTitre}
            </h2>
            <p style={{ fontSize: "0.88rem", color: "var(--sg-text-muted)", marginTop: 4 }}>
              {fr.auth.monCompteSousTitre}
            </p>
          </div>
        </div>

        <div className="sg-detail-grid" style={{ marginBottom: 24 }}>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Nom</span>
            <span className="sg-detail-value">{user?.nom || "—"}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Adresse e-mail</span>
            <span className="sg-detail-value">{user?.email || "—"}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Rôle</span>
            <span className="sg-detail-value">
              {fr.roles[user?.role] || user?.role || "—"}
            </span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Statut du compte</span>
            <span className="sg-detail-value">
              {fr.statutCompte[user?.statut] || user?.statut || "—"}
            </span>
          </div>
        </div>

        <div className="sg-form-actions" style={{ justifyContent: "flex-start" }}>
          <Link to="/changer-mot-de-passe" className="sg-btn sg-btn-primary">
            <MdLockReset size={18} /> {fr.auth.changerMotDePasseTitre}
          </Link>
          <button type="button" className="sg-btn sg-btn-outline" onClick={handleLogout}>
            <MdLogout size={18} /> {fr.nav.deconnexion}
          </button>
        </div>
      </div>
    </div>
  );
}
