import { apiRequest } from "./client";

export function createConsommation(payload) {
  return apiRequest("/consommations", {
    method: "POST",
    body: payload,
  });
}

export async function listContratConsommations(contratId, { du, au } = {}) {
  const res = await apiRequest(`/contrats/${contratId}/consommations`, {
    params: { du, au },
  });
  return res?.data || [];
}
