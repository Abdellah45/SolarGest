import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MdArrowBack, MdEdit, MdElectricMeter } from "react-icons/md";
import { listCentrales } from "../../api/centrales";
import { extractFieldErrors } from "../../api/client";
import { listClients } from "../../api/clients";
import { listContrats, updateContrat } from "../../api/contrats";
import AlertBanner from "../../components/ui/AlertBanner";
import Modal from "../../components/ui/Modal";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { formatDate } from "../../utils/formatters";

export default function ContratDetailPage() {
  const { contratId } = useParams();
  const idNum = Number(contratId);

  const fetchAll = useCallback(async () => {
    const [contrats, clients, centrales] = await Promise.all([
      listContrats(),
      listClients(),
      listCentrales(),
    ]);
    return { contrats, clients, centrales };
  }, []);

  const { data, loading, error, execute: reload } = useAsync(fetchAll, {
    initialData: { contrats: [], clients: [], centrales: [] },
  });

  const contrat = useMemo(
    () => data.contrats.find((c) => c.id === idNum) || null,
    [data.contrats, idNum]
  );

  const client = useMemo(
    () => (contrat ? data.clients.find((c) => c.id === contrat.client_id) : null),
    [data.clients, contrat]
  );

  const centrale = useMemo(
    () => (contrat ? data.centrales.find((c) => c.id === contrat.centrale_id) : null),
    [data.centrales, contrat]
  );

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ date_debut: "", date_fin: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  function openEdit() {
    if (!contrat) return;
    setForm({
      date_debut: contrat.date_debut || "",
      date_fin: contrat.date_fin || "",
    });
    setFieldErrors({});
    setSubmitError("");
    setEditOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError("");

    if (form.date_fin && form.date_fin < form.date_debut) {
      setFieldErrors({
        date_fin: "La date de fin ne peut pas être antérieure à la date de début.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await updateContrat(idNum, {
        date_debut: form.date_debut,
        date_fin: form.date_fin || null,
      });
      setEditOpen(false);
      setSuccessMsg("Dates du contrat mises à jour.");
      await reload();
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) setFieldErrors(fields);
      setSubmitError(err?.message || fr.common.erreurInattendue);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !contrat) {
    return (
      <div className="sg-page">
        <div className="sg-card">{fr.common.chargement}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="sg-page">
        <Link to="/admin/contrats" className="sg-back-link">
          <MdArrowBack /> Retour aux contrats
        </Link>
        <AlertBanner variant="error" message={error} onRetry={reload} />
      </div>
    );
  }

  if (!contrat) {
    return (
      <div className="sg-page">
        <Link to="/admin/contrats" className="sg-back-link">
          <MdArrowBack /> Retour aux contrats
        </Link>
        <AlertBanner variant="warning" message={fr.common.introuvable} />
      </div>
    );
  }

  return (
    <div className="sg-page">
      <Link to="/admin/contrats" className="sg-back-link">
        <MdArrowBack /> Retour à la liste des contrats
      </Link>

      {successMsg && <AlertBanner variant="success" message={successMsg} />}

      <div className="sg-card">
        <div className="sg-card-header">
          <h2 className="sg-card-title" style={{ fontSize: "1.25rem" }}>
            Contrat {contrat.reference}
          </h2>
          <div className="sg-table-actions" style={{ flexWrap: "wrap" }}>
            <button type="button" className="sg-btn sg-btn-outline sg-btn-sm" onClick={openEdit}>
              <MdEdit size={16} /> Modifier les dates
            </button>
            <Link
              to={`/admin/consommations?contratId=${contrat.id}`}
              className="sg-btn sg-btn-primary sg-btn-sm"
            >
              <MdElectricMeter size={16} /> Consulter les consommations
            </Link>
          </div>
        </div>

        <div className="sg-detail-grid">
          <div className="sg-detail-item">
            <span className="sg-detail-label">Référence</span>
            <span className="sg-detail-value">{contrat.reference}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Client</span>
            <span className="sg-detail-value">
              {client ? (
                <Link to={`/admin/clients/${client.id}`} style={{ textDecoration: "underline" }}>
                  {client.nom}
                </Link>
              ) : (
                `Client #${contrat.client_id}`
              )}
            </span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Centrale associée</span>
            <span className="sg-detail-value">
              {centrale ? (
                <Link to={`/admin/centrales/${centrale.id}`} style={{ textDecoration: "underline" }}>
                  {centrale.nom}
                </Link>
              ) : (
                `Centrale #${contrat.centrale_id}`
              )}
            </span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Date de début</span>
            <span className="sg-detail-value">{formatDate(contrat.date_debut)}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Date de fin</span>
            <span className="sg-detail-value">{formatDate(contrat.date_fin)}</span>
          </div>
        </div>
      </div>

      <Modal open={editOpen} title="Modifier les dates du contrat" onClose={() => setEditOpen(false)}>
        <form className="sg-form" onSubmit={handleSave}>
          {submitError && <AlertBanner variant="error" message={submitError} />}

          <div className="sg-field">
            <label className="sg-label" htmlFor="edit-ct-ref">
              Référence (non modifiable)
            </label>
            <input id="edit-ct-ref" className="sg-input" value={contrat.reference} disabled />
          </div>

          <div className="sg-form-row">
            <div className="sg-field">
              <label className="sg-label" htmlFor="edit-ct-debut">
                Date de début *
              </label>
              <input
                id="edit-ct-debut"
                type="date"
                className={`sg-input ${fieldErrors.date_debut ? "sg-input-error" : ""}`}
                value={form.date_debut}
                onChange={(e) => setForm({ ...form, date_debut: e.target.value })}
                required
              />
              {fieldErrors.date_debut && (
                <span className="sg-field-error">{fieldErrors.date_debut}</span>
              )}
            </div>

            <div className="sg-field">
              <label className="sg-label" htmlFor="edit-ct-fin">
                Date de fin (optionnelle)
              </label>
              <input
                id="edit-ct-fin"
                type="date"
                className={`sg-input ${fieldErrors.date_fin ? "sg-input-error" : ""}`}
                value={form.date_fin}
                min={form.date_debut || undefined}
                onChange={(e) => setForm({ ...form, date_fin: e.target.value })}
              />
              {fieldErrors.date_fin && (
                <span className="sg-field-error">{fieldErrors.date_fin}</span>
              )}
            </div>
          </div>

          <div className="sg-form-actions">
            <button
              type="button"
              className="sg-btn sg-btn-outline"
              onClick={() => setEditOpen(false)}
              disabled={submitting}
            >
              {fr.common.annuler}
            </button>
            <button type="submit" className="sg-btn sg-btn-primary" disabled={submitting}>
              {submitting ? fr.common.chargement : fr.common.enregistrer}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
