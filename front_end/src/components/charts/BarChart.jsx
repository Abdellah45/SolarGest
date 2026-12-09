import { formatKwh } from "../../utils/formatters";
import EmptyState from "../ui/EmptyState";

export default function BarChart({
  items = [],
  color = "var(--sg-navy)",
  accentColor = "var(--sg-amber)",
  emptyLabel = "Aucune donnée sur la période sélectionnée.",
  normalizeByTotal = false,
}) {
  if (!items || items.length === 0) {
    return <EmptyState title={emptyLabel} />;
  }

  const maxValue = Math.max(...items.map((item) => Number(item.value) || 0), 1);
  const totalValue = items.reduce((total, item) => {
    if (item.value === null || item.value === undefined) return total;
    const value = Number(item.value);
    return Number.isFinite(value) ? total + value : total;
  }, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {items.map((item, idx) => {
        const hasValue =
          item.value !== null && item.value !== undefined && Number.isFinite(Number(item.value));
        const numeric = hasValue ? Number(item.value) : 0;
        const share = totalValue > 0 && hasValue ? (numeric / totalValue) * 100 : null;
        const pct = normalizeByTotal
          ? share ?? 0
          : Math.max((numeric / maxValue) * 100, numeric > 0 ? 3 : 0);
        const valueLabel = !hasValue ? "Aucune donnée" : formatKwh(numeric);
        const barColor = idx % 2 === 1 && accentColor ? accentColor : color;

        return (
          <div key={item.key ?? item.label} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: 12,
                fontSize: "0.9rem",
              }}
            >
              <span style={{ fontWeight: 600, color: "var(--sg-navy)" }}>{item.label}</span>
              <span style={{ fontWeight: 700, color: "var(--sg-text-secondary)" }}>
                {valueLabel}
              </span>
            </div>
            <div
              style={{
                width: "100%",
                height: 12,
                background: "var(--sg-bg)",
                borderRadius: 999,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: barColor,
                  borderRadius: 999,
                  transition: "width 0.3s ease",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
