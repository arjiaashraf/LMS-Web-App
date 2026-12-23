import { useEffect } from "react";

export interface SalarySlipData {
  id?: number;
  slip_number: string;
  teacher_id: number;
  teacher_name?: string;
  salary_month: string;
  month_label?: string;
  assigned_students: number;
  rate_per_student: number | string;
  gross_salary: number | string;
  bonus: number | string;
  advance_deduction: number | string;
  fine: number | string;
  net_salary: number | string;
  currency?: string;
  status: string;
  payment_method?: string | null;
  transaction_ref?: string | null;
  paid_at?: string | null;
}

interface SalarySlipModalProps {
  slip: SalarySlipData | null;
  onClose: () => void;
  onDownloadPdf?: (slip: SalarySlipData) => void;
}

export default function SalarySlipModal({
  slip,
  onClose,
  onDownloadPdf,
}: SalarySlipModalProps) {
  useEffect(() => {
    if (!slip) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [slip, onClose]);

  if (!slip) return null;

  const cur = slip.currency || "PKR";
  const fmt = (v: number | string | undefined) =>
    `${cur} ${Number(v || 0).toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;

  const monthLabel =
    slip.month_label ||
    (slip.salary_month
      ? new Date(`${slip.salary_month}-01`).toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        })
      : "—");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 print:static print:bg-white print:p-0"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Salary Slip Preview ${slip.slip_number}`}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg bg-white text-slate-900 shadow-2xl print:max-h-none print:overflow-visible print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header: Download PDF, Print & Close always visible */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-5 py-3.5 print:hidden">
          <h3 className="truncate font-semibold">
            Salary Slip Preview — {slip.slip_number}
          </h3>
          <div className="flex shrink-0 gap-2">
            {onDownloadPdf && (
              <button
                type="button"
                onClick={() => onDownloadPdf(slip)}
                className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Download PDF
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded bg-slate-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>

        {/* Scrollable Slip Body */}
        <div className="flex-1 overflow-y-auto p-6 print:overflow-visible">
          <div className="border-b-2 border-orange-500 pb-3">
            <div className="text-2xl font-extrabold text-[#0b2545]">
              CAMPUS <span className="text-orange-500">95</span>
            </div>
            <div className="text-xs text-slate-600">Online Education &amp; Learning</div>
          </div>

          <div className="my-4 rounded bg-[#0b2545] py-2 text-center text-sm font-bold tracking-wider text-white">
            TEACHER SALARY SLIP
          </div>

          <div className="mb-4 grid grid-cols-2 gap-y-1.5 text-sm">
            <span className="font-semibold text-[#0b2545]">Salary Slip No:</span>
            <span>{slip.slip_number}</span>
            <span className="font-semibold text-[#0b2545]">Salary Month:</span>
            <span>{monthLabel}</span>
            <span className="font-semibold text-[#0b2545]">Teacher Name:</span>
            <span>{slip.teacher_name || "Teacher"}</span>
            <span className="font-semibold text-[#0b2545]">Teacher ID:</span>
            <span>TCH-{String(slip.teacher_id).padStart(5, "0")}</span>
            <span className="font-semibold text-[#0b2545]">Status:</span>
            <span className="font-semibold">{slip.status}</span>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-[#0b2545] text-white">
                <th className="border border-slate-300 px-3 py-2 text-left">Description</th>
                <th className="border border-slate-300 px-3 py-2 text-right">
                  Amount ({cur})
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Assigned Students</td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {slip.assigned_students}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Rate per Student</td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {fmt(slip.rate_per_student)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Gross Salary</td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {fmt(slip.gross_salary)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Bonus</td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {fmt(slip.bonus)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Advance Deduction</td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {fmt(slip.advance_deduction)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Fine</td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {fmt(slip.fine)}
                </td>
              </tr>
              <tr className="bg-[#0b2545] font-bold text-white">
                <td className="border border-slate-300 px-3 py-2">Net Salary</td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {fmt(slip.net_salary)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-5 border-t-2 border-orange-500 pt-3 text-center text-xs italic text-[#0b2545]">
            Thank you for being a part of Campus 95.
          </div>
        </div>
      </div>
    </div>
  );
}