import { apiRequest } from "./client";

export function getDashboard({ du, au } = {}) {
  return apiRequest("/tableau-de-bord", {
    params: { du, au },
  });
}
