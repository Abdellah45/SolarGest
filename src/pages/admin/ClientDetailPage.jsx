import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  MdArrowBack,
  MdBlock,
  MdCheckCircle,
  MdContentCopy,
  MdEdit,
  MdLockReset,
} from "react-icons/md";
import { listCentrales } from "../../api/centrales";
import { extractFieldErrors } from "../../api/client";
import { listClients, resetClientPassword, updateClient } from "../../api/clients";
import { listContrats } from "../../api/contrats";
import AlertBanner from "../../components/ui/AlertBanner";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { formatDate } from "../../utils/formatters";

export default function ClientDetailPage() {
  const { clientId } = useParams();
  const idNum = Number(clientId);

  const fetchAll = useCallback(async () => {
    const [clients, contrats, centrales] = await Promise.all([
      listClients(),
      listContrats(),
      listCentrales(),
    ]);
    return { clients, contrats, centrales };
  }, []);

  const { data, loading, error, execute: reload } = useAsync(fetchAll, {
    initialData: { clients: [], contrats: [], centrales: [] },
  });

  const client = useMemo(
    () => data.clients.find((c) => c.id === idNum) || null,
    [data.clients, idNum]
  );

  const centralesById = useMemo(() => {
    const map = new Map();
    data.centrales.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.centrales]);

  const clientContrats = useMemo(
    () => data.contrats.filter((ct) => ct.client_id === idNum),
    [data.contrats, idNum]
  );

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ nom: "", telephone: "", adresse: "" });
  const [editErrors, setEditErrors] = useState({});
  const [editSubmitError, setEditSubmitError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetPwd, setResetPwd] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const [feedbackBanner, setFeedbackBanner] = useState(null);
  const [copied, setCopied] = useState(false);

  function openEdit() {
    if (!client) return;
    setEditForm({
      nom: client.nom || "",
      telephone: client.telephone || "",
      adresse: client.adresse || "",
    });
    setEditErrors({});
    setEditSubmitError("");
    setEditOpen(true);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setEditErrors({});
    setEditSubmitError("");
    setEditSubmitting(true);
    try {
      await updateClient(idNum, {
        nom: editForm.nom.trim(),
        telephone: editForm.telephone.trim() || null,
        adresse: editForm.adresse.trim() || null,
      });
      setEditOpen(false);
      setFeedbackBanner({ variant: "success", message: "Coordonnées du client mises à jour." });
      await reload();
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) setEditErrors(fields);
      setEditSubmitError(err?.message || fr.common.erreurInattendue);
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleToggleStatus() {
    if (!client) return;
    const nextStatut = client.statut === "ACTIF" ? "DESACTIVE" : "ACTIF";
    setStatusSubmitting(true);
    try {
      await updateClient(idNum, { statut: nextStatut });
      setStatusDialogOpen(false);
      setFeedbackBanner({
        variant: "success",
        message:
          nextStatut === "DESACTIVE"
            ? "Compte désactivé. L'historique et les contrats sont conservés et les jetons ont été révoqués."
            : "Compte réactivé avec succès.",
      });
      await reload();
    } catch (err) {
      setStatusDialogOpen(false);
      setFeedbackBanner({ variant: "error", message: err?.message || fr.common.erreurInattendue });
    } finally {
      setStatusSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setResetError("");
    if (resetPwd.length < 10) {
      setResetError(fr.auth.longueurMinMotDePasse);
      return;
    }
    if (resetPwd !== resetConfirm) {
      setResetError(fr.auth.motsDePasseDifferents);
      return;
    }

    setResetSubmitting(true);
    try {
      await resetClientPassword(idNum, resetPwd);
      setResetOpen(false);
      setCopied(false);
      setFeedbackBanner({
        variant: "success",
        message: `Nouveau mot de passe temporaire défini pour ${client.email}. Le client devra le changer à sa prochaine connexion.`,
        tempPwd: resetPwd,
      });
      setResetPwd("");
      setResetConfirm("");
      await reload();
    } catch (err) {
      setResetError(err?.message || fr.common.erreurInattendue);
    } finally {
      setResetSubmitting(false);
    }
  }

  const contratColumns = useMemo(
    () => [
      { key: "reference", label: "Référence", sortable: true },
      {
        key: "centrale_id",
        label: "Centrale",
        sortable: true,
        sortValue: (r) => centralesById.get(r.centrale_id)?.nom || `#${r.centrale_id}`,
        render: (r) => centralesById.get(r.centrale_id)?.nom || `Centrale #${r.centrale_id}`,
      },
      {
        key: "date_debut",
        label: "Date de début",
        sortable: true,
        render: (r) => formatDate(r.date_debut),
      },
      {
        key: "date_fin",
        label: "Date de fin",
        sortable: true,
        render: (r) => formatDate(r.date_fin),
      },
      {
        key: "actions",
        label: fr.common.actions,
        render: (r) => (
          <Link to={`/admin/contrats/${r.id}`} className="sg-btn sg-btn-outline sg-btn-sm">
            {fr.common.voir}
          </Link>
        ),
      },
    ],
    [centralesById]
  );

  if (loading && !client) {
    return (
      <div className="sg-page">
        <div className="sg-card">{fr.common.chargement}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="sg-page">
        <Link to="/admin/clients" className="sg-back-link">
          <MdArrowBack /> Retour aux clients
        </Link>
        <AlertBanner variant="error" message={error} onRetry={reload} />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="sg-page">
        <Link to="/admin/clients" className="sg-back-link">
          <MdArrowBack /> Retour aux clients
        </Link>
        <AlertBanner variant="warning" message={fr.common.introuvable} />
      </div>
    );
  }

  const isActive = client.statut === "ACTIF";

  return (
    <div className="sg-page">
      <Link to="/admin/clients" className="sg-back-link">
        <MdArrowBack /> Retour à la liste des clients
      </Link>

      {feedbackBanner && (
        <AlertBanner variant={feedbackBanner.variant}>
          <div>{feedbackBanner.message}</div>
          {feedbackBanner.tempPwd && (
            <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <code>{feedbackBanner.tempPwd}</code>
              <button
                type="button"
                className="sg-btn sg-btn-sm sg-btn-outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(feedbackBanner.tempPwd);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                <MdContentCopy size={15} /> {copied ? fr.common.copieEffectuee : fr.common.copier}
              </button>
            </div>
          )}
        </AlertBanner>
      )}

      <div className="sg-card">
        <div className="sg-card-header">
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <h2 className="sg-card-title" style={{ fontSize: "1.25rem" }}>
              {client.nom}
            </h2>
            <StatusBadge value={client.statut} />
          </div>

          <div className="sg-table-actions" style={{ flexWrap: "wrap" }}>
            <button type="button" className="sg-btn sg-btn-outline sg-btn-sm" onClick={openEdit}>
              <MdEdit size={16} /> {fr.common.modifier}
            </button>
            <button
              type="button"
              className="sg-btn sg-btn-outline sg-btn-sm"
              onClick={() => {
                setResetPwd("");
                setResetConfirm("");
                setResetError("");
                setResetOpen(true);
              }}
            >
              <MdLockReset size={16} /> Réinitialiser le mot de passe
            </button>
            <button
              type="button"
              className={`sg-btn sg-btn-sm ${isActive ? "sg-btn-danger" : "sg-btn-success"}`}
              onClick={() => setStatusDialogOpen(true)}
            >
              {isActive ? <MdBlock size={16} /> : <MdCheckCircle size={16} />}
              {isActive ? "Désactiver le compte" : "Réactiver le compte"}
            </button>
          </div>
        </div>

        <div className="sg-detail-grid">
          <div className="sg-detail-item">
            <span className="sg-detail-label">Adresse e-mail</span>
            <span className="sg-detail-value">{client.email}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Téléphone</span>
            <span className="sg-detail-value">{client.telephone || "—"}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Adresse</span>
            <span className="sg-detail-value">{client.adresse || "—"}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Changement mot de passe requis</span>
            <span className="sg-detail-value">
              {client.doit_changer_mot_de_passe ? "Oui (à la prochaine connexion)" : "Non"}
            </span>
          </div>
        </div>
      </div>

      <div className="sg-card">
        <div className="sg-card-header">
          <h3 className="sg-card-title">Contrats associés ({clientContrats.length})</h3>
        </div>
        <DataTable
          columns={contratColumns}
          rows={clientContrats}
          emptyTitle="Aucun contrat associé à ce client."
        />
      </div>

      <Modal open={editOpen} title="Modifier les coordonnées" onClose={() => setEditOpen(false)}>
        <form className="sg-form" onSubmit={handleSaveEdit}>
          {editSubmitError && <AlertBanner variant="error" message={editSubmitError} />}

          <div className="sg-field">
            <label className="sg-label" htmlFor="edit-email">
              Adresse e-mail (non modifiable)
            </label>
            <input id="edit-email" className="sg-input" value={client.email} disabled />
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="edit-nom">
              Nom *
            </label>
            <input
              id="edit-nom"
              className={`sg-input ${editErrors.nom ? "sg-input-error" : ""}`}
              value={editForm.nom}
              onChange={(e) => setEditForm({ ...editForm, nom: e.target.value })}
              maxLength={150}
              required
            />
            {editErrors.nom && <span className="sg-field-error">{editErrors.nom}</span>}
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="edit-tel">
              Téléphone
            </label>
            <input
              id="edit-tel"
              className={`sg-input ${editErrors.telephone ? "sg-input-error" : ""}`}
              value={editForm.telephone}
              onChange={(e) => setEditForm({ ...editForm, telephone: e.target.value })}
              maxLength={30}
            />
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="edit-adr">
              Adresse
            </label>
            <input
              id="edit-adr"
              className={`sg-input ${editErrors.adresse ? "sg-input-error" : ""}`}
              value={editForm.adresse}
              onChange={(e) => setEditForm({ ...editForm, adresse: e.target.value })}
              maxLength={255}
            />
          </div>

          <div className="sg-form-actions">
            <button
              type="button"
              className="sg-btn sg-btn-outline"
              onClick={() => setEditOpen(false)}
              disabled={editSubmitting}
            >
              {fr.common.annuler}
            </button>
            <button type="submit" className="sg-btn sg-btn-primary" disabled={editSubmitting}>
              {editSubmitting ? fr.common.chargement : fr.common.enregistrerModifications}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={resetOpen}
        title="Réinitialiser le mot de passe du client"
        onClose={() => setResetOpen(false)}
      >
        <form className="sg-form" onSubmit={handleResetPassword}>
          {resetError && <AlertBanner variant="error" message={resetError} />}
          <p style={{ fontSize: "0.9rem", color: "var(--sg-text-secondary)" }}>
            Définissez un nouveau mot de passe temporaire pour <strong>{client.nom}</strong>. Il
            devra le modifier à sa prochaine connexion.
          </p>

          <div className="sg-field">
            <label className="sg-label" htmlFor="reset-pwd">
              Nouveau mot de passe temporaire *
            </label>
            <input
              id="reset-pwd"
              type="password"
              className="sg-input"
              value={resetPwd}
              onChange={(e) => setResetPwd(e.target.value)}
              minLength={10}
              required
            />
            <span className="sg-field-hint">{fr.auth.longueurMinMotDePasse}</span>
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="reset-confirm">
              Confirmer le mot de passe temporaire *
            </label>
            <input
              id="reset-confirm"
              type="password"
              className="sg-input"
              value={resetConfirm}
              onChange={(e) => setResetConfirm(e.target.value)}
              minLength={10}
              required
            />
          </div>

          <div className="sg-form-actions">
            <button
              type="button"
              className="sg-btn sg-btn-outline"
              onClick={() => setResetOpen(false)}
              disabled={resetSubmitting}
            >
              {fr.common.annuler}
            </button>
            <button type="submit" className="sg-btn sg-btn-primary" disabled={resetSubmitting}>
              {resetSubmitting ? fr.common.chargement : fr.common.confirmer}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={statusDialogOpen}
        title={isActive ? "Désactiver le compte client ?" : "Réactiver le compte client ?"}
        message={
          isActive
            ? `Le client « ${client.nom} » ne pourra plus se connecter et ses jetons d'accès seront révoqués. Ses contrats et son historique seront conservés.`
            : `Le client « ${client.nom} » pourra de nouveau se connecter à SolarGest.`
        }
        confirmLabel={isActive ? "Désactiver" : "Réactiver"}
        confirmVariant={isActive ? "danger" : "primary"}
        loading={statusSubmitting}
        onConfirm={handleToggleStatus}
        onCancel={() => setStatusDialogOpen(false)}
      />
    </div>
  );
}
