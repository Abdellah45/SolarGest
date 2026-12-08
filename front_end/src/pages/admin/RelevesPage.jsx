import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MdNotificationsActive, MdSearch, MdTimeline } from "react-icons/md";
import { listCentrales, listCentraleReleves } from "../../api/centrales";
import { listEquipementReleves, listEquipements } from "../../api/equipements";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import KpiCard from "../../components/ui/KpiCard";
import { fr } from "../../i18n/fr";
import { formatDateTime, formatKwh, getDefaultMonthRange } from "../../utils/formatters";

export default function RelevesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialFilters] = useState(() => ({
    centraleId: searchParams.get("centraleId") || "",
    equipementId: searchParams.get("equipementId") || "",
  }));
  const defaults = getDefaultMonthRange();

  const [centrales, setCentrales] = useState([]);
  const [equipements, setEquipements] = useState([]);
  const [centraleId, setCentraleId] = useState(initialFilters.centraleId);
  const [equipementId, setEquipementId] = useState(initialFilters.equipementId);
  const [du, setDu] = useState(defaults.du);
  const [au, setAu] = useState(defaults.au);

  const [releves, setReleves] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingReleves, setLoadingReleves] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const loadReleves = useCallback(async (targetCentraleId, targetEquipementId, fromDate, toDate) => {
    if ((!targetCentraleId && !targetEquipementId) || !fromDate || !toDate) return;
    setLoadingReleves(true);
    setError("");
    try {
      const range = { du: fromDate, au: toDate };
      const items = targetEquipementId
        ? await listEquipementReleves(Number(targetEquipementId), range)
        : await listCentraleReleves(Number(targetCentraleId), range);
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
      .then(([plants, devices]) => {
        if (!active) return;
        setCentrales(plants);
        setEquipements(devices);
        const paramId = initialFilters.centraleId;
        const paramEquipementId = initialFilters.equipementId;
        const selectedEquipement = devices.find(
          (device) => String(device.id) === paramEquipementId
        );
        const initialId = selectedEquipement
          ? String(selectedEquipement.centrale.id)
          : paramId && plants.some((p) => String(p.id) === paramId)
            ? paramId
            : plants[0]?.id
              ? String(plants[0].id)
              : "";
        if (initialId) {
          setCentraleId(initialId);
          const initialEquipementId = selectedEquipement ? String(selectedEquipement.id) : "";
          setEquipementId(initialEquipementId);
          loadReleves(initialId, initialEquipementId, defaults.du, defaults.au);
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
  }, [defaults.au, defaults.du, initialFilters, loadReleves]);

  const equipementsCentrale = useMemo(
    () =>
      equipements.filter(
        (equipement) => equipement.centrale.id === Number(centraleId)
      ),
    [equipements, centraleId]
  );

  const totalProductionKwh = useMemo(
    () => releves.reduce((sum, r) => sum + (Number(r.energie_kwh) || 0), 0),
    [releves]
  );

  function handleSearch(e) {
    e.preventDefault();
    if (!centraleId) return;
    if (equipementId) setSearchParams({ centraleId, equipementId });
    else setSearchParams({ centraleId });
    loadReleves(centraleId, equipementId, du, au);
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
        key: "equipement",
        label: "Onduleur",
        sortable: true,
        sortValue: (r) => r.equipement.nom,
        render: (r) => r.equipement.nom,
      },
      {
        key: "reference",
        label: "Référence",
        sortable: true,
        sortValue: (r) => r.equipement.reference,
        render: (r) => r.equipement.reference,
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
    []
  );

  return (
    <div className="sg-page">
      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onRetry={() => loadReleves(centraleId, equipementId, du, au)}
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
              onChange={(e) => {
                setCentraleId(e.target.value);
                setEquipementId("");
              }}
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

          <div className="sg-field" style={{ minWidth: 220, flex: 1 }}>
            <label className="sg-label" htmlFor="rel-equipement">
              Onduleur (optionnel)
            </label>
            <select
              id="rel-equipement"
              className="sg-select"
              value={equipementId}
              onChange={(e) => setEquipementId(e.target.value)}
              disabled={!centraleId || equipementsCentrale.length === 0}
            >
              <option value="">Tous les onduleurs de la centrale</option>
              {equipementsCentrale.map((equipement) => (
                <option key={equipement.id} value={String(equipement.id)}>
                  {equipement.nom} ({equipement.reference})
                </option>
              ))}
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
            hint={
              equipementId
                ? "Somme des relevés de cet onduleur sur la période."
                : "Somme des relevés des onduleurs de la centrale (RG5)."
            }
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
            searchPlaceholder="Filtrer par onduleur ou référence..."
            emptyTitle="Aucune donnée de production reçue sur cette période."
            emptyDescription="Aucun relevé n'a été enregistré par le simulateur pour cette centrale et cet intervalle (à distinguer d'une mesure à 0 kWh)."
          />
        )}
      </div>
    </div>
  );
}
