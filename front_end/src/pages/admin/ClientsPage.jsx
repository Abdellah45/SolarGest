import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MdAdd, MdContentCopy, MdVisibility, MdVisibilityOff } from "react-icons/md";
import { createClient, listClients } from "../../api/clients";
import { extractFieldErrors } from "../../api/client";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";

function generateTempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
  let pwd = "";
  for (let i = 0; i < 12; i += 1) {
    pwd += chars[Math.floor(Math.random() * chars.length)];
  }
  return pwd;
}

export default function ClientsPage() {
  const fetchClients = useCallback(() => listClients(), []);
  const { data: clients, loading, error, execute: reload } = useAsync(fetchClients, {
    initialData: [],
  });

  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createdBanner, setCreatedBanner] = useState(null);
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    nom: "",
    email: "",
    telephone: "",
    adresse: "",
    mot_de_passe_temporaire: "",
  });
  const [showPwd, setShowPwd] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filteredClients = useMemo(() => {
    if (!statusFilter) return clients;
    return clients.filter((c) => c.statut === statusFilter);
  }, [clients, statusFilter]);

  function openCreateModal() {
    setForm({
      nom: "",
      email: "",
      telephone: "",
      adresse: "",
      mot_de_passe_temporaire: "",
    });
    setFieldErrors({});
    setSubmitError("");
    setShowPwd(false);
    setCreateOpen(true);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError("");

    if (form.mot_de_passe_temporaire.length < 10) {
      setFieldErrors({ mot_de_passe_temporaire: fr.auth.longueurMinMotDePasse });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        nom: form.nom.trim(),
        email: form.email.trim(),
        telephone: form.telephone.trim() || null,
        adresse: form.adresse.trim() || null,
        mot_de_passe_temporaire: form.mot_de_passe_temporaire,
      };
      const created = await createClient(payload);
      setCreateOpen(false);
      setCopied(false);
      setCreatedBanner({
        nom: created.nom,
        email: created.email,
        motDePasse: form.mot_de_passe_temporaire,
      });
      await reload();
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) setFieldErrors(fields);
      setSubmitError(err?.message || fr.common.erreurInattendue);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyCredentials() {
    if (!createdBanner) return;
    const text = `E-mail : ${createdBanner.email}\nMot de passe temporaire : ${createdBanner.motDePasse}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const columns = useMemo(
    () => [
      { key: "reference", label: "Référence", sortable: true },
      { key: "nom", label: "Nom", sortable: true },
      { key: "email", label: "E-mail", sortable: true },
      { key: "telephone", label: "Téléphone", sortable: true, render: (r) => r.telephone || "—" },
      { key: "adresse", label: "Adresse", sortable: true, render: (r) => r.adresse || "—" },
      {
        key: "statut",
        label: "Statut",
        sortable: true,
        render: (r) => <StatusBadge value={r.statut} />,
      },
      {
        key: "actions",
        label: fr.common.actions,
        render: (r) => (
          <div className="sg-table-actions">
            <Link to={`/admin/clients/${r.id}`} className="sg-btn sg-btn-outline sg-btn-sm">
              <MdVisibility size={16} /> {fr.common.voir}
            </Link>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="sg-page">
      {createdBanner && (
        <AlertBanner variant="success">
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <strong>Client « {createdBanner.nom} » créé avec succès.</strong>
            <span>
              Communiquez manuellement ces identifiants temporaires au client (aucun e-mail
              automatique n&apos;est envoyé) :{" "}
              <code>{createdBanner.email}</code> / <code>{createdBanner.motDePasse}</code>
            </span>
            <span>
              Son compte restera en attente et ne pourra se connecter qu'après la création de son
              premier contrat.
            </span>
          </div>
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            <button type="button" className="sg-btn sg-btn-sm sg-btn-outline" onClick={handleCopyCredentials}>
              <MdContentCopy size={15} /> {copied ? fr.common.copieEffectuee : fr.common.copier}
            </button>
            <button type="button" className="sg-btn sg-btn-sm sg-btn-outline" onClick={() => setCreatedBanner(null)}>
              {fr.common.fermer}
            </button>
          </div>
        </AlertBanner>
      )}

      {error && <AlertBanner variant="error" message={error} onRetry={reload} />}

      <div className="sg-card">
        {loading && clients.length === 0 ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredClients}
            searchable
            searchPlaceholder="Rechercher un client..."
            emptyTitle="Aucun client enregistré."
            toolbarExtra={
              <>
                <select
                  className="sg-select"
                  style={{ width: "auto", minWidth: 180 }}
                  aria-label="Filtrer par statut"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">Tous les statuts</option>
                  <option value="EN_ATTENTE_CONTRAT">
                    {fr.statutCompte.EN_ATTENTE_CONTRAT}
                  </option>
                  <option value="ACTIF">{fr.statutCompte.ACTIF}</option>
                  <option value="DESACTIVE">{fr.statutCompte.DESACTIVE}</option>
                </select>
                <button
                  type="button"
                  className="sg-btn sg-btn-amber"
                  style={{ marginLeft: "auto" }}
                  onClick={openCreateModal}
                >
                  <MdAdd size={18} /> Créer un client
                </button>
              </>
            }
          />
        )}
      </div>

      <Modal open={createOpen} title="Créer un client" onClose={() => setCreateOpen(false)}>
        <form className="sg-form" onSubmit={handleCreate}>
          {submitError && <AlertBanner variant="error" message={submitError} />}

          <div className="sg-field">
            <label className="sg-label" htmlFor="client-nom">
              Nom complet / Raison sociale *
            </label>
            <input
              id="client-nom"
              className={`sg-input ${fieldErrors.nom ? "sg-input-error" : ""}`}
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              maxLength={150}
              required
            />
            {fieldErrors.nom && <span className="sg-field-error">{fieldErrors.nom}</span>}
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="client-email">
              Adresse e-mail *
            </label>
            <input
              id="client-email"
              type="email"
              className={`sg-input ${fieldErrors.email ? "sg-input-error" : ""}`}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            {fieldErrors.email && <span className="sg-field-error">{fieldErrors.email}</span>}
          </div>

          <div className="sg-form-row">
            <div className="sg-field">
              <label className="sg-label" htmlFor="client-tel">
                Téléphone
              </label>
              <input
                id="client-tel"
                className={`sg-input ${fieldErrors.telephone ? "sg-input-error" : ""}`}
                value={form.telephone}
                onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                maxLength={30}
              />
              {fieldErrors.telephone && (
                <span className="sg-field-error">{fieldErrors.telephone}</span>
              )}
            </div>

            <div className="sg-field">
              <label className="sg-label" htmlFor="client-adr">
                Adresse
              </label>
              <input
                id="client-adr"
                className={`sg-input ${fieldErrors.adresse ? "sg-input-error" : ""}`}
                value={form.adresse}
                onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                maxLength={255}
              />
              {fieldErrors.adresse && <span className="sg-field-error">{fieldErrors.adresse}</span>}
            </div>
          </div>

          <div className="sg-field">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label className="sg-label" htmlFor="client-pwd">
                Mot de passe temporaire *
              </label>
              <button
                type="button"
                className="sg-btn sg-btn-sm sg-btn-outline"
                style={{ minHeight: 28, fontSize: "0.78rem" }}
                onClick={() =>
                  setForm({ ...form, mot_de_passe_temporaire: generateTempPassword() })
                }
              >
                Générer
              </button>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id="client-pwd"
                type={showPwd ? "text" : "password"}
                className={`sg-input ${fieldErrors.mot_de_passe_temporaire ? "sg-input-error" : ""}`}
                value={form.mot_de_passe_temporaire}
                onChange={(e) => setForm({ ...form, mot_de_passe_temporaire: e.target.value })}
                minLength={10}
                required
              />
              <button
                type="button"
                className="sg-btn sg-btn-outline"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? "Masquer" : "Afficher"}
              >
                {showPwd ? <MdVisibility /> : <MdVisibilityOff />}
              </button>
            </div>
            <span className="sg-field-hint">
              Minimum 10 caractères. Le client devra le modifier à sa première connexion.
            </span>
            {fieldErrors.mot_de_passe_temporaire && (
              <span className="sg-field-error">{fieldErrors.mot_de_passe_temporaire}</span>
            )}
          </div>

          <div className="sg-form-actions">
            <button
              type="button"
              className="sg-btn sg-btn-outline"
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
            >
              {fr.common.annuler}
            </button>
            <button type="submit" className="sg-btn sg-btn-primary" disabled={submitting}>
              {submitting ? fr.common.chargement : "Créer le client"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
