import { MdCheckCircle, MdError, MdInfo, MdWarning } from "react-icons/md";
import { fr } from "../../i18n/fr";

const VARIANTS = {
  error: {
    bg: "var(--sg-danger-bg)",
    color: "var(--sg-danger-text)",
    border: "var(--sg-danger-border)",
    Icon: MdError,
  },
  success: {
    bg: "var(--sg-success-bg)",
    color: "var(--sg-success-text)",
    border: "var(--sg-success-border)",
    Icon: MdCheckCircle,
  },
  warning: {
    bg: "var(--sg-amber-bg)",
    color: "var(--sg-amber-text)",
    border: "#fcd34d",
    Icon: MdWarning,
  },
  info: {
    bg: "var(--sg-info-bg)",
    color: "var(--sg-info-text)",
    border: "#bfdbfe",
    Icon: MdInfo,
  },
};

export default function AlertBanner({ variant = "error", message, onRetry, children }) {
  if (!message && !children) return null;
  const style = VARIANTS[variant] || VARIANTS.error;
  const Icon = style.Icon;

  return (
    <div
      role={variant === "error" || variant === "warning" ? "alert" : "status"}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "12px 16px",
        borderRadius: 12,
        background: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`,
        fontSize: "0.92rem",
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 200 }}>
        <Icon size={20} style={{ flexShrink: 0 }} aria-hidden="true" />
        <div>{children || message}</div>
      </div>
      {onRetry && (
        <button type="button" className="sg-btn sg-btn-sm sg-btn-outline" onClick={onRetry}>
          {fr.common.reessayer}
        </button>
      )}
    </div>
  );
}
