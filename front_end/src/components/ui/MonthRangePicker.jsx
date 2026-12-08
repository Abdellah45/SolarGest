import { MdCalendarToday } from "react-icons/md";
import { fr } from "../../i18n/fr";

export default function MonthRangePicker({
  du,
  au,
  onChangeDu,
  onChangeAu,
  onApply,
  loading,
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onApply?.();
      }}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
      }}
    >
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: "0.88rem",
          fontWeight: 600,
        }}
      >
        <MdCalendarToday
          size={16}
          style={{ color: "var(--sg-text-secondary)" }}
          aria-hidden="true"
        />
        <span>Mois de début</span>
        <input
          type="month"
          className="sg-input"
          style={{ width: "auto", minHeight: 38 }}
          value={du}
          onChange={(event) => onChangeDu(event.target.value)}
          required
        />
      </label>

      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: "0.88rem",
          fontWeight: 600,
        }}
      >
        <span>Mois de fin</span>
        <input
          type="month"
          className="sg-input"
          style={{ width: "auto", minHeight: 38 }}
          value={au}
          min={du || undefined}
          onChange={(event) => onChangeAu(event.target.value)}
          required
        />
      </label>

      {onApply && (
        <button
          type="submit"
          className="sg-btn sg-btn-primary sg-btn-sm"
          disabled={loading}
          style={{ minHeight: 38 }}
        >
          {fr.common.appliquer}
        </button>
      )}
    </form>
  );
}
