import { fr } from "../../i18n/fr";
import Modal from "./Modal";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = fr.common.confirmer,
  confirmVariant = "primary",
  loading = false,
  onConfirm,
  onCancel,
}) {
  const btnClass =
    confirmVariant === "danger"
      ? "sg-btn sg-btn-danger"
      : confirmVariant === "amber"
        ? "sg-btn sg-btn-amber"
        : "sg-btn sg-btn-primary";

  return (
    <Modal open={open} title={title} onClose={loading ? undefined : onCancel} maxWidth={440}>
      <p style={{ color: "var(--sg-text-secondary)", fontSize: "0.95rem", marginBottom: 20 }}>
        {message}
      </p>
      <div className="sg-form-actions">
        <button
          type="button"
          className="sg-btn sg-btn-outline"
          onClick={onCancel}
          disabled={loading}
        >
          {fr.common.annuler}
        </button>
        <button type="button" className={btnClass} onClick={onConfirm} disabled={loading}>
          {loading ? fr.common.chargement : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
