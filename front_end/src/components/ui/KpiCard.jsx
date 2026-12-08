export default function KpiCard({ icon: Icon, label, value, hint, accent = "navy", onClick }) {
  const accentColors = {
    navy: { bg: "#e8eef9", color: "#152c52", cardBg: "#ffffff" },
    amber: { bg: "#fef3c7", color: "#d97706", cardBg: "#fffdf7" },
    green: { bg: "#e7f7ee", color: "#15803d", cardBg: "#ffffff" },
    red: { bg: "#fde8ea", color: "#c4121f", cardBg: "#fff9fa" },
  };
  const palette = accentColors[accent] || accentColors.navy;

  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className="sg-card"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "18px 20px",
        background: palette.cardBg,
        textAlign: "left",
        cursor: onClick ? "pointer" : "default",
        width: "100%",
      }}
    >
      {Icon && (
        <div
          aria-hidden="true"
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: palette.bg,
            color: palette.color,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Icon size={24} />
        </div>
      )}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: "0.84rem", color: "var(--sg-text-secondary)", fontWeight: 600 }}>
          {label}
        </div>
        <div
          style={{
            fontSize: "1.45rem",
            fontWeight: 800,
            color: "var(--sg-navy)",
            lineHeight: 1.25,
            marginTop: 2,
          }}
        >
          {value}
        </div>
        {hint && (
          <div style={{ fontSize: "0.78rem", color: "var(--sg-text-muted)", marginTop: 3 }}>
            {hint}
          </div>
        )}
      </div>
    </Tag>
  );
}
