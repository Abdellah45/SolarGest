import { useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { MdElectricMeter, MdPictureAsPdf } from "react-icons/md";
import { listMyContrats } from "../../api/contrats";
import AlertBanner from "../../components/ui/AlertBanner";
import DataTable from "../../components/ui/DataTable";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { formatDate } from "../../utils/formatters";

export default function ClientContractsPage() {
  const fetchMyContracts = useCallback(() => listMyContrats(), []);
  const { data: contrats, loading, error, execute: reload } = useAsync(fetchMyContracts, {
    initialData: [],
  });

  const columns = useMemo(
    () => [
      { key: "reference", label: "Référence", sortable: true },
      {
        key: "centrale",
        label: "Centrale associée",
        sortable: true,
        sortValue: (r) => r.centrale.nom,
        render: (r) => r.centrale.nom,
      },
      {
        key: "date_debut",
        label: "Date de début",
        sortable: true,
        render: (r) => formatDate(r.date_debut),
      },
      {
        key: "date_fin",
        label: "Date de fin",
        sortable: true,
        render: (r) => formatDate(r.date_fin),
      },
      {
        key: "actions",
        label: fr.common.actions,
        render: (r) => (
          <div className="sg-table-actions">
            <Link
              to={`/client/consommation?contratId=${r.id}`}
              className="sg-btn sg-btn-primary sg-btn-sm"
            >
              <MdElectricMeter size={16} /> Voir ma consommation
            </Link>
            <Link
              to={`/client/rapports?contratId=${r.id}`}
              className="sg-btn sg-btn-outline sg-btn-sm"
            >
              <MdPictureAsPdf size={16} /> Exporter PDF
            </Link>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="sg-page">
      {error && <AlertBanner variant="error" message={error} onRetry={reload} />}

      <div className="sg-card">
        {loading && contrats.length === 0 ? (
          <p style={{ color: "var(--sg-text-muted)" }}>{fr.common.chargement}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={contrats}
            emptyTitle="Vous n'avez aucun contrat enregistré."
            emptyDescription="Vos contrats apparaîtront ici dès qu'ils auront été créés par un administrateur."
          />
        )}
      </div>
    </div>
  );
}
