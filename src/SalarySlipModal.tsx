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
  if (!slip) return null;

  const cur = slip.currency || "PKR";
  const fmt = (v: number | string | undefined) =>
    `${cur} ${Number(v || 0).toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;

  const monthLabel =
    slip.month_label ||
    new Date(`${slip.salary_month}-01`).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-xl rounded-lg bg-white p-6 text-slate-900 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3 print:hidden">
          <h3 className="font-semibold">Salary Slip Preview — {slip.slip_number}</h3>
          <div className="flex gap-2">
            {onDownloadPdf && (
              <button
                type="button"
                onClick={() => onDownloadPdf(slip)}
                className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white"
              >
                Download PDF
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded bg-slate-700 px-3 py-1.5 text-sm font-medium text-white"
            >
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded border px-3 py-1.5 text-sm"
            >
              Close
            </button>
          </div>
        </div>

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
              <th className="border border-slate-300 px-3 py-2 text-right">Amount ({cur})</th>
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
  );
}