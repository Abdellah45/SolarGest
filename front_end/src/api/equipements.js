import { apiRequest } from "./client";

export async function listEquipements() {
  const res = await apiRequest("/equipements");
  return res.data;
}

export function createEquipement(payload) {
  return apiRequest("/equipements", {
    method: "POST",
    body: payload,
  });
}

export function updateEquipement(equipementId, payload) {
  return apiRequest(`/equipements/${equipementId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function listEquipementReleves(equipementId, { du, au }) {
  const res = await apiRequest(`/equipements/${equipementId}/releves`, {
    params: { du, au },
  });
  return res.data;
}
