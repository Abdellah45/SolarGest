import { apiRequest } from "./client";

export async function listClients() {
  const res = await apiRequest("/clients");
  return res?.data || [];
}

export function createClient(payload) {
  return apiRequest("/clients", {
    method: "POST",
    body: payload,
  });
}

export function updateClient(clientId, payload) {
  return apiRequest(`/clients/${clientId}`, {
    method: "PATCH",
    body: payload,
  });
}

export function resetClientPassword(clientId, motDePasseTemporaire) {
  return apiRequest(`/clients/${clientId}/reinitialisation-mot-de-passe`, {
    method: "POST",
    body: { mot_de_passe_temporaire: motDePasseTemporaire },
  });
}
