import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MdBolt, MdDownload, MdElectricMeter } from "react-icons/md";
import { listCentrales } from "../../api/centrales";
import { listClients } from "../../api/clients";
import { listContrats } from "../../api/contrats";
import { downloadConsumptionPdf, downloadProductionPdf } from "../../api/rapports";
import AlertBanner from "../../components/ui/AlertBanner";
import { useAsync } from "../../hooks/useAsync";
import { fr } from "../../i18n/fr";
import { getDefaultMonthRange } from "../../utils/formatters";

export default function AdminReportsPage() {
  const [searchParams] = useSearchParams();
  const defaults = getDefaultMonthRange();

  const fetchRefs = useCallback(async () => {
    const [centrales, contrats, clients] = await Promise.all([
      listCentrales(),
      listContrats(),
      listClients(),
    ]);
    return { centrales, contrats, clients };
  }, []);

  const { data, loading, error } = useAsync(fetchRefs, {
    initialData: { centrales: [], contrats: [], clients: [] },
  });

  const clientsById = useMemo(
    () => new Map(data.clients.map((c) => [c.id, c])),
    [data.clients]
  );

  const [prodCentraleId, setProdCentraleId] = useState("");
  const [prodDu, setProdDu] = useState(defaults.du);
  const [prodAu, setProdAu] = useState(defaults.au);
  const [prodLoading, setProdLoading] = useState(false);
  const [prodError, setProdError] = useState("");
  const [prodSuccess, setProdSuccess] = useState("");

  const [consContratId, setConsContratId] = useState(searchParams.get("contratId") || "");
  const [consDu, setConsDu] = useState(defaults.du);
  const [consAu, setConsAu] = useState(defaults.au);
  const [consLoading, setConsLoading] = useState(false);
  const [consError, setConsError] = useState("");
  const [consSuccess, setConsSuccess] = useState("");

  const effectiveProdCentraleId =
    prodCentraleId || (data.centrales[0]?.id ? String(data.centrales[0].id) : "");
  const effectiveConsContratId =
    consContratId || (data.contrats[0]?.id ? String(data.contrats[0].id) : "");

  async function handleExportProduction(e) {
    e.preventDefault();
    setProdError("");
    setProdSuccess("");
    setProdLoading(true);
    try {
      const file = await downloadProductionPdf({
        centrale_id: Number(effectiveProdCentraleId),
        du: prodDu,
        au: prodAu,
      });
      setProdSuccess(`Rapport téléchargé : ${file}`);
    } catch (err) {
      setProdError(err?.message || fr.common.erreurInattendue);
    } finally {
      setProdLoading(false);
    }
  }

  async function handleExportConsumption(e) {
    e.preventDefault();
    setConsError("");
    setConsSuccess("");
    setConsLoading(true);
    try {
      const file = await downloadConsumptionPdf({
        contrat_id: Number(effectiveConsContratId),
        du: consDu,
        au: consAu,
      });
      setConsSuccess(`Rapport téléchargé : ${file}`);
    } catch (err) {
      setConsError(err?.message || fr.common.erreurInattendue);
    } finally {
      setConsLoading(false);
    }
  }

  return (
    <div className="sg-page">
      {error && <AlertBanner variant="error" message={error} />}

      <div className="sg-grid-2">
        <div className="sg-card">
          <div className="sg-card-header">
            <div>
              <h2 className="sg-card-title">
                <MdBolt size={20} /> Rapport de production (PDF)
              </h2>
              <p style={{ fontSize: "0.86rem", color: "var(--sg-text-secondary)", marginTop: 4 }}>
                Générez un rapport de production journalier pour une centrale et une période.
              </p>
            </div>
          </div>

          {prodError && <AlertBanner variant="error" message={prodError} />}
          {prodSuccess && <AlertBanner variant="success" message={prodSuccess} />}

          <form className="sg-form" onSubmit={handleExportProduction} style={{ marginTop: 14 }}>
            <div className="sg-field">
              <label className="sg-label" htmlFor="rep-prod-centrale">
                Centrale solaire *
              </label>
              <select
                id="rep-prod-centrale"
                className="sg-select"
                value={effectiveProdCentraleId}
                onChange={(e) => setProdCentraleId(e.target.value)}
                disabled={loading || data.centrales.length === 0}
                required
              >
                {data.centrales.length === 0 ? (
                  <option value="">Aucune centrale disponible</option>
                ) : (
                  data.centrales.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nom} — {c.localisation}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="sg-form-row">
              <div className="sg-field">
                <label className="sg-label" htmlFor="rep-prod-du">
                  {fr.common.du} *
                </label>
                <input
                  id="rep-prod-du"
                  type="date"
                  className="sg-input"
                  value={prodDu}
                  onChange={(e) => setProdDu(e.target.value)}
                  required
                />
              </div>
              <div className="sg-field">
                <label className="sg-label" htmlFor="rep-prod-au">
                  {fr.common.au} *
                </label>
                <input
                  id="rep-prod-au"
                  type="date"
                  className="sg-input"
                  value={prodAu}
                  min={prodDu || undefined}
                  onChange={(e) => setProdAu(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="sg-form-actions">
              <button
                type="submit"
                className="sg-btn sg-btn-primary"
                disabled={prodLoading || !effectiveProdCentraleId}
                style={{ width: "100%" }}
              >
                <MdDownload size={18} />{" "}
                {prodLoading ? fr.common.chargement : "Générer le PDF de production"}
              </button>
            </div>
          </form>
        </div>

        <div className="sg-card">
          <div className="sg-card-header">
            <div>
              <h2 className="sg-card-title">
                <MdElectricMeter size={20} /> Rapport de consommation (PDF)
              </h2>
              <p style={{ fontSize: "0.86rem", color: "var(--sg-text-secondary)", marginTop: 4 }}>
                Générez un rapport de consommation pour un contrat et une période.
              </p>
            </div>
          </div>

          {consError && <AlertBanner variant="error" message={consError} />}
          {consSuccess && <AlertBanner variant="success" message={consSuccess} />}

          <form className="sg-form" onSubmit={handleExportConsumption} style={{ marginTop: 14 }}>
            <div className="sg-field">
              <label className="sg-label" htmlFor="rep-cons-contrat">
                Contrat *
              </label>
              <select
                id="rep-cons-contrat"
                className="sg-select"
                value={effectiveConsContratId}
                onChange={(e) => setConsContratId(e.target.value)}
                disabled={loading || data.contrats.length === 0}
                required
              >
                {data.contrats.length === 0 ? (
                  <option value="">Aucun contrat disponible</option>
                ) : (
                  data.contrats.map((ct) => {
                    const cl = clientsById.get(ct.client_id)?.nom || `Client #${ct.client_id}`;
                    return (
                      <option key={ct.id} value={String(ct.id)}>
                        {ct.reference} — {cl}
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <div className="sg-form-row">
              <div className="sg-field">
                <label className="sg-label" htmlFor="rep-cons-du">
                  {fr.common.du} *
                </label>
                <input
                  id="rep-cons-du"
                  type="date"
                  className="sg-input"
                  value={consDu}
                  onChange={(e) => setConsDu(e.target.value)}
                  required
                />
              </div>
              <div className="sg-field">
                <label className="sg-label" htmlFor="rep-cons-au">
                  {fr.common.au} *
                </label>
                <input
                  id="rep-cons-au"
                  type="date"
                  className="sg-input"
                  value={consAu}
                  min={consDu || undefined}
                  onChange={(e) => setConsAu(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="sg-form-actions">
              <button
                type="submit"
                className="sg-btn sg-btn-primary"
                disabled={consLoading || !effectiveConsContratId}
                style={{ width: "100%" }}
              >
                <MdDownload size={18} />{" "}
                {consLoading ? fr.common.chargement : "Générer le PDF de consommation"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
