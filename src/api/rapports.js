import { apiDownloadPdf } from "./client";

export function downloadProductionPdf({ centrale_id, du, au }) {
  return apiDownloadPdf("/rapports/production.pdf", {
    params: { centrale_id, du, au },
    fallbackFilename: "solargest-production.pdf",
  });
}

export function downloadConsumptionPdf({ contrat_id, du, au }) {
  return apiDownloadPdf("/rapports/consommation.pdf", {
    params: { contrat_id, du, au },
    fallbackFilename: "solargest-consommation.pdf",
  });
}
