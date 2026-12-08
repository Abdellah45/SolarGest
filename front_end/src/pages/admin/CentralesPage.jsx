import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MdAdd, MdVisibility } from "react-icons/md";
import { createCentrale, listCentrales } from "../../api/centrales";
import { extractFieldErrors } from "../../api/client";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import Modal from "../../components/ui/Modal";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { formatKw, formatKwh } from "../../utils/formatters";

export default function CentralesPage() {
  const fetchCentrales = useCallback(() => listCentrales(), []);
  const { data: centrales, loading, error, execute: reload } = useAsync(fetchCentrales, {
    initialData: [],
  });

  const [createOpen, setCreateOpen] = useState(false);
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

  function openCreate() {
    setForm({
      nom: "",
      localisation: "",
      puissance_installee_kw: "",
      seuil_production_faible_kwh: "",
    });
    setFieldErrors({});
    setSubmitError("");
    setCreateOpen(true);
  }

  async function handleCreate(e) {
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
      const created = await createCentrale({
        nom: form.nom.trim(),
        localisation: form.localisation.trim(),
        puissance_installee_kw: puissance,
        seuil_production_faible_kwh: seuil,
      });
      setCreateOpen(false);
      setSuccessMsg(`Centrale « ${created.nom} » créée avec la référence ${created.reference}.`);
      await reload();
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) setFieldErrors(fields);
      setSubmitError(err?.message || fr.common.erreurInattendue);
    } finally {
      setSubmitting(false);
    }
  }

  const columns = useMemo(
    () => [
    { key: "reference", label: "Référence", sortable: true },
      { key: "nom", label: "Nom", sortable: true },
      { key: "localisation", label: "Localisation", sortable: true },
      {
        key: "puissance_installee_kw",
        label: "Puissance installée",
        sortable: true,
        render: (r) => formatKw(r.puissance_installee_kw),
      },
      {
        key: "seuil_production_faible_kwh",
        label: "Seuil production faible",
        sortable: true,
        render: (r) => formatKwh(r.seuil_production_faible_kwh),
      },
      {
        key: "actions",
        label: fr.common.actions,
        render: (r) => (
          <div className="sg-table-actions">
            <Link to={`/admin/centrales/${r.id}`} className="sg-btn sg-btn-outline sg-btn-sm">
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
      {successMsg && <AlertBanner variant="success" message={successMsg} />}
      {error && <AlertBanner variant="error" message={error} onRetry={reload} />}

      <div className="sg-card">
        {loading && centrales.length === 0 ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={centrales}
            searchable
            searchPlaceholder="Rechercher une centrale..."
            emptyTitle="Aucune centrale enregistrée."
            toolbarExtra={
              <button
                type="button"
                className="sg-btn sg-btn-amber"
                style={{ marginLeft: "auto" }}
                onClick={openCreate}
              >
                <MdAdd size={18} /> Ajouter une centrale
              </button>
            }
          />
        )}
      </div>

      <Modal open={createOpen} title="Ajouter une centrale" onClose={() => setCreateOpen(false)}>
        <form className="sg-form" onSubmit={handleCreate}>
          {submitError && <AlertBanner variant="error" message={submitError} />}

          <div className="sg-field">
            <label className="sg-label" htmlFor="centrale-nom">
              Nom de la centrale *
            </label>
            <input
              id="centrale-nom"
              className={`sg-input ${fieldErrors.nom ? "sg-input-error" : ""}`}
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              maxLength={150}
              required
            />
            {fieldErrors.nom && <span className="sg-field-error">{fieldErrors.nom}</span>}
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="centrale-loc">
              Localisation *
            </label>
            <input
              id="centrale-loc"
              className={`sg-input ${fieldErrors.localisation ? "sg-input-error" : ""}`}
              value={form.localisation}
              onChange={(e) => setForm({ ...form, localisation: e.target.value })}
              maxLength={255}
              required
            />
            {fieldErrors.localisation && (
              <span className="sg-field-error">{fieldErrors.localisation}</span>
            )}
          </div>

          <div className="sg-form-row">
            <div className="sg-field">
              <label className="sg-label" htmlFor="centrale-kw">
                Puissance installée (kW) *
              </label>
              <input
                id="centrale-kw"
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
              <label className="sg-label" htmlFor="centrale-seuil">
                Seuil production faible (kWh) *
              </label>
              <input
                id="centrale-seuil"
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
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
            >
              {fr.common.annuler}
            </button>
            <button type="submit" className="sg-btn sg-btn-primary" disabled={submitting}>
              {submitting ? fr.common.chargement : "Créer la centrale"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
