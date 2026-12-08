import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdCheckCircle, MdError, MdLockReset, MdLogout, MdWarning } from "react-icons/md";
import { changePassword } from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import logo from "../../assets/SolarGest_Logo.png";
import { getHomePathForRole, useAuth } from "../../context/authContext";
import { fr } from "../../i18n/fr";

export default function ChangePasswordPage() {
  const { user, refreshUser, signOut } = useAuth();
  const navigate = useNavigate();

  const isMandatory = Boolean(user?.doit_changer_mot_de_passe);

  const [motDePasseActuel, setMotDePasseActuel] = useState("");
  const [nouveauMotDePasse, setNouveauMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [globalError, setGlobalError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setGlobalError("");
    setSuccessMsg("");

    const localErrors = {};
    if (!motDePasseActuel) {
      localErrors.mot_de_passe_actuel = "Le mot de passe actuel est requis.";
    }
    if (nouveauMotDePasse.length < 10) {
      localErrors.nouveau_mot_de_passe = fr.auth.longueurMinMotDePasse;
    }
    if (confirmation !== nouveauMotDePasse) {
      localErrors.confirmation = fr.auth.motsDePasseDifferents;
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      await changePassword({
        mot_de_passe_actuel: motDePasseActuel,
        nouveau_mot_de_passe: nouveauMotDePasse,
        confirmation,
      });
      const updatedUser = await refreshUser();
      setSuccessMsg(fr.auth.motDePasseModifie);
      setMotDePasseActuel("");
      setNouveauMotDePasse("");
      setConfirmation("");

      const target = getHomePathForRole(updatedUser?.role || user?.role);
      navigate(target, { replace: true });
    } catch (err) {
      const apiFields = extractFieldErrors(err);
      if (Object.keys(apiFields).length > 0) {
        setFieldErrors(apiFields);
      }
      setGlobalError(err?.message || fr.common.erreurInattendue);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await signOut();
    navigate("/connexion", { replace: true });
  }

  const content = (
    <div className="sg-card" style={{ maxWidth: 520, width: "100%", margin: "0 auto" }}>
      <div className="sg-card-header">
        <h2 className="sg-card-title">
          <MdLockReset size={22} /> {fr.auth.changerMotDePasseTitre}
        </h2>
      </div>

      {isMandatory && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            padding: "12px 14px",
            borderRadius: 10,
            background: "var(--sg-amber-bg)",
            color: "var(--sg-amber-text)",
            fontSize: "0.9rem",
            marginBottom: 16,
          }}
        >
          <MdWarning size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{fr.auth.changerMotDePasseObligatoire}</span>
        </div>
      )}

      {globalError && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 14px",
            borderRadius: 10,
            background: "var(--sg-danger-bg)",
            color: "var(--sg-danger-text)",
            border: "1px solid var(--sg-danger-border)",
            fontSize: "0.9rem",
            marginBottom: 16,
          }}
        >
          <MdError size={18} />
          <span>{globalError}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 14px",
            borderRadius: 10,
            background: "var(--sg-success-bg)",
            color: "var(--sg-success-text)",
            border: "1px solid var(--sg-success-border)",
            fontSize: "0.9rem",
            marginBottom: 16,
          }}
        >
          <MdCheckCircle size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      <form className="sg-form" onSubmit={handleSubmit}>
        <div className="sg-field">
          <label className="sg-label" htmlFor="mot_de_passe_actuel">
            {fr.auth.motDePasseActuel}
          </label>
          <input
            id="mot_de_passe_actuel"
            type="password"
            className={`sg-input ${fieldErrors.mot_de_passe_actuel ? "sg-input-error" : ""}`}
            value={motDePasseActuel}
            onChange={(e) => setMotDePasseActuel(e.target.value)}
            autoComplete="current-password"
            required
          />
          {fieldErrors.mot_de_passe_actuel && (
            <span className="sg-field-error">{fieldErrors.mot_de_passe_actuel}</span>
          )}
        </div>

        <div className="sg-field">
          <label className="sg-label" htmlFor="nouveau_mot_de_passe">
            {fr.auth.nouveauMotDePasse}
          </label>
          <input
            id="nouveau_mot_de_passe"
            type="password"
            className={`sg-input ${fieldErrors.nouveau_mot_de_passe ? "sg-input-error" : ""}`}
            value={nouveauMotDePasse}
            onChange={(e) => setNouveauMotDePasse(e.target.value)}
            autoComplete="new-password"
            minLength={10}
            required
          />
          <span className="sg-field-hint">{fr.auth.longueurMinMotDePasse}</span>
          {fieldErrors.nouveau_mot_de_passe && (
            <span className="sg-field-error">{fieldErrors.nouveau_mot_de_passe}</span>
          )}
        </div>

        <div className="sg-field">
          <label className="sg-label" htmlFor="confirmation">
            {fr.auth.confirmationMotDePasse}
          </label>
          <input
            id="confirmation"
            type="password"
            className={`sg-input ${fieldErrors.confirmation ? "sg-input-error" : ""}`}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="new-password"
            minLength={10}
            required
          />
          {fieldErrors.confirmation && (
            <span className="sg-field-error">{fieldErrors.confirmation}</span>
          )}
        </div>

        <div className="sg-form-actions">
          {isMandatory ? (
            <button type="button" className="sg-btn sg-btn-outline" onClick={handleLogout}>
              <MdLogout /> {fr.nav.deconnexion}
            </button>
          ) : (
            <button
              type="button"
              className="sg-btn sg-btn-outline"
              onClick={() => navigate(-1)}
            >
              {fr.common.annuler}
            </button>
          )}
          <button type="submit" className="sg-btn sg-btn-primary" disabled={submitting}>
            {submitting ? fr.common.chargement : fr.auth.enregistrerNouveauMotDePasse}
          </button>
        </div>
      </form>
    </div>
  );

  if (isMandatory) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          gap: 20,
          background: "var(--sg-bg)",
        }}
      >
        <img src={logo} alt={fr.appName} style={{ width: 200 }} />
        {content}
      </main>
    );
  }

  return <div className="sg-page">{content}</div>;
}
