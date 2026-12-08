import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MdAdd, MdPictureAsPdf } from "react-icons/md";
import { extractFieldErrors } from "../../api/client";
import { createConsommation, listContratConsommations } from "../../api/consommations";
import { listContrats } from "../../api/contrats";
import { downloadConsumptionPdf } from "../../api/rapports";
import BarChart from "../../components/charts/BarChart";
import AlertBanner from "../../components/ui/AlertBanner";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import MonthRangePicker from "../../components/ui/MonthRangePicker";
import { fr } from "../../i18n/fr";
import {
  formatMonth,
  getConsumptionMonthRange,
  getContractMonthCoverage,
  monthToEndDate,
  monthToStartDate,
} from "../../utils/consommation";
import { formatDate, formatKwh } from "../../utils/formatters";

export default function ConsommationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialContratId] = useState(() => searchParams.get("contratId") || "");

  const [contrats, setContrats] = useState([]);
  const [selectedContratId, setSelectedContratId] = useState(initialContratId);

  const [moisSaisie, setMoisSaisie] = useState("");
  const [energieKwh, setEnergieKwh] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pendingReplacement, setPendingReplacement] = useState(null);

  const [moisDu, setMoisDu] = useState("");
  const [moisAu, setMoisAu] = useState("");
  const [plageAppliquee, setPlageAppliquee] = useState(null);
  const [consommations, setConsommations] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [pdfSuccess, setPdfSuccess] = useState("");

  const loadHistory = useCallback(async (contratId, fromMonth, toMonth, initializeRange = false) => {
    if (!contratId) {
      setConsommations([]);
      return;
    }
    setLoadingHistory(true);
    setHistoryError("");
    try {
      const items = await listContratConsommations(Number(contratId), {
        du: monthToStartDate(fromMonth),
        au: monthToEndDate(toMonth),
      });
      setConsommations(items);
      if (initializeRange) {
        const range = getConsumptionMonthRange(items);
        if (range) {
          setMoisDu(range.du);
          setMoisAu(range.au);
          setPlageAppliquee(range);
        }
      }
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
        const initialId =
          initialContratId && ctList.some((c) => String(c.id) === initialContratId)
            ? initialContratId
            : ctList[0]?.id
              ? String(ctList[0].id)
              : "";
        if (initialId) {
          setSelectedContratId(initialId);
          loadHistory(initialId, "", "", true);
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
  }, [initialContratId, loadHistory]);

  const selectedContrat = useMemo(
    () => contrats.find((c) => String(c.id) === selectedContratId) || null,
    [contrats, selectedContratId]
  );

  const periodeCouverteSaisie = useMemo(
    () => getContractMonthCoverage(selectedContrat, moisSaisie),
    [selectedContrat, moisSaisie]
  );
  const erreurMoisSaisie =
    selectedContrat && moisSaisie && !periodeCouverteSaisie
      ? "Le mois choisi est en dehors de la période de validité du contrat."
      : "";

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
          label: formatMonth(c.periode),
          value: Number(c.energie_kwh) || 0,
        })),
    [consommations]
  );

  function handleSelectContrat(nextId) {
    setSelectedContratId(nextId);
    setMoisSaisie("");
    setFieldErrors((current) => ({ ...current, periode: undefined }));
    if (nextId) setSearchParams({ contratId: nextId });
    else setSearchParams({});
    loadHistory(nextId, plageAppliquee?.du || "", plageAppliquee?.au || "", !plageAppliquee);
  }

  async function saveConsommation(payload) {
    await createConsommation({
      contrat_id: Number(payload.contratId),
      periode: payload.periode,
      energie_kwh: payload.val,
    });
    setSubmitSuccess(
      `Consommation de ${formatKwh(payload.val)} enregistrée pour ${formatMonth(payload.periode)}.`
    );
    setEnergieKwh("");
    setPendingReplacement(null);
    await loadHistory(
      payload.contratId,
      plageAppliquee?.du || "",
      plageAppliquee?.au || "",
      !plageAppliquee
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError("");
    setSubmitSuccess("");

    if (!selectedContratId || !moisSaisie || !periodeCouverteSaisie) {
      setFieldErrors({
        periode: erreurMoisSaisie || "Sélectionnez un mois compris dans la période du contrat.",
      });
      return;
    }

    const val = Number(energieKwh);
    if (Number.isNaN(val) || val < 0) {
      setFieldErrors({ energie_kwh: "La consommation ne peut pas être négative." });
      return;
    }

    const periode = monthToStartDate(moisSaisie);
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

  async function handleExportPdf() {
    if (!plageAppliquee || !selectedContratId) return;
    setPdfError("");
    setPdfSuccess("");
    setPdfLoading(true);
    try {
      const file = await downloadConsumptionPdf({
        contrat_id: Number(selectedContratId),
        du: monthToStartDate(plageAppliquee.du),
        au: monthToEndDate(plageAppliquee.au),
      });
      setPdfSuccess(`Rapport téléchargé : ${file}`);
    } catch (err) {
      setPdfError(err?.message || fr.common.erreurInattendue);
    } finally {
      setPdfLoading(false);
    }
  }

  function handleApplyHistory() {
    if (!selectedContratId || !moisDu || !moisAu || moisAu < moisDu) {
      setHistoryError("Sélectionnez une plage de mois valide.");
      return;
    }

    const plage = { du: moisDu, au: moisAu };
    setPlageAppliquee(plage);
    setPdfError("");
    setPdfSuccess("");
    loadHistory(selectedContratId, plage.du, plage.au);
  }

  const columns = useMemo(
    () => [
      {
        key: "periode",
        label: "Mois",
        sortable: true,
        render: (row) => {
          const couverture = getContractMonthCoverage(selectedContrat, row.periode);

          return (
            <div>
              <strong>{formatMonth(row.periode)}</strong>
              {couverture && (
                <div className="sg-field-hint">
                  Dates couvertes : du {formatDate(couverture.debut)} au {formatDate(couverture.fin)}
                  {couverture.partielle ? " (mois partiel)" : ""}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "energie_kwh",
        label: "Énergie consommée",
        sortable: true,
        render: (r) => <strong>{formatKwh(r.energie_kwh)}</strong>,
      },
    ],
    [selectedContrat]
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
              <label className="sg-label" htmlFor="conso-mois">
                Mois de consommation *
              </label>
              <input
                id="conso-mois"
                type="month"
                className={`sg-input ${fieldErrors.periode ? "sg-input-error" : ""}`}
                value={moisSaisie}
                onChange={(e) => {
                  setMoisSaisie(e.target.value);
                  setFieldErrors((current) => ({ ...current, periode: undefined }));
                }}
                required
              />
              {periodeCouverteSaisie && (
                <span className="sg-field-hint">
                  Période couverte : du {formatDate(periodeCouverteSaisie.debut)} au{" "}
                  {formatDate(periodeCouverteSaisie.fin)}.
                  {" "}Saisissez la consommation réellement mesurée ; aucun prorata ne sera appliqué.
                </span>
              )}
              {erreurMoisSaisie && <span className="sg-field-error">{erreurMoisSaisie}</span>}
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
                  setMoisSaisie("");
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
              <button
                type="button"
                className="sg-btn sg-btn-outline sg-btn-sm"
                onClick={handleExportPdf}
                disabled={!plageAppliquee || pdfLoading}
              >
                <MdPictureAsPdf size={16} />{" "}
                {pdfLoading ? fr.common.chargement : "Exporter le rapport PDF"}
              </button>
            )}
          </div>
          <p className="sg-field-hint">
            {plageAppliquee
              ? "La plage appliquée correspond à l'historique affiché. Modifiez les mois puis appliquez une nouvelle plage avant l'export."
              : "Choisissez les mois et appliquez la plage pour afficher l'historique et activer l'export."}
          </p>
          {pdfError && <AlertBanner variant="error" message={pdfError} />}
          {pdfSuccess && <AlertBanner variant="success" message={pdfSuccess} />}

          <div style={{ marginBottom: 16 }}>
            <MonthRangePicker
              du={moisDu}
              au={moisAu}
              onChangeDu={setMoisDu}
              onChangeAu={setMoisAu}
              onApply={handleApplyHistory}
              loading={loadingHistory}
            />
          </div>

          {historyError && (
            <AlertBanner
              variant="error"
              message={historyError}
              onRetry={() =>
                loadHistory(selectedContratId, plageAppliquee?.du || "", plageAppliquee?.au || "")
              }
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
            ? `Une consommation est déjà enregistrée pour ${formatMonth(pendingReplacement.periode)}. Voulez-vous la remplacer par ${formatKwh(pendingReplacement.val)} ?`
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
