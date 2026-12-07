import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MdAdd, MdEdit } from "react-icons/md";
import { listCentrales } from "../../api/centrales";
import { extractFieldErrors } from "../../api/client";
import { createEquipement, listEquipements, updateEquipement } from "../../api/equipements";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import Modal from "../../components/ui/Modal";
import StatusBadge from "../../components/ui/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";

export default function EquipementsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCentrale = searchParams.get("centraleId") || "";

  const fetchAll = useCallback(async () => {
    const [equipements, centrales] = await Promise.all([listEquipements(), listCentrales()]);
    return { equipements, centrales };
  }, []);

  const { data, loading, error, execute: reload } = useAsync(fetchAll, {
    initialData: { equipements: [], centrales: [] },
  });

  const [centraleFilter, setCentraleFilter] = useState(initialCentrale);
  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | null
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ nom: "", numero_serie: "", centrale_id: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const centralesById = useMemo(() => {
    const map = new Map();
    data.centrales.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.centrales]);

  const filteredEquipements = useMemo(() => {
    if (!centraleFilter) return data.equipements;
    const cid = Number(centraleFilter);
    return data.equipements.filter((eq) => eq.centrale_id === cid);
  }, [data.equipements, centraleFilter]);

  function openCreate() {
    setEditingItem(null);
    setForm({
      nom: "",
      numero_serie: "",
      centrale_id: centraleFilter || (data.centrales[0]?.id ? String(data.centrales[0].id) : ""),
    });
    setFieldErrors({});
    setSubmitError("");
    setModalMode("create");
  }

  function openEdit(item) {
    setEditingItem(item);
    setForm({
      nom: item.nom || "",
      numero_serie: item.numero_serie || "",
      centrale_id: String(item.centrale_id),
    });
    setFieldErrors({});
    setSubmitError("");
    setModalMode("edit");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError("");
    setSubmitting(true);

    try {
      if (modalMode === "create") {
        const created = await createEquipement({
          nom: form.nom.trim(),
          numero_serie: form.numero_serie.trim(),
          centrale_id: Number(form.centrale_id),
        });
        setSuccessMsg(`Onduleur « ${created.nom} » ajouté.`);
      } else if (modalMode === "edit" && editingItem) {
        await updateEquipement(editingItem.id, {
          nom: form.nom.trim(),
          numero_serie: form.numero_serie.trim(),
        });
        setSuccessMsg("Équipement modifié avec succès.");
      }
      setModalMode(null);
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
      { key: "nom", label: "Nom", sortable: true },
      { key: "numero_serie", label: "Numéro de série", sortable: true },
      {
        key: "type",
        label: "Type",
        sortable: true,
        render: (r) => <StatusBadge value={r.type} />,
      },
      {
        key: "centrale_id",
        label: "Centrale associée",
        sortable: true,
        sortValue: (r) => centralesById.get(r.centrale_id)?.nom || `#${r.centrale_id}`,
        render: (r) => centralesById.get(r.centrale_id)?.nom || `Centrale #${r.centrale_id}`,
      },
      {
        key: "actions",
        label: fr.common.actions,
        render: (r) => (
          <button
            type="button"
            className="sg-btn sg-btn-outline sg-btn-sm"
            onClick={() => openEdit(r)}
          >
            <MdEdit size={16} /> {fr.common.modifier}
          </button>
        ),
      },
    ],
    [centralesById]
  );

  return (
    <div className="sg-page">
      {successMsg && <AlertBanner variant="success" message={successMsg} />}
      {error && <AlertBanner variant="error" message={error} onRetry={reload} />}

      <div className="sg-card">
        {loading && data.equipements.length === 0 ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredEquipements}
            searchable
            searchPlaceholder="Rechercher un onduleur ou numéro de série..."
            emptyTitle="Aucun équipement enregistré."
            toolbarExtra={
              <>
                <select
                  className="sg-select"
                  style={{ width: "auto", minWidth: 200 }}
                  aria-label="Filtrer par centrale"
                  value={centraleFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCentraleFilter(val);
                    if (val) setSearchParams({ centraleId: val });
                    else setSearchParams({});
                  }}
                >
                  <option value="">Toutes les centrales</option>
                  {data.centrales.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nom}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="sg-btn sg-btn-amber"
                  style={{ marginLeft: "auto" }}
                  onClick={openCreate}
                  disabled={data.centrales.length === 0}
                >
                  <MdAdd size={18} /> Ajouter un onduleur
                </button>
              </>
            }
          />
        )}
      </div>

      <Modal
        open={Boolean(modalMode)}
        title={modalMode === "create" ? "Ajouter un onduleur" : "Modifier l'équipement"}
        onClose={() => setModalMode(null)}
      >
        <form className="sg-form" onSubmit={handleSubmit}>
          {submitError && <AlertBanner variant="error" message={submitError} />}

          <div className="sg-field">
            <label className="sg-label" htmlFor="eq-nom">
              Nom *
            </label>
            <input
              id="eq-nom"
              className={`sg-input ${fieldErrors.nom ? "sg-input-error" : ""}`}
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              maxLength={150}
              required
            />
            {fieldErrors.nom && <span className="sg-field-error">{fieldErrors.nom}</span>}
          </div>

          <div className="sg-field">
            <label className="sg-label" htmlFor="eq-serial">
              Numéro de série *
            </label>
            <input
              id="eq-serial"
              className={`sg-input ${fieldErrors.numero_serie ? "sg-input-error" : ""}`}
              value={form.numero_serie}
              onChange={(e) => setForm({ ...form, numero_serie: e.target.value })}
              maxLength={100}
              required
            />
            {fieldErrors.numero_serie && (
              <span className="sg-field-error">{fieldErrors.numero_serie}</span>
            )}
          </div>

          {modalMode === "create" ? (
            <div className="sg-field">
              <label className="sg-label" htmlFor="eq-centrale">
                Centrale solaire *
              </label>
              <select
                id="eq-centrale"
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
          ) : (
            <div className="sg-form-row">
              <div className="sg-field">
                <label className="sg-label" htmlFor="eq-type-ro">
                  Type (non modifiable)
                </label>
                <input id="eq-type-ro" className="sg-input" value="ONDULEUR" disabled />
              </div>
              <div className="sg-field">
                <label className="sg-label" htmlFor="eq-centrale-ro">
                  Centrale (non modifiable)
                </label>
                <input
                  id="eq-centrale-ro"
                  className="sg-input"
                  value={
                    centralesById.get(Number(form.centrale_id))?.nom ||
                    `Centrale #${form.centrale_id}`
                  }
                  disabled
                />
              </div>
            </div>
          )}

          <div className="sg-form-actions">
            <button
              type="button"
              className="sg-btn sg-btn-outline"
              onClick={() => setModalMode(null)}
              disabled={submitting}
            >
              {fr.common.annuler}
            </button>
            <button type="submit" className="sg-btn sg-btn-primary" disabled={submitting}>
              {submitting
                ? fr.common.chargement
                : modalMode === "create"
                  ? "Ajouter l'onduleur"
                  : fr.common.enregistrerModifications}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
