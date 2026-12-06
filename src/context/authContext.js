import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

export function getHomePathForRole(role) {
  if (role === "ADMINISTRATEUR") return "/admin/tableau-de-bord";
  if (role === "CLIENT") return "/client/contrats";
  return "/connexion";
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth doit être utilisé dans AuthProvider");
  }
  return ctx;
}
