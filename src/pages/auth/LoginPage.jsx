import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MdEmail,
  MdError,
  MdLock,
  MdLogin,
  MdVisibility,
  MdVisibilityOff,
} from "react-icons/md";
import { ApiError } from "../../api/client";
import logo from "../../assets/SolarGest_Logo.png";
import { getHomePathForRole, useAuth } from "../../context/authContext";
import { fr } from "../../i18n/fr";
import "./login.css";

export default function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const [erreur, setErreur] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErreur("");
    setSubmitting(true);

    try {
      const utilisateur = await signIn({ email: email.trim(), mot_de_passe: motDePasse });
      if (utilisateur.doit_changer_mot_de_passe) {
        navigate("/changer-mot-de-passe", { replace: true });
      } else {
        navigate(getHomePathForRole(utilisateur.role), { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setErreur(fr.auth.tropDeTentatives);
        } else if (err.status === 401 || err.status === 422) {
          // Ne jamais révéler si l'adresse e-mail existe (RG / spec AUTH-01)
          setErreur(fr.auth.erreurIdentifiants);
        } else {
          setErreur(err.message || fr.common.erreurInattendue);
        }
      } else {
        setErreur(fr.common.erreurInattendue);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login">
      <section className="visuel">
        <div>
          <div className="marque">
            <img src={logo} alt={fr.appName} className="logo" />
          </div>
          <p className="sous-titre">{fr.appSubtitle}</p>
        </div>
        <p className="slogan">
          Une énergie plus intelligente
          <br />
          pour un avenir durable
        </p>
      </section>

      <section className="zone-formulaire">
        <form className="carte" onSubmit={handleSubmit}>
          <img src={logo} alt={fr.appName} className="logo" />
          <p className="titre">{fr.auth.connexionTitre}</p>

          <label className="champ">
            <MdEmail aria-hidden="true" />
            <input
              type="email"
              placeholder={fr.auth.email}
              aria-label={fr.auth.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>

          <div className="champ">
            <MdLock aria-hidden="true" />
            <input
              type={visible ? "text" : "password"}
              placeholder={fr.auth.motDePasse}
              aria-label={fr.auth.motDePasse}
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="oeil"
              aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              onClick={() => setVisible((prev) => !prev)}
            >
              {visible ? <MdVisibility /> : <MdVisibilityOff />}
            </button>
          </div>

          <button type="submit" className="bouton" disabled={submitting}>
            <MdLogin aria-hidden="true" />{" "}
            {submitting ? fr.common.chargement : fr.auth.seConnecter}
          </button>

          {erreur && (
            <p className="erreur" role="alert">
              <MdError aria-hidden="true" /> {erreur}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}
