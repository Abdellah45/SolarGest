import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MdArrowForward,
  MdBolt,
  MdCheckCircle,
  MdElectricMeter,
  MdNotificationsActive,
  MdSolarPower,
} from "react-icons/md";
import { listAlertes, treatAlerte } from "../../api/alertes";
import { listCentrales } from "../../api/centrales";
import { getDashboard } from "../../api/dashboard";
import BarChart from "../../components/charts/BarChart";
import AlertBanner from "../../components/ui/AlertBanner";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import DateRangePicker from "../../components/ui/DateRangePicker";
import KpiCard from "../../components/ui/KpiCard";
import StatusBadge from "../../components/ui/StatusBadge";
import { useAlertsBadge } from "../../context/alertsBadgeContext";
import { fr } from "../../i18n/fr";
import { formatDateTime, formatKwh, getDefaultMonthRange } from "../../utils/formatters";

export default function DashboardPage() {
  const navigate = useNavigate();
  const { refreshAlertsCount } = useAlertsBadge();
  const defaults = useMemo(() => getDefaultMonthRange(), []);

  const [du, setDu] = useState(defaults.du);
  const [au, setAu] = useState(defaults.au);
  const [dashboard, setDashboard] = useState(null);
  const [alertes, setAlertes] = useState([]);
  const [centrales, setCentrales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [targetAlerte, setTargetAlerte] = useState(null);
  const [treating, setTreating] = useState(false);

  const loadData = useCallback(async (fromDate, toDate) => {
    setLoading(true);
    setError("");
    try {
      const [dash, alList, ceList] = await Promise.all([
        getDashboard({ du: fromDate, au: toDate }),
        listAlertes("NON_TRAITEE"),
        listCentrales(),
      ]);
      setDashboard(dash);
      setAlertes(alList);
      setCentrales(ceList);
    } catch (err) {
      setError(err?.message || fr.common.erreurInattendue);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getDashboard({ du: defaults.du, au: defaults.au }),
      listAlertes("NON_TRAITEE"),
      listCentrales(),
    ])
      .then(([dash, alList, ceList]) => {
        if (!active) return;
        setDashboard(dash);
        setAlertes(alList);
        setCentrales(ceList);
        setError("");
      })
      .catch((err) => {
        if (active) setError(err?.message || fr.common.erreurInattendue);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [defaults.au, defaults.du]);

  const productionItems = useMemo(
    () =>
      (dashboard?.production_par_centrale || []).map((item) => ({
        key: item.centrale_id,
        label: item.centrale_nom,
        value: item.production_kwh,
      })).sort((a, b) => {
        if (a.value === null) return b.value === null ? 0 : 1;
        if (b.value === null) return -1;
        return b.value - a.value;
      }),
    [dashboard]
  );

  const consumptionItems = useMemo(
    () =>
      (dashboard?.consommation_par_centrale || []).map((item) => ({
        key: item.centrale_id,
        label: item.centrale_nom,
        value: item.consommation_kwh,
      })).sort((a, b) => {
        if (a.value === null) return b.value === null ? 0 : 1;
        if (b.value === null) return -1;
        return b.value - a.value;
      }),
    [dashboard]
  );

  async function handleConfirmTreat() {
    if (!targetAlerte) return;
    setTreating(true);
    try {
      await treatAlerte(targetAlerte.id);
      setTargetAlerte(null);
      await Promise.all([loadData(du, au), refreshAlertsCount()]);
    } catch (err) {
      setTargetAlerte(null);
      setError(err?.message || fr.common.erreurInattendue);
    } finally {
      setTreating(false);
    }
  }

  const alertColumns = useMemo(
    () => [
      { key: "type", label: "Type", render: (r) => <StatusBadge value={r.type} /> },
      {
        key: "equipement",
        label: "Équipement",
        render: (r) => r.equipement.nom,
      },
      {
        key: "centrale",
        label: "Centrale",
        render: (r) => r.centrale.nom,
      },
      {
        key: "date_creation",
        label: "Date",
        render: (r) => formatDateTime(r.date_creation),
      },
      { key: "statut", label: "Statut", render: (r) => <StatusBadge value={r.statut} /> },
      {
        key: "actions",
        label: fr.common.actions,
        render: (r) => (
          <button
            type="button"
            className="sg-btn sg-btn-outline sg-btn-sm"
            onClick={() => setTargetAlerte(r)}
          >
            <MdCheckCircle size={16} /> Marquer comme traitée
          </button>
        ),
      },
    ],
    []
  );

  return (
    <div className="sg-page">
      <div className="sg-card" style={{ padding: "14px 20px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--sg-text-secondary)" }}>
            Période affichée :{" "}
            <strong style={{ color: "var(--sg-navy)" }}>
              {dashboard?.periode?.du || du} → {dashboard?.periode?.au || au}
            </strong>
          </span>
          <DateRangePicker
            du={du}
            au={au}
            onChangeDu={setDu}
            onChangeAu={setAu}
            onApply={() => loadData(du, au)}
            loading={loading}
          />
        </div>
      </div>

      {error && <AlertBanner variant="error" message={error} onRetry={() => loadData(du, au)} />}

      <div className="sg-grid-4">
        <KpiCard
          icon={MdBolt}
          label="Production totale"
          value={loading && !dashboard ? "—" : formatKwh(dashboard?.production_totale_kwh)}
          accent="navy"
        />
        <KpiCard
          icon={MdElectricMeter}
          label="Consommation totale"
          value={loading && !dashboard ? "—" : formatKwh(dashboard?.consommation_totale_kwh)}
          accent="amber"
        />
        <KpiCard
          icon={MdSolarPower}
          label="Centrales"
          value={loading && !dashboard ? "—" : String(centrales.length || productionItems.length)}
          accent="green"
          onClick={() => navigate("/admin/centrales")}
        />
        <KpiCard
          icon={MdNotificationsActive}
          label="Alertes non traitées"
          value={loading && !dashboard ? "—" : String(dashboard?.alertes_non_traitees ?? 0)}
          accent="red"
          onClick={() => navigate("/admin/alertes")}
        />
      </div>

      <div className="sg-grid-2">
        <div className="sg-card">
          <div className="sg-card-header">
            <div>
              <h2 className="sg-card-title">Production par centrale</h2>
              <p style={{ margin: "4px 0 0", color: "var(--sg-text-muted)", fontSize: "0.85rem" }}>
                Part du total de production mesurée sur la période
              </p>
            </div>
          </div>
          {loading && !dashboard ? (
            <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
          ) : (
            <BarChart
              items={productionItems}
              color="var(--sg-navy)"
              accentColor="var(--sg-amber)"
              normalizeByTotal
              emptyLabel="Aucune production enregistrée sur cette période."
            />
          )}
        </div>

        <div className="sg-card">
          <div className="sg-card-header">
            <div>
              <h2 className="sg-card-title">Consommation par centrale</h2>
              <p style={{ margin: "4px 0 0", color: "var(--sg-text-muted)", fontSize: "0.85rem" }}>
                Part du total de consommation enregistrée sur la période
              </p>
            </div>
          </div>
          {loading && !dashboard ? (
            <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
          ) : (
            <BarChart
              items={consumptionItems}
              color="var(--sg-amber)"
              accentColor="var(--sg-navy)"
              normalizeByTotal
              emptyLabel="Aucune consommation enregistrée sur cette période."
            />
          )}
        </div>
      </div>

      <div className="sg-card">
        <div className="sg-card-header">
          <h2 className="sg-card-title">
            <MdNotificationsActive size={20} /> Alertes récentes non traitées
          </h2>
          <Link to="/admin/alertes" className="sg-btn sg-btn-outline sg-btn-sm">
            Voir toutes les alertes <MdArrowForward size={16} />
          </Link>
        </div>

        <DataTable
          columns={alertColumns}
          rows={alertes.slice(0, 5)}
          pageSize={5}
          emptyTitle="Aucune alerte non traitée."
        />
      </div>

      <ConfirmDialog
        open={Boolean(targetAlerte)}
        title="Marquer l'alerte comme traitée ?"
        message="Confirmez-vous la prise en charge de cette alerte ?"
        confirmLabel="Marquer comme traitée"
        loading={treating}
        onConfirm={handleConfirmTreat}
        onCancel={() => setTargetAlerte(null)}
      />
    </div>
  );
}
