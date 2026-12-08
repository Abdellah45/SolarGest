import { useEffect } from "react";
import { MdClose } from "react-icons/md";
import { fr } from "../../i18n/fr";
import "./Modal.css";

export default function Modal({ open, title, onClose, children, maxWidth = 540 }) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sg-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="sg-modal" style={{ maxWidth }}>
        <div className="sg-modal-header">
          <h3 className="sg-modal-title">{title}</h3>
          <button
            type="button"
            className="sg-modal-close"
            onClick={onClose}
            aria-label={fr.common.fermer}
          >
            <MdClose size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
