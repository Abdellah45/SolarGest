import { createContext, useContext } from "react";

export const AlertsBadgeContext = createContext({
  unresolvedCount: 0,
  refreshAlertsCount: () => {},
});

export function useAlertsBadge() {
  return useContext(AlertsBadgeContext);
}
