import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MdAdd, MdPictureAsPdf } from "react-icons/md";
import { extractFieldErrors } from "../../api/client";
import { createConsommation, listContratConsommations } from "../../api/consommations";
import { listContrats } from "../../api/contrats";
import BarChart from "../../components/charts/BarChart";
import AlertBanner from "../../components/ui/AlertBanner";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import DateRangePicker from "../../components/ui/DateRangePicker";
import { fr } from "../../i18n/fr";
import { formatDate, formatKwh } from "../../utils/formatters";

export default function ConsommationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [contrats, setContrats] = useState([]);
  const [selectedContratId, setSelectedContratId] = useState(searchParams.get("contratId") || "");

  const [periode, setPeriode] = useState("");
  const [energieKwh, setEnergieKwh] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pendingReplacement, setPendingReplacement] = useState(null);

  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [consommations, setConsommations] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const loadHistory = useCallback(async (contratId, fromDate, toDate) => {
    if (!contratId) {
      setConsommations([]);
      return;
    }
    setLoadingHistory(true);
    setHistoryError("");
    try {
      const items = await listContratConsommations(Number(contratId), {
        du: fromDate || undefined,
        au: toDate || undefined,
      });
      setConsommations(items);
    } catch (err) {
      setHistoryError(err?.message || fr.common.erreurInattendue);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listContrats()
      .then((ctList) => {
        if (!active) return;
        setContrats(ctList);
        const paramId = searchParams.get("contratId");
        const initialId =
          paramId && ctList.some((c) => String(c.id) === paramId)
            ? paramId
            : ctList[0]?.id
              ? String(ctList[0].id)
              : "";
        if (initialId) {
          setSelectedContratId(initialId);
          loadHistory(initialId, "", "");
        }
      })
      .catch((err) => {
        if (active) setHistoryError(err?.message || fr.common.erreurInattendue);
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, [loadHistory, searchParams]);

  const selectedContrat = useMemo(
    () => contrats.find((c) => String(c.id) === selectedContratId) || null,
    [contrats, selectedContratId]
  );

  const periodWarning = useMemo(() => {
    if (!selectedContrat || !periode) return "";
    if (selectedContrat.date_debut && periode < selectedContrat.date_debut) {
      return `Attention : la période est antérieure au début du contrat (${formatDate(selectedContrat.date_debut)}).`;
    }
    if (selectedContrat.date_fin && periode > selectedContrat.date_fin) {
      return `Attention : la période dépasse la fin du contrat (${formatDate(selectedContrat.date_fin)}).`;
    }
    return "";
  }, [selectedContrat, periode]);

  const totalKwh = useMemo(
    () => consommations.reduce((sum, c) => sum + (Number(c.energie_kwh) || 0), 0),
    [consommations]
  );

  const chartItems = useMemo(
    () =>
      [...consommations]
        .sort((a, b) => String(a.periode).localeCompare(String(b.periode)))
        .slice(-8)
        .map((c) => ({
          key: c.id,
          label: formatDate(c.periode),
          value: Number(c.energie_kwh) || 0,
        })),
    [consommations]
  );

  function handleSelectContrat(nextId) {
    setSelectedContratId(nextId);
    if (nextId) setSearchParams({ contratId: nextId });
    else setSearchParams({});
    loadHistory(nextId, du, au);
  }

  async function saveConsommation(payload) {
    await createConsommation({
      contrat_id: Number(payload.contratId),
      periode: payload.periode,
      energie_kwh: payload.val,
    });
    setSubmitSuccess(
      `Consommation de ${formatKwh(payload.val)} enregistrée pour le ${formatDate(payload.periode)}.`
    );
    setEnergieKwh("");
    setPendingReplacement(null);
    await loadHistory(payload.contratId, du, au);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError("");
    setSubmitSuccess("");

    const val = Number(energieKwh);
    if (Number.isNaN(val) || val < 0) {
      setFieldErrors({ energie_kwh: "La consommation ne peut pas être négative." });
      return;
    }

    setSubmitting(true);
    try {
      const historique = await listContratConsommations(Number(selectedContratId));
      if (historique.some((item) => item.periode === periode)) {
        setPendingReplacement({ contratId: selectedContratId, periode, val });
        return;
      }
      await saveConsommation({ contratId: selectedContratId, periode, val });
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) setFieldErrors(fields);
      setSubmitError(err?.message || fr.common.erreurInattendue);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmReplacement() {
    if (!pendingReplacement) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      await saveConsommation(pendingReplacement);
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
      { key: "periode", label: "Période", sortable: true, render: (r) => formatDate(r.periode) },
      {
        key: "energie_kwh",
        label: "Énergie consommée",
        sortable: true,
        render: (r) => <strong>{formatKwh(r.energie_kwh)}</strong>,
      },
    ],
    []
  );

  return (
    <div className="sg-page">
      <div className="sg-grid-2">
        <div className="sg-card">
          <div className="sg-card-header">
            <h2 className="sg-card-title">
              <MdAdd size={20} /> Enregistrer une consommation
            </h2>
          </div>

          {submitError && <AlertBanner variant="error" message={submitError} />}
          {submitSuccess && <AlertBanner variant="success" message={submitSuccess} />}

          <form className="sg-form" onSubmit={handleSubmit} style={{ marginTop: 12 }}>
            <div className="sg-field">
              <label className="sg-label" htmlFor="conso-contrat">
                Contrat *
              </label>
              <select
                id="conso-contrat"
                className={`sg-select ${fieldErrors.contrat_id ? "sg-input-error" : ""}`}
                value={selectedContratId}
                onChange={(e) => handleSelectContrat(e.target.value)}
                disabled={loadingInit || contrats.length === 0}
                required
              >
                {contrats.length === 0 ? (
                  <option value="">Aucun contrat disponible</option>
                ) : (
                  contrats.map((ct) => {
                    return (
                      <option key={ct.id} value={String(ct.id)}>
                        {ct.reference} — {ct.client.nom} ({ct.centrale.nom})
                      </option>
                    );
                  })
                )}
              </select>
              {selectedContrat && (
                <span className="sg-field-hint">
                  Validité : du {formatDate(selectedContrat.date_debut)} au{" "}
                  {selectedContrat.date_fin ? formatDate(selectedContrat.date_fin) : "indéterminée"}
                </span>
              )}
            </div>

            <div className="sg-field">
              <label className="sg-label" htmlFor="conso-periode">
                Période (date) *
              </label>
              <input
                id="conso-periode"
                type="date"
                className={`sg-input ${fieldErrors.periode ? "sg-input-error" : ""}`}
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                required
              />
              {periodWarning && <span className="sg-field-error">{periodWarning}</span>}
              {fieldErrors.periode && <span className="sg-field-error">{fieldErrors.periode}</span>}
            </div>

            <div className="sg-field">
              <label className="sg-label" htmlFor="conso-kwh">
                Consommation (kWh) *
              </label>
              <input
                id="conso-kwh"
                type="number"
                step="any"
                min="0"
                placeholder="Ex : 4500"
                className={`sg-input ${fieldErrors.energie_kwh ? "sg-input-error" : ""}`}
                value={energieKwh}
                onChange={(e) => setEnergieKwh(e.target.value)}
                required
              />
              {fieldErrors.energie_kwh && (
                <span className="sg-field-error">{fieldErrors.energie_kwh}</span>
              )}
            </div>

            <div className="sg-form-actions">
              <button
                type="button"
                className="sg-btn sg-btn-outline"
                onClick={() => {
                  setPeriode("");
                  setEnergieKwh("");
                  setFieldErrors({});
                  setSubmitError("");
                }}
              >
                {fr.common.reinitialiser}
              </button>
              <button
                type="submit"
                className="sg-btn sg-btn-primary"
                disabled={submitting || !selectedContratId}
              >
                {submitting ? fr.common.chargement : fr.common.enregistrer}
              </button>
            </div>
          </form>
        </div>

        <div className="sg-card">
          <div className="sg-card-header">
            <div>
              <h2 className="sg-card-title">Historique du contrat</h2>
              <p style={{ fontSize: "0.86rem", color: "var(--sg-text-secondary)", marginTop: 2 }}>
                Total sur la sélection : <strong>{formatKwh(totalKwh)}</strong>
              </p>
            </div>
            {selectedContratId && (
              <Link
                to={`/admin/rapports?contratId=${selectedContratId}`}
                className="sg-btn sg-btn-outline sg-btn-sm"
              >
                <MdPictureAsPdf size={16} /> Exporter le rapport PDF
              </Link>
            )}
          </div>

          <div style={{ marginBottom: 16 }}>
            <DateRangePicker
              du={du}
              au={au}
              onChangeDu={setDu}
              onChangeAu={setAu}
              onApply={() => loadHistory(selectedContratId, du, au)}
              loading={loadingHistory}
            />
          </div>

          {historyError && (
            <AlertBanner
              variant="error"
              message={historyError}
              onRetry={() => loadHistory(selectedContratId, du, au)}
            />
          )}

          {loadingHistory ? (
            <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
          ) : (
            <BarChart
              items={chartItems}
              emptyLabel="Aucune consommation enregistrée pour ce contrat."
            />
          )}
        </div>
      </div>

      <div className="sg-card">
        <div className="sg-card-header">
          <h3 className="sg-card-title">Détail des consommations</h3>
        </div>
        <DataTable
          columns={columns}
          rows={consommations}
          pageSize={8}
          emptyTitle="Aucune consommation trouvée."
        />
      </div>

      <ConfirmDialog
        open={Boolean(pendingReplacement)}
        title="Remplacer la consommation existante ?"
        message={
          pendingReplacement
            ? `Une consommation est déjà enregistrée pour le ${formatDate(pendingReplacement.periode)}. Voulez-vous la remplacer par ${formatKwh(pendingReplacement.val)} ?`
            : ""
        }
        confirmLabel="Remplacer"
        loading={submitting}
        onConfirm={handleConfirmReplacement}
        onCancel={() => setPendingReplacement(null)}
      />
    </div>
  );
}
