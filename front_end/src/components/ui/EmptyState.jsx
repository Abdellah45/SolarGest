import { MdInbox } from "react-icons/md";
import { fr } from "../../i18n/fr";

export default function EmptyState({
  title = fr.common.aucuneDonnee,
  description,
  action,
  icon: Icon = MdInbox,
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "40px 20px",
        color: "var(--sg-text-muted)",
        gap: 10,
      }}
    >
      <Icon size={38} style={{ color: "var(--sg-border)" }} aria-hidden="true" />
      <p style={{ fontWeight: 600, color: "var(--sg-navy)", fontSize: "1rem" }}>{title}</p>
      {description && <p style={{ fontSize: "0.88rem", maxWidth: 420 }}>{description}</p>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
