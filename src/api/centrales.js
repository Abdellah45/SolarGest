import { apiRequest } from "./client";

export async function listCentrales() {
  const res = await apiRequest("/centrales");
  return res?.data || [];
}

export function createCentrale(payload) {
  return apiRequest("/centrales", {
    method: "POST",
    body: payload,
  });
}

export function updateCentrale(centraleId, payload) {
  return apiRequest(`/centrales/${centraleId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function listCentraleReleves(centraleId, { du, au }) {
  const res = await apiRequest(`/centrales/${centraleId}/releves`, {
    params: { du, au },
  });
  return res?.data || [];
}
