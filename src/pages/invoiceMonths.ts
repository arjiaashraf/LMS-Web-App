// 3 months ki advance invoice: months ke naam. Aik month wali invoice par khali list.
export function invoiceMonths(invoice: { months_count?: number | string | null; period_start?: string | null }) {
  const count = Number(invoice.months_count || 1);
  const start = String(invoice.period_start || "");
  if (count < 2 || !/^\d{4}-\d{2}$/.test(start)) return [];
  const [year, month] = start.split("-").map(Number);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(year, month - 1 + i, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }));
}
