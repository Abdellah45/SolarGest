import { fr } from "../../i18n/fr";

const STATUS_MAP = {
  EN_ATTENTE_CONTRAT: {
    label: fr.statutCompte.EN_ATTENTE_CONTRAT,
    className: "sg-badge-amber",
    dot: "#d97706",
  },
  ACTIF: { label: fr.statutCompte.ACTIF, className: "sg-badge-success", dot: "#15803d" },
  DESACTIVE: { label: fr.statutCompte.DESACTIVE, className: "sg-badge-danger", dot: "#c4121f" },
  NON_TRAITEE: { label: fr.statutAlerte.NON_TRAITEE, className: "sg-badge-danger", dot: "#c4121f" },
  TRAITEE: { label: fr.statutAlerte.TRAITEE, className: "sg-badge-success", dot: "#15803d" },
  PANNE: { label: fr.typeAlerte.PANNE, className: "sg-badge-danger", dot: "#c4121f" },
  PRODUCTION_FAIBLE: {
    label: fr.typeAlerte.PRODUCTION_FAIBLE,
    className: "sg-badge-amber",
    dot: "#d97706",
  },
  ONDULEUR: { label: fr.typeEquipement.ONDULEUR, className: "sg-badge-info", dot: "#1d4ed8" },
};

export default function StatusBadge({ value }) {
  const config = STATUS_MAP[value] || {
    label: value || "—",
    className: "sg-badge-neutral",
    dot: "#697391",
  };

  return (
    <span
      className={`sg-badge ${config.className}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 999,
        fontSize: "0.78rem",
        fontWeight: 600,
        whiteSpace: "nowrap",
        background:
          config.className === "sg-badge-success"
            ? "var(--sg-success-bg)"
            : config.className === "sg-badge-danger"
              ? "var(--sg-danger-bg)"
              : config.className === "sg-badge-amber"
                ? "var(--sg-amber-bg)"
                : config.className === "sg-badge-info"
                  ? "var(--sg-info-bg)"
                  : "var(--sg-surface-muted)",
        color:
          config.className === "sg-badge-success"
            ? "var(--sg-success-text)"
            : config.className === "sg-badge-danger"
              ? "var(--sg-danger-text)"
              : config.className === "sg-badge-amber"
                ? "var(--sg-amber-text)"
                : config.className === "sg-badge-info"
                  ? "var(--sg-info-text)"
                  : "var(--sg-text-secondary)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          background: config.dot,
        }}
      />
      {config.label}
    </span>
  );
}
