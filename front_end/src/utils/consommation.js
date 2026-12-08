const monthFormatter = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
});

export function monthToStartDate(month) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? `${month}-01` : undefined;
}

export function monthToEndDate(month) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) return undefined;

  const lastDay = new Date(Number(match[1]), Number(match[2]), 0).getDate();
  return `${month}-${String(lastDay).padStart(2, "0")}`;
}

export function getConsumptionMonthRange(consommations) {
  const mois = consommations
    .map((consommation) => consommation.periode?.slice(0, 7))
    .filter((month) => monthToStartDate(month));

  if (mois.length === 0) return null;

  mois.sort();
  return { du: mois[0], au: mois[mois.length - 1] };
}

export function formatMonth(value) {
  if (!value) return "—";
  const month = value.slice(0, 7);
  if (!monthToStartDate(month)) return value;

  const [year, monthNumber] = month.split("-").map(Number);
  return monthFormatter.format(new Date(year, monthNumber - 1, 1));
}

export function getContractMonthCoverage(contrat, period) {
  if (!contrat || !period) return null;

  const month = period.slice(0, 7);
  const debutMois = monthToStartDate(month);
  const finMois = monthToEndDate(month);
  if (!debutMois || !finMois) return null;

  const debut = contrat.date_debut > debutMois ? contrat.date_debut : debutMois;
  const fin = contrat.date_fin && contrat.date_fin < finMois ? contrat.date_fin : finMois;

  if (debut > fin) return null;

  return {
    debut,
    fin,
    partielle: debut !== debutMois || fin !== finMois,
  };
}
