import { useCallback, useMemo, useState } from "react";
import { MdCheckCircle } from "react-icons/md";
import { listAlertes, treatAlerte } from "../../api/alertes";
import { listCentrales } from "../../api/centrales";
import { listEquipements } from "../../api/equipements";
import AlertBanner from "../../components/ui/AlertBanner";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import StatusBadge from "../../components/ui/StatusBadge";
import { useAlertsBadge } from "../../context/alertsBadgeContext";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { formatDateTime } from "../../utils/formatters";

export default function AlertesPage() {
  const { refreshAlertsCount } = useAlertsBadge();
  const [statutFilter, setStatutFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const fetchAll = useCallback(async () => {
    const [alertes, equipements, centrales] = await Promise.all([
      listAlertes(statutFilter || undefined),
      listEquipements(),
      listCentrales(),
    ]);
    return { alertes, equipements, centrales };
  }, [statutFilter]);

  const { data, loading, error, execute: reload } = useAsync(fetchAll, {
    initialData: { alertes: [], equipements: [], centrales: [] },
  });

  const equipementsById = useMemo(() => {
    const map = new Map();
    data.equipements.forEach((eq) => map.set(eq.id, eq));
    return map;
  }, [data.equipements]);

  const centralesById = useMemo(() => {
    const map = new Map();
    data.centrales.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.centrales]);

  const filteredAlertes = useMemo(() => {
    if (!typeFilter) return data.alertes;
    return data.alertes.filter((a) => a.type === typeFilter);
  }, [data.alertes, typeFilter]);

  const [targetAlerte, setTargetAlerte] = useState(null);
  const [treating, setTreating] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function handleConfirmTreat() {
    if (!targetAlerte) return;
    setTreating(true);
    setFeedback(null);
    try {
      await treatAlerte(targetAlerte.id);
      setTargetAlerte(null);
      setFeedback({ variant: "success", message: "Alerte marquée comme traitée." });
      await Promise.all([reload(), refreshAlertsCount()]);
    } catch (err) {
      setTargetAlerte(null);
      setFeedback({ variant: "error", message: err?.message || fr.common.erreurInattendue });
    } finally {
      setTreating(false);
    }
  }

  const columns = useMemo(
    () => [
      {
        key: "type",
        label: "Type",
        sortable: true,
        render: (r) => <StatusBadge value={r.type} />,
      },
      {
        key: "equipement_id",
        label: "Équipement",
        sortable: true,
        sortValue: (r) => equipementsById.get(r.equipement_id)?.nom || `#${r.equipement_id}`,
        render: (r) => {
          const eq = equipementsById.get(r.equipement_id);
          return eq ? `${eq.nom} (${eq.numero_serie})` : `Équipement #${r.equipement_id}`;
        },
      },
      {
        key: "centrale",
        label: "Centrale",
        sortable: true,
        sortValue: (r) => {
          const eq = equipementsById.get(r.equipement_id);
          return (eq && centralesById.get(eq.centrale_id)?.nom) || "";
        },
        render: (r) => {
          const eq = equipementsById.get(r.equipement_id);
          if (!eq) return "—";
          return centralesById.get(eq.centrale_id)?.nom || `Centrale #${eq.centrale_id}`;
        },
      },
      {
        key: "date_creation",
        label: "Date de création",
        sortable: true,
        render: (r) => formatDateTime(r.date_creation),
      },
      {
        key: "date_traitement",
        label: "Date de traitement",
        sortable: true,
        render: (r) => formatDateTime(r.date_traitement),
      },
      {
        key: "statut",
        label: "Statut",
        sortable: true,
        render: (r) => <StatusBadge value={r.statut} />,
      },
      {
        key: "actions",
        label: fr.common.actions,
        render: (r) =>
          r.statut === "NON_TRAITEE" ? (
            <button
              type="button"
              className="sg-btn sg-btn-outline sg-btn-sm"
              onClick={() => setTargetAlerte(r)}
            >
              <MdCheckCircle size={16} /> Marquer comme traitée
            </button>
          ) : (
            <span style={{ fontSize: "0.84rem", color: "var(--sg-text-muted)" }}>Traitée</span>
          ),
      },
    ],
    [equipementsById, centralesById]
  );

  return (
    <div className="sg-page">
      {feedback && <AlertBanner variant={feedback.variant} message={feedback.message} />}
      {error && <AlertBanner variant="error" message={error} onRetry={reload} />}

      <div className="sg-card">
        {loading && data.alertes.length === 0 ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredAlertes}
            searchable
            searchPlaceholder="Rechercher par équipement ou centrale..."
            emptyTitle="Aucune alerte correspondante."
            toolbarExtra={
              <>
                <select
                  className="sg-select"
                  style={{ width: "auto", minWidth: 170 }}
                  aria-label="Filtrer par type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="">Tous les types</option>
                  <option value="PANNE">{fr.typeAlerte.PANNE}</option>
                  <option value="PRODUCTION_FAIBLE">{fr.typeAlerte.PRODUCTION_FAIBLE}</option>
                </select>
                <select
                  className="sg-select"
                  style={{ width: "auto", minWidth: 180 }}
                  aria-label="Filtrer par statut"
                  value={statutFilter}
                  onChange={(e) => setStatutFilter(e.target.value)}
                >
                  <option value="">Tous les statuts</option>
                  <option value="NON_TRAITEE">{fr.statutAlerte.NON_TRAITEE}</option>
                  <option value="TRAITEE">{fr.statutAlerte.TRAITEE}</option>
                </select>
              </>
            }
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(targetAlerte)}
        title="Marquer l'alerte comme traitée ?"
        message="Confirmez-vous la prise en charge de cette anomalie de production ?"
        confirmLabel="Marquer comme traitée"
        loading={treating}
        onConfirm={handleConfirmTreat}
        onCancel={() => setTargetAlerte(null)}
      />
    </div>
  );
}
