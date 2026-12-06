import { apiRequest } from "./client";

export function login(credentials) {
  return apiRequest("/auth/connexion", {
    method: "POST",
    body: credentials,
    skipAuthRedirect: true,
  });
}

export function logout() {
  return apiRequest("/auth/deconnexion", {
    method: "POST",
    skipAuthRedirect: true,
  });
}

export function getMe(options = {}) {
  return apiRequest("/moi", options);
}

export function changePassword(payload) {
  return apiRequest("/moi/mot-de-passe", {
    method: "PUT",
    body: payload,
  });
}
