import { apiRequest } from "./client";

export async function listContrats() {
  const res = await apiRequest("/contrats");
  return res?.data || [];
}

export function createContrat(payload) {
  return apiRequest("/contrats", {
    method: "POST",
    body: payload,
  });
}

export function updateContrat(contratId, payload) {
  return apiRequest(`/contrats/${contratId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function listMyContrats() {
  const res = await apiRequest("/moi/contrats");
  return res?.data || [];
}
