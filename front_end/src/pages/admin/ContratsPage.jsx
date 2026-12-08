import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MdAdd, MdElectricMeter, MdVisibility } from "react-icons/md";
import { listCentrales } from "../../api/centrales";
import { extractFieldErrors } from "../../api/client";
import { listClients } from "../../api/clients";
import { createContrat, listContrats } from "../../api/contrats";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import Modal from "../../components/ui/Modal";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { formatDate } from "../../utils/formatters";

export default function ContratsPage() {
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

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    reference: "",
    client_id: "",
    centrale_id: "",
    date_debut: "",
    date_fin: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  function openCreate() {
    setForm({
      reference: "",
      client_id: "",
      centrale_id: "",
      date_debut: "",
      date_fin: "",
    });
    setFieldErrors({});
    setSubmitError("");
    setCreateOpen(true);
  }

  async function handleCreate(e) {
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
      const selectedClient = data.clients.find((client) => String(client.id) === form.client_id);
      const activatesClient = selectedClient?.statut === "EN_ATTENTE_CONTRAT";
      const disabledWithoutContract =
        selectedClient?.statut === "DESACTIVE" &&
        !data.contrats.some((contract) => contract.client.id === selectedClient.id);
      const created = await createContrat({
        reference: form.reference.trim(),
        client_id: Number(form.client_id),
        centrale_id: Number(form.centrale_id),
        date_debut: form.date_debut,
        date_fin: form.date_fin || null,
      });
      setCreateOpen(false);
      const statusMessage = activatesClient
        ? " Le compte client a été activé automatiquement."
        : disabledWithoutContract
          ? " Le compte reste désactivé ; réactivez-le depuis sa fiche après la création du contrat."
          : "";
      setSuccessMsg(`Contrat « ${created.reference} » créé avec succès.${statusMessage}`);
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
      {
        key: "client",
        label: "Client",
        sortable: true,
        sortValue: (r) => r.client.nom,
        render: (r) => r.client.nom,
      },
      {
        key: "centrale",
        label: "Centrale",
        sortable: true,
        sortValue: (r) => r.centrale.nom,
        render: (r) => r.centrale.nom,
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
          <div className="sg-table-actions">
            <Link to={`/admin/contrats/${r.id}`} className="sg-btn sg-btn-outline sg-btn-sm">
              <MdVisibility size={16} /> {fr.common.voir}
            </Link>
            <Link
              to={`/admin/consommations?contratId=${r.id}`}
              className="sg-btn sg-btn-outline sg-btn-sm"
            >
              <MdElectricMeter size={16} /> Consommations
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
        {loading && data.contrats.length === 0 ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={data.contrats}
            searchable
            searchPlaceholder="Rechercher par référence, client ou centrale..."
            emptyTitle="Aucun contrat enregistré."
            toolbarExtra={
              <button
                type="button"
                className="sg-btn sg-btn-amber"
                style={{ marginLeft: "auto" }}
                onClick={openCreate}
              >
                <MdAdd size={18} /> Créer un contrat
              </button>
            }
          />
        )}
      </div>

      <Modal open={createOpen} title="Créer un contrat" onClose={() => setCreateOpen(false)}>
        <form className="sg-form" onSubmit={handleCreate}>
          {submitError && <AlertBanner variant="error" message={submitError} />}

          <div className="sg-field">
            <label className="sg-label" htmlFor="ct-ref">
              Référence du contrat *
            </label>
            <input
              id="ct-ref"
              className={`sg-input ${fieldErrors.reference ? "sg-input-error" : ""}`}
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              placeholder="Ex: C-2026-001"
              maxLength={100}
              required
            />
            {fieldErrors.reference && (
              <span className="sg-field-error">{fieldErrors.reference}</span>
            )}
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="ct-client">
              Client *
            </label>
            <select
              id="ct-client"
              className={`sg-select ${fieldErrors.client_id ? "sg-input-error" : ""}`}
              value={form.client_id}
              onChange={(e) => setForm({ ...form, client_id: e.target.value })}
              required
            >
              <option value="">Sélectionner un client</option>
              {data.clients.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nom} ({c.email})
                  {c.statut === "EN_ATTENTE_CONTRAT"
                    ? ` — ${fr.statutCompte.EN_ATTENTE_CONTRAT}`
                    : c.statut === "DESACTIVE"
                      ? ` — ${fr.statutCompte.DESACTIVE}`
                      : ""}
                </option>
              ))}
            </select>
            {fieldErrors.client_id && (
              <span className="sg-field-error">{fieldErrors.client_id}</span>
            )}
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="ct-centrale">
              Centrale solaire *
            </label>
            <select
              id="ct-centrale"
              className={`sg-select ${fieldErrors.centrale_id ? "sg-input-error" : ""}`}
              value={form.centrale_id}
              onChange={(e) => setForm({ ...form, centrale_id: e.target.value })}
              required
            >
              <option value="">Sélectionner une centrale</option>
              {data.centrales.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nom} — {c.localisation}
                </option>
              ))}
            </select>
            {fieldErrors.centrale_id && (
              <span className="sg-field-error">{fieldErrors.centrale_id}</span>
            )}
          </div>

          <div className="sg-form-row">
            <div className="sg-field">
              <label className="sg-label" htmlFor="ct-debut">
                Date de début *
              </label>
              <input
                id="ct-debut"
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
              <label className="sg-label" htmlFor="ct-fin">
                Date de fin (optionnelle)
              </label>
              <input
                id="ct-fin"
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
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
            >
              {fr.common.annuler}
            </button>
            <button type="submit" className="sg-btn sg-btn-primary" disabled={submitting}>
              {submitting ? fr.common.chargement : "Créer le contrat"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
