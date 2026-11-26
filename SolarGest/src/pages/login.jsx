import { useState } from "react";

import { MdEmail, MdLock, MdVisibility, MdVisibilityOff, MdLogin, MdError,} 
from "react-icons/md";
import "./login.css";
import logo from "../assets/SolarGest_Logo.png";

// Comptes de test, à supprimer quand l'API Laravel sera prête
const COMPTES = [
  { email: "admin@solargest.ma", motDePasse: "admin123", role: "admin" },
  { email: "client@solargest.ma", motDePasse: "client123", role: "client" },
];

function Marque() {
  return (
    <>
      <img src={logo} alt="" className="logo" />
    </>
  );
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const [erreur, setErreur] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const compte = COMPTES.find(
      (c) => c.email === email && c.motDePasse === motDePasse
    );

    if (!compte) {
      setErreur("E-mail ou mot de passe incorrect");
      return;
    }

    setErreur("");
    alert(`Connecté en tant que ${compte.role}`);
  }

  return (
    <main className="login">
      <section className="visuel">
        <div>
          <div className="marque"><Marque /></div>
          <p className="sous-titre">Gestion de l'énergie solaire</p>
        </div>
        <p className="slogan">
          Une énergie plus intelligente<br />pour un avenir durable
        </p>
      </section>

      <section className="zone-formulaire">
        <form className="carte" onSubmit={handleSubmit}>
          <Marque />
          <p className="titre">Connexion</p>

          <label className="champ">
            <MdEmail />
            <input
              type="email"
              placeholder="Adresse e-mail"
              aria-label="Adresse e-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <div className="champ">
            <MdLock />
            <input
              type={visible ? "text" : "password"}
              placeholder="Mot de passe"
              aria-label="Mot de passe"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              required
            />
            <button
              type="button"
              className="oeil"
              aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <MdVisibility /> : <MdVisibilityOff />}
            </button>
          </div>

          <button type="submit" className="bouton">
            <MdLogin /> Se connecter
          </button>

          {erreur && (
            <p className="erreur" role="alert">
              <MdError /> {erreur}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}