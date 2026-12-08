import { useCallback, useEffect, useState } from "react";
import { listAlertes } from "../api/alertes";
import { AlertsBadgeContext } from "./alertsBadgeContext";
import { useAuth } from "./authContext";

export function AlertsBadgeProvider({ children }) {
  const { user } = useAuth();
  const [unresolvedCount, setUnresolvedCount] = useState(0);

  const isAdmin = user?.role === "ADMINISTRATEUR";

  const refreshAlertsCount = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const items = await listAlertes("NON_TRAITEE");
      setUnresolvedCount(items.length);
    } catch {
      // Non-blocking badge refresh
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    listAlertes("NON_TRAITEE")
      .then((items) => {
        if (active) setUnresolvedCount(items.length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin]);

  return (
    <AlertsBadgeContext.Provider
      value={{
        unresolvedCount: isAdmin ? unresolvedCount : 0,
        refreshAlertsCount,
      }}
    >
      {children}
    </AlertsBadgeContext.Provider>
  );
}
