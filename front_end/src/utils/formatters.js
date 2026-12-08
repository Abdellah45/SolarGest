const numberFormatter = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  return numberFormatter.format(Number(value));
}

export function formatKwh(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  return `${numberFormatter.format(Number(value))} kWh`;
}

export function formatKw(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  return `${numberFormatter.format(Number(value))} kW`;
}

export function formatDate(value) {
  if (!value) return "—";
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(parsed.getTime())) return value;
  return dateFormatter.format(parsed);
}

export function isLastDayOfMonth(value) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])-\d{2}$/.exec(value);
  if (!match) return false;

  const lastDay = new Date(Number(match[1]), Number(match[2]), 0).getDate();
  return value.endsWith(`-${String(lastDay).padStart(2, "0")}`);
}

export function formatDateTime(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return dateTimeFormatter.format(parsed);
}

export function getDefaultMonthRange() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const lastDay = String(new Date(year, now.getMonth() + 1, 0).getDate()).padStart(2, "0");
  return {
    du: `${year}-${month}-01`,
    au: `${year}-${month}-${lastDay}`,
  };
}
