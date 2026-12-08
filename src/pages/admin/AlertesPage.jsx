import { useCallback, useMemo, useState } from "react";
import { MdCheckCircle } from "react-icons/md";
import { listAlertes, treatAlerte } from "../../api/alertes";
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
    const alertes = await listAlertes(statutFilter || undefined);
    return { alertes };
  }, [statutFilter]);

  const { data, loading, error, execute: reload } = useAsync(fetchAll, {
    initialData: { alertes: [] },
  });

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
        key: "equipement",
        label: "Équipement",
        sortable: true,
        sortValue: (r) => r.equipement.nom,
        render: (r) => `${r.equipement.nom} (${r.equipement.numero_serie})`,
      },
      {
        key: "centrale",
        label: "Centrale",
        sortable: true,
        sortValue: (r) => r.centrale.nom,
        render: (r) => r.centrale.nom,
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
    []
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
