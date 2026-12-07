import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MdElectricMeter, MdPictureAsPdf } from "react-icons/md";
import { listContratConsommations } from "../../api/consommations";
import { listMyContrats } from "../../api/contrats";
import BarChart from "../../components/charts/BarChart";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import DateRangePicker from "../../components/ui/DateRangePicker";
import KpiCard from "../../components/ui/KpiCard";
import { fr } from "../../i18n/fr";
import { formatDate, formatKwh } from "../../utils/formatters";

export default function ClientConsumptionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [contrats, setContrats] = useState([]);
  const [selectedContratId, setSelectedContratId] = useState(searchParams.get("contratId") || "");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [consommations, setConsommations] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState("");

  const loadConsumptions = useCallback(async (contratId, fromDate, toDate) => {
    if (!contratId) {
      setConsommations([]);
      return;
    }
    setLoadingList(true);
    setError("");
    try {
      const items = await listContratConsommations(Number(contratId), {
        du: fromDate || undefined,
        au: toDate || undefined,
      });
      setConsommations(items);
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
        const paramId = searchParams.get("contratId");
        const initialId =
          paramId && list.some((c) => String(c.id) === paramId)
            ? paramId
            : list[0]?.id
              ? String(list[0].id)
              : "";
        if (initialId) {
          setSelectedContratId(initialId);
          loadConsumptions(initialId, "", "");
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
  }, [loadConsumptions, searchParams]);

  const selectedContrat = useMemo(
    () => contrats.find((c) => String(c.id) === selectedContratId) || null,
    [contrats, selectedContratId]
  );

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
          label: formatDate(c.periode),
          value: Number(c.energie_kwh) || 0,
        })),
    [consommations]
  );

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
      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onRetry={() => loadConsumptions(selectedContratId, du, au)}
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
                loadConsumptions(val, du, au);
              }}
            >
              {contrats.length === 0 ? (
                <option value="">Aucun contrat</option>
              ) : (
                contrats.map((ct) => (
                  <option key={ct.id} value={String(ct.id)}>
                    {ct.reference} ({ct.centrale_nom || `Centrale #${ct.centrale_id}`})
                  </option>
                ))
              )}
            </select>
          </div>

          <DateRangePicker
            du={du}
            au={au}
            onChangeDu={setDu}
            onChangeAu={setAu}
            onApply={() => loadConsumptions(selectedContratId, du, au)}
            loading={loadingList}
          />

          {selectedContratId && (
            <Link
              to={`/client/rapports?contratId=${selectedContratId}`}
              className="sg-btn sg-btn-amber"
            >
              <MdPictureAsPdf size={18} /> Exporter le rapport PDF
            </Link>
          )}
        </div>
      </div>

      {selectedContrat && (
        <div className="sg-grid-2">
          <KpiCard
            icon={MdElectricMeter}
            label="Consommation totale sur la sélection"
            value={formatKwh(totalKwh)}
            hint={`Contrat ${selectedContrat.reference} — ${
              selectedContrat.centrale_nom || `Centrale #${selectedContrat.centrale_id}`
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
