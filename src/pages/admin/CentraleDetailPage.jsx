import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MdArrowBack, MdBolt, MdEdit, MdTimeline } from "react-icons/md";
import { listCentrales, updateCentrale } from "../../api/centrales";
import { extractFieldErrors } from "../../api/client";
import { listClients } from "../../api/clients";
import { listContrats } from "../../api/contrats";
import { listEquipements } from "../../api/equipements";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { formatDate, formatKw, formatKwh } from "../../utils/formatters";

export default function CentraleDetailPage() {
  const { centraleId } = useParams();
  const idNum = Number(centraleId);

  const fetchAll = useCallback(async () => {
    const [centrales, equipements, contrats, clients] = await Promise.all([
      listCentrales(),
      listEquipements(),
      listContrats(),
      listClients(),
    ]);
    return { centrales, equipements, contrats, clients };
  }, []);

  const { data, loading, error, execute: reload } = useAsync(fetchAll, {
    initialData: { centrales: [], equipements: [], contrats: [], clients: [] },
  });

  const centrale = useMemo(
    () => data.centrales.find((c) => c.id === idNum) || null,
    [data.centrales, idNum]
  );

  const clientsById = useMemo(() => {
    const map = new Map();
    data.clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.clients]);

  const plantEquipements = useMemo(
    () => data.equipements.filter((eq) => eq.centrale_id === idNum),
    [data.equipements, idNum]
  );

  const plantContrats = useMemo(
    () => data.contrats.filter((ct) => ct.centrale_id === idNum),
    [data.contrats, idNum]
  );

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({
    nom: "",
    localisation: "",
    puissance_installee_kw: "",
    seuil_production_faible_kwh: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  function openEdit() {
    if (!centrale) return;
    setForm({
      nom: centrale.nom || "",
      localisation: centrale.localisation || "",
      puissance_installee_kw: String(centrale.puissance_installee_kw ?? ""),
      seuil_production_faible_kwh: String(centrale.seuil_production_faible_kwh ?? ""),
    });
    setFieldErrors({});
    setSubmitError("");
    setEditOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError("");

    const puissance = Number(form.puissance_installee_kw);
    const seuil = Number(form.seuil_production_faible_kwh);
    const localErrors = {};
    if (!(puissance > 0)) {
      localErrors.puissance_installee_kw = "La puissance installée doit être supérieure à 0.";
    }
    if (Number.isNaN(seuil) || seuil < 0) {
      localErrors.seuil_production_faible_kwh = "Le seuil ne peut pas être négatif.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      await updateCentrale(idNum, {
        nom: form.nom.trim(),
        localisation: form.localisation.trim(),
        puissance_installee_kw: puissance,
        seuil_production_faible_kwh: seuil,
      });
      setEditOpen(false);
      setSuccessMsg("Centrale mise à jour avec succès.");
      await reload();
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) setFieldErrors(fields);
      setSubmitError(err?.message || fr.common.erreurInattendue);
    } finally {
      setSubmitting(false);
    }
  }

  const equipColumns = useMemo(
    () => [
      { key: "nom", label: "Nom", sortable: true },
      { key: "numero_serie", label: "Numéro de série", sortable: true },
      { key: "type", label: "Type", render: (r) => <StatusBadge value={r.type} /> },
    ],
    []
  );

  const contratColumns = useMemo(
    () => [
      { key: "reference", label: "Référence", sortable: true },
      {
        key: "client_id",
        label: "Client",
        sortable: true,
        sortValue: (r) => clientsById.get(r.client_id)?.nom || `#${r.client_id}`,
        render: (r) => clientsById.get(r.client_id)?.nom || `Client #${r.client_id}`,
      },
      { key: "date_debut", label: "Début", sortable: true, render: (r) => formatDate(r.date_debut) },
      { key: "date_fin", label: "Fin", sortable: true, render: (r) => formatDate(r.date_fin) },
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
    [clientsById]
  );

  if (loading && !centrale) {
    return (
      <div className="sg-page">
        <div className="sg-card">{fr.common.chargement}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="sg-page">
        <Link to="/admin/centrales" className="sg-back-link">
          <MdArrowBack /> Retour aux centrales
        </Link>
        <AlertBanner variant="error" message={error} onRetry={reload} />
      </div>
    );
  }

  if (!centrale) {
    return (
      <div className="sg-page">
        <Link to="/admin/centrales" className="sg-back-link">
          <MdArrowBack /> Retour aux centrales
        </Link>
        <AlertBanner variant="warning" message={fr.common.introuvable} />
      </div>
    );
  }

  return (
    <div className="sg-page">
      <Link to="/admin/centrales" className="sg-back-link">
        <MdArrowBack /> Retour à la liste des centrales
      </Link>

      {successMsg && <AlertBanner variant="success" message={successMsg} />}

      <div className="sg-card">
        <div className="sg-card-header">
          <h2 className="sg-card-title" style={{ fontSize: "1.25rem" }}>
            {centrale.nom}
          </h2>
          <div className="sg-table-actions" style={{ flexWrap: "wrap" }}>
            <button type="button" className="sg-btn sg-btn-outline sg-btn-sm" onClick={openEdit}>
              <MdEdit size={16} /> {fr.common.modifier}
            </button>
            <Link
              to={`/admin/equipements?centraleId=${centrale.id}`}
              className="sg-btn sg-btn-outline sg-btn-sm"
            >
              <MdBolt size={16} /> Consulter les équipements
            </Link>
            <Link
              to={`/admin/releves?centraleId=${centrale.id}`}
              className="sg-btn sg-btn-primary sg-btn-sm"
            >
              <MdTimeline size={16} /> Consulter les relevés
            </Link>
          </div>
        </div>

        <div className="sg-detail-grid">
          <div className="sg-detail-item">
            <span className="sg-detail-label">Localisation</span>
            <span className="sg-detail-value">{centrale.localisation}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Puissance installée</span>
            <span className="sg-detail-value">{formatKw(centrale.puissance_installee_kw)}</span>
          </div>
          <div className="sg-detail-item">
            <span className="sg-detail-label">Seuil production faible</span>
            <span className="sg-detail-value">
              {formatKwh(centrale.seuil_production_faible_kwh)}
            </span>
          </div>
        </div>
      </div>

      <div className="sg-grid-2">
        <div className="sg-card">
          <div className="sg-card-header">
            <h3 className="sg-card-title">Équipements ({plantEquipements.length})</h3>
          </div>
          <DataTable
            columns={equipColumns}
            rows={plantEquipements}
            pageSize={5}
            emptyTitle="Aucun équipement rattaché à cette centrale."
          />
        </div>

        <div className="sg-card">
          <div className="sg-card-header">
            <h3 className="sg-card-title">Contrats ({plantContrats.length})</h3>
          </div>
          <DataTable
            columns={contratColumns}
            rows={plantContrats}
            pageSize={5}
            emptyTitle="Aucun contrat rattaché à cette centrale."
          />
        </div>
      </div>

      <Modal open={editOpen} title="Modifier la centrale" onClose={() => setEditOpen(false)}>
        <form className="sg-form" onSubmit={handleSave}>
          {submitError && <AlertBanner variant="error" message={submitError} />}

          <div className="sg-field">
            <label className="sg-label" htmlFor="edit-c-nom">
              Nom *
            </label>
            <input
              id="edit-c-nom"
              className={`sg-input ${fieldErrors.nom ? "sg-input-error" : ""}`}
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              maxLength={150}
              required
            />
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="edit-c-loc">
              Localisation *
            </label>
            <input
              id="edit-c-loc"
              className={`sg-input ${fieldErrors.localisation ? "sg-input-error" : ""}`}
              value={form.localisation}
              onChange={(e) => setForm({ ...form, localisation: e.target.value })}
              maxLength={255}
              required
            />
          </div>

          <div className="sg-form-row">
            <div className="sg-field">
              <label className="sg-label" htmlFor="edit-c-kw">
                Puissance installée (kW) *
              </label>
              <input
                id="edit-c-kw"
                type="number"
                step="any"
                min="0.01"
                className={`sg-input ${fieldErrors.puissance_installee_kw ? "sg-input-error" : ""}`}
                value={form.puissance_installee_kw}
                onChange={(e) => setForm({ ...form, puissance_installee_kw: e.target.value })}
                required
              />
              {fieldErrors.puissance_installee_kw && (
                <span className="sg-field-error">{fieldErrors.puissance_installee_kw}</span>
              )}
            </div>

            <div className="sg-field">
              <label className="sg-label" htmlFor="edit-c-seuil">
                Seuil production faible (kWh) *
              </label>
              <input
                id="edit-c-seuil"
                type="number"
                step="any"
                min="0"
                className={`sg-input ${fieldErrors.seuil_production_faible_kwh ? "sg-input-error" : ""}`}
                value={form.seuil_production_faible_kwh}
                onChange={(e) => setForm({ ...form, seuil_production_faible_kwh: e.target.value })}
                required
              />
              {fieldErrors.seuil_production_faible_kwh && (
                <span className="sg-field-error">{fieldErrors.seuil_production_faible_kwh}</span>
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
              {submitting ? fr.common.chargement : fr.common.enregistrerModifications}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
