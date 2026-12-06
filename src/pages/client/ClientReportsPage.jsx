import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MdDownload, MdPictureAsPdf } from "react-icons/md";
import { listMyContrats } from "../../api/contrats";
import { downloadConsumptionPdf } from "../../api/rapports";
import AlertBanner from "../../components/ui/AlertBanner";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { getDefaultMonthRange } from "../../utils/formatters";

export default function ClientReportsPage() {
  const [searchParams] = useSearchParams();
  const defaults = getDefaultMonthRange();

  const fetchMyContracts = useCallback(() => listMyContrats(), []);
  const { data: contrats, loading, error } = useAsync(fetchMyContracts, { initialData: [] });

  const [contratId, setContratId] = useState(searchParams.get("contratId") || "");
  const [du, setDu] = useState(defaults.du);
  const [au, setAu] = useState(defaults.au);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [downloadSuccess, setDownloadSuccess] = useState("");

  const effectiveContratId = contratId || (contrats[0]?.id ? String(contrats[0].id) : "");

  async function handleDownload(e) {
    e.preventDefault();
    setDownloadError("");
    setDownloadSuccess("");
    setDownloading(true);
    try {
      const file = await downloadConsumptionPdf({
        contrat_id: Number(effectiveContratId),
        du,
        au,
      });
      setDownloadSuccess(`Rapport téléchargé : ${file}`);
    } catch (err) {
      setDownloadError(err?.message || fr.common.erreurInattendue);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="sg-page">
      {error && <AlertBanner variant="error" message={error} />}

      <div className="sg-card" style={{ maxWidth: 580 }}>
        <div className="sg-card-header">
          <div>
            <h2 className="sg-card-title">
              <MdPictureAsPdf size={20} /> Exporter mon rapport de consommation (PDF)
            </h2>
            <p style={{ fontSize: "0.86rem", color: "var(--sg-text-secondary)", marginTop: 4 }}>
              Sélectionnez l&apos;un de vos contrats et la période souhaitée pour générer le PDF.
            </p>
          </div>
        </div>

        {downloadError && <AlertBanner variant="error" message={downloadError} />}
        {downloadSuccess && <AlertBanner variant="success" message={downloadSuccess} />}

        <form className="sg-form" onSubmit={handleDownload} style={{ marginTop: 14 }}>
          <div className="sg-field">
            <label className="sg-label" htmlFor="cli-rep-contrat">
              Mon contrat *
            </label>
            <select
              id="cli-rep-contrat"
              className="sg-select"
              value={effectiveContratId}
              onChange={(e) => setContratId(e.target.value)}
              disabled={loading || contrats.length === 0}
              required
            >
              {contrats.length === 0 ? (
                <option value="">Aucun contrat disponible</option>
              ) : (
                contrats.map((ct) => (
                  <option key={ct.id} value={String(ct.id)}>
                    {ct.reference} ({ct.centrale_nom || `Centrale #${ct.centrale_id}`})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="sg-form-row">
            <div className="sg-field">
              <label className="sg-label" htmlFor="cli-rep-du">
                {fr.common.du} *
              </label>
              <input
                id="cli-rep-du"
                type="date"
                className="sg-input"
                value={du}
                onChange={(e) => setDu(e.target.value)}
                required
              />
            </div>

            <div className="sg-field">
              <label className="sg-label" htmlFor="cli-rep-au">
                {fr.common.au} *
              </label>
              <input
                id="cli-rep-au"
                type="date"
                className="sg-input"
                value={au}
                min={du || undefined}
                onChange={(e) => setAu(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="sg-form-actions">
            <button
              type="submit"
              className="sg-btn sg-btn-primary"
              disabled={downloading || !effectiveContratId}
              style={{ width: "100%" }}
            >
              <MdDownload size={18} /> {downloading ? fr.common.chargement : "Générer le PDF"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
