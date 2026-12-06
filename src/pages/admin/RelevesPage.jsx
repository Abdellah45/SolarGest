import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MdNotificationsActive, MdSearch, MdTimeline } from "react-icons/md";
import { listCentrales, listCentraleReleves } from "../../api/centrales";
import { listEquipements } from "../../api/equipements";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import KpiCard from "../../components/ui/KpiCard";
import { fr } from "../../i18n/fr";
import { formatDateTime, formatKwh, getDefaultMonthRange } from "../../utils/formatters";

export default function RelevesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaults = getDefaultMonthRange();

  const [centrales, setCentrales] = useState([]);
  const [equipements, setEquipements] = useState([]);
  const [centraleId, setCentraleId] = useState(searchParams.get("centraleId") || "");
  const [du, setDu] = useState(defaults.du);
  const [au, setAu] = useState(defaults.au);

  const [releves, setReleves] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingReleves, setLoadingReleves] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const loadReleves = useCallback(async (targetCentraleId, fromDate, toDate) => {
    if (!targetCentraleId || !fromDate || !toDate) return;
    setLoadingReleves(true);
    setError("");
    try {
      const items = await listCentraleReleves(Number(targetCentraleId), {
        du: fromDate,
        au: toDate,
      });
      setReleves(items);
      setHasSearched(true);
    } catch (err) {
      setError(err?.message || fr.common.erreurInattendue);
    } finally {
      setLoadingReleves(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([listCentrales(), listEquipements()])
      .then(([plants, equips]) => {
        if (!active) return;
        setCentrales(plants);
        setEquipements(equips);
        const paramId = searchParams.get("centraleId");
        const initialId =
          paramId && plants.some((p) => String(p.id) === paramId)
            ? paramId
            : plants[0]?.id
              ? String(plants[0].id)
              : "";
        if (initialId) {
          setCentraleId(initialId);
          loadReleves(initialId, defaults.du, defaults.au);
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
  }, [defaults.au, defaults.du, loadReleves, searchParams]);

  const equipementsById = useMemo(() => {
    const map = new Map();
    equipements.forEach((eq) => map.set(eq.id, eq));
    return map;
  }, [equipements]);

  const totalProductionKwh = useMemo(
    () => releves.reduce((sum, r) => sum + (Number(r.energie_kwh) || 0), 0),
    [releves]
  );

  function handleSearch(e) {
    e.preventDefault();
    if (!centraleId) return;
    setSearchParams({ centraleId });
    loadReleves(centraleId, du, au);
  }

  const columns = useMemo(
    () => [
      {
        key: "horodatage",
        label: "Horodatage",
        sortable: true,
        render: (r) => formatDateTime(r.horodatage),
      },
      {
        key: "equipement_id",
        label: "Onduleur",
        sortable: true,
        sortValue: (r) => equipementsById.get(r.equipement_id)?.nom || `#${r.equipement_id}`,
        render: (r) => equipementsById.get(r.equipement_id)?.nom || `Onduleur #${r.equipement_id}`,
      },
      {
        key: "numero_serie",
        label: "Numéro de série",
        sortable: true,
        sortValue: (r) => equipementsById.get(r.equipement_id)?.numero_serie || "",
        render: (r) => equipementsById.get(r.equipement_id)?.numero_serie || "—",
      },
      {
        key: "energie_kwh",
        label: "Énergie produite",
        sortable: true,
        render: (r) =>
          Number(r.energie_kwh) === 0 ? (
            <span style={{ color: "var(--sg-danger-text)", fontWeight: 700 }}>
              0 kWh (production nulle mesurée)
            </span>
          ) : (
            <strong>{formatKwh(r.energie_kwh)}</strong>
          ),
      },
    ],
    [equipementsById]
  );

  return (
    <div className="sg-page">
      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onRetry={() => loadReleves(centraleId, du, au)}
        />
      )}

      <div className="sg-card">
        <form
          onSubmit={handleSearch}
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 14,
            flexWrap: "wrap",
          }}
        >
          <div className="sg-field" style={{ minWidth: 220, flex: 1 }}>
            <label className="sg-label" htmlFor="rel-centrale">
              Centrale solaire *
            </label>
            <select
              id="rel-centrale"
              className="sg-select"
              value={centraleId}
              onChange={(e) => setCentraleId(e.target.value)}
              disabled={loadingInit || centrales.length === 0}
              required
            >
              {centrales.length === 0 ? (
                <option value="">Aucune centrale disponible</option>
              ) : (
                centrales.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nom} ({c.localisation})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="sg-field" style={{ minWidth: 160 }}>
            <label className="sg-label" htmlFor="rel-du">
              {fr.common.du} *
            </label>
            <input
              id="rel-du"
              type="date"
              className="sg-input"
              value={du}
              onChange={(e) => setDu(e.target.value)}
              required
            />
          </div>

          <div className="sg-field" style={{ minWidth: 160 }}>
            <label className="sg-label" htmlFor="rel-au">
              {fr.common.au} *
            </label>
            <input
              id="rel-au"
              type="date"
              className="sg-input"
              value={au}
              min={du || undefined}
              onChange={(e) => setAu(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="sg-btn sg-btn-primary"
            disabled={loadingReleves || !centraleId}
          >
            <MdSearch size={18} /> {loadingReleves ? fr.common.chargement : fr.common.rechercher}
          </button>

          <Link to="/admin/alertes" className="sg-btn sg-btn-outline">
            <MdNotificationsActive size={18} /> Voir les alertes
          </Link>
        </form>
      </div>

      {hasSearched && (
        <div className="sg-grid-2">
          <KpiCard
            icon={MdTimeline}
            label="Production totale sur la période"
            value={releves.length > 0 ? formatKwh(totalProductionKwh) : "Aucune donnée reçue"}
            hint="Somme des relevés des onduleurs de la centrale (RG5)"
            accent="navy"
          />
          <KpiCard
            icon={MdTimeline}
            label="Nombre de relevés reçus"
            value={String(releves.length)}
            hint="Envoyés par le simulateur externe (lecture seule)"
            accent="amber"
          />
        </div>
      )}

      <div className="sg-card">
        {loadingInit || loadingReleves ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={releves}
            searchable
            searchPlaceholder="Filtrer par onduleur ou numéro de série..."
            emptyTitle="Aucune donnée de production reçue sur cette période."
            emptyDescription="Aucun relevé n'a été enregistré par le simulateur pour cette centrale et cet intervalle (à distinguer d'une mesure à 0 kWh)."
          />
        )}
      </div>
    </div>
  );
}
