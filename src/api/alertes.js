import { apiRequest } from "./client";

export async function listAlertes(statut) {
  const res = await apiRequest("/alertes", {
    params: statut ? { statut } : undefined,
  });
  return res?.data || [];
}

export function treatAlerte(alerteId) {
  return apiRequest(`/alertes/${alerteId}/traitement`, {
    method: "POST",
  });
}
