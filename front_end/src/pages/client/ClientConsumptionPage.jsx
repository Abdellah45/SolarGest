import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MdElectricMeter, MdPictureAsPdf } from "react-icons/md";
import { listContratConsommations } from "../../api/consommations";
import { listMyContrats } from "../../api/contrats";
import { downloadConsumptionPdf } from "../../api/rapports";
import BarChart from "../../components/charts/BarChart";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import MonthRangePicker from "../../components/ui/MonthRangePicker";
import KpiCard from "../../components/ui/KpiCard";
import { fr } from "../../i18n/fr";
import {
  formatMonth,
  getConsumptionMonthRange,
  getContractMonthCoverage,
  monthToEndDate,
  monthToStartDate,
} from "../../utils/consommation";
import { formatDate, formatKwh } from "../../utils/formatters";

export default function ClientConsumptionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialContratId] = useState(() => searchParams.get("contratId") || "");
  const [contrats, setContrats] = useState([]);
  const [selectedContratId, setSelectedContratId] = useState(initialContratId);
  const [moisDu, setMoisDu] = useState("");
  const [moisAu, setMoisAu] = useState("");
  const [plageAppliquee, setPlageAppliquee] = useState(null);
  const [consommations, setConsommations] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [pdfSuccess, setPdfSuccess] = useState("");

  const loadConsumptions = useCallback(async (contratId, fromMonth, toMonth, initializeRange = false) => {
    if (!contratId) {
      setConsommations([]);
      return;
    }
    setLoadingList(true);
    setError("");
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
      setError(err?.message || fr.common.erreurInattendue);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listMyContrats()
      .then((list) => {
        if (!active) return;
        setContrats(list);
        const initialId =
          initialContratId && list.some((c) => String(c.id) === initialContratId)
            ? initialContratId
            : list[0]?.id
              ? String(list[0].id)
              : "";
        if (initialId) {
          setSelectedContratId(initialId);
          loadConsumptions(initialId, "", "", true);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || fr.common.erreurInattendue);
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
    };
  }, [initialContratId, loadConsumptions]);

  const selectedContrat = useMemo(
    () => contrats.find((c) => String(c.id) === selectedContratId) || null,
    [contrats, selectedContratId]
  );

  function handleApplyHistory() {
    if (!selectedContratId || !moisDu || !moisAu || moisAu < moisDu) {
      setError("Sélectionnez une plage de mois valide.");
      return;
    }

    const plage = { du: moisDu, au: moisAu };
    setPlageAppliquee(plage);
    setPdfError("");
    setPdfSuccess("");
    loadConsumptions(selectedContratId, plage.du, plage.au);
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

  const totalKwh = useMemo(
    () => consommations.reduce((sum, c) => sum + (Number(c.energie_kwh) || 0), 0),
    [consommations]
  );

  const chartItems = useMemo(
    () =>
      [...consommations]
        .sort((a, b) => String(a.periode).localeCompare(String(b.periode)))
        .map((c) => ({
          key: c.id,
          label: formatMonth(c.periode),
          value: Number(c.energie_kwh) || 0,
        })),
    [consommations]
  );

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
      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onRetry={() =>
            loadConsumptions(selectedContratId, plageAppliquee?.du || "", plageAppliquee?.au || "")
          }
        />
      )}

      <div className="sg-card">
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 14,
            flexWrap: "wrap",
          }}
        >
          <div className="sg-field" style={{ minWidth: 220, flex: 1, maxWidth: 340 }}>
            <label className="sg-label" htmlFor="cli-contrat">
              Contrat
            </label>
            <select
              id="cli-contrat"
              className="sg-select"
              value={selectedContratId}
              disabled={loadingInit || contrats.length === 0}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedContratId(val);
                if (val) setSearchParams({ contratId: val });
                else setSearchParams({});
                loadConsumptions(
                  val,
                  plageAppliquee?.du || "",
                  plageAppliquee?.au || "",
                  !plageAppliquee
                );
              }}
            >
              {contrats.length === 0 ? (
                <option value="">Aucun contrat</option>
              ) : (
                contrats.map((ct) => (
                  <option key={ct.id} value={String(ct.id)}>
                    {ct.reference} ({ct.centrale.nom})
                  </option>
                ))
              )}
            </select>
          </div>

          <MonthRangePicker
            du={moisDu}
            au={moisAu}
            onChangeDu={setMoisDu}
            onChangeAu={setMoisAu}
            onApply={handleApplyHistory}
            loading={loadingList}
          />

          {selectedContratId && (
            <button
              type="button"
              className="sg-btn sg-btn-amber"
              onClick={handleExportPdf}
              disabled={!plageAppliquee || pdfLoading}
            >
              <MdPictureAsPdf size={18} />{" "}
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
      </div>

      {selectedContrat && (
        <div className="sg-grid-2">
          <KpiCard
            icon={MdElectricMeter}
            label="Consommation totale sur la sélection"
            value={formatKwh(totalKwh)}
            hint={`Contrat ${selectedContrat.reference} — ${
              selectedContrat.centrale.nom
            }`}
            accent="navy"
          />
          <KpiCard
            icon={MdElectricMeter}
            label="Nombre de relevés de consommation"
            value={String(consommations.length)}
            hint={`Validité : du ${formatDate(selectedContrat.date_debut)} au ${
              selectedContrat.date_fin ? formatDate(selectedContrat.date_fin) : "indéterminée"
            }`}
            accent="amber"
          />
        </div>
      )}

      <div className="sg-card">
        <div className="sg-card-header">
          <h2 className="sg-card-title">Évolution par période</h2>
        </div>
        {loadingInit || loadingList ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <BarChart
            items={chartItems}
            emptyLabel="Aucune consommation enregistrée sur cette période."
          />
        )}
      </div>

      <div className="sg-card">
        <div className="sg-card-header">
          <h3 className="sg-card-title">Historique détaillé</h3>
        </div>
        <DataTable
          columns={columns}
          rows={consommations}
          emptyTitle="Aucune consommation enregistrée."
        />
      </div>
    </div>
  );
}
