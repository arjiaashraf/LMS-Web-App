import { useRef } from "react";
import { X, Printer, Download } from "lucide-react";
import { invoiceMonths } from "./invoiceMonths";

export type InvoiceItem = {
  id?: number;
  course_title: string;
  amount: number | string;
};

export type InvoiceRecord = {
  id: number;
  invoice_number: string;
  student_id?: number;
  student_name?: string;
  student_code?: string;
  student_email?: string;
  country?: string;
  course_title: string;
  billing_type?: string;
  currency: string;
  course_fee?: number | string;
  previous_balance?: number | string;
  discount?: number | string;
  total_due: number | string;
  due_date?: string;
  due_time?: string;
  invoice_date?: string;
  status: string;
  rejection_reason?: string;
  items?: InvoiceItem[];
  months_count?: number | string | null;
  period_start?: string | null;
};

type Props = {
  invoice: InvoiceRecord;
  onClose: () => void;
  logoSrc?: string; // e.g. "/campus95-logo.png"
};

const formatDate = (value?: string) => {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10);
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatMoney = (amount: number, currency: string) => {
  const symbol = currency === "USD" || currency === "GBP" ? (currency === "GBP" ? "£" : "$") : `${currency} `;
  return `${symbol}${amount.toFixed(2)}`;
};

export default function Campus95InvoiceModal({
  invoice,
  onClose,
  logoSrc = "/campus95-logo.png",
}: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);

  const prevBalNum = Number(invoice.previous_balance || 0);
  const discountNum = Number(invoice.discount || 0);

  const items: InvoiceItem[] =
    Array.isArray(invoice.items) && invoice.items.length > 0
      ? invoice.items
      : [
          {
            course_title: invoice.course_title || "Course Fee",
            amount: Number(invoice.course_fee ?? invoice.total_due ?? 0),
          },
        ];

  const itemsTotal = items.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalNum =
    invoice.total_due !== undefined && invoice.total_due !== null
      ? Number(invoice.total_due)
      : Math.max(0, itemsTotal + prevBalNum - discountNum);

  // 3 months ki invoice: har month alag row, aik month ki fee ke sath
  const months = invoiceMonths(invoice);
  const monthlyFee = Number(invoice.course_fee || 0) / 3;
  const rows: InvoiceItem[] = months.length
    ? months.map((month) => ({ course_title: `${month}: ${items.map((i) => i.course_title).join(", ")}`, amount: monthlyFee }))
    : items;
  const hideDueDate = months.length > 0 && invoice.status === "Paid";

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    // Agar html2pdf.js installed ho to direct PDF download, warna print dialog
    const el = sheetRef.current;
    if (!el) return window.print();
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      await html2pdf()
        .set({
          margin: 8,
          filename: `${invoice.invoice_number}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(el)
        .save();
    } catch {
      window.print();
    }
  };

  const statusUpper = String(invoice.status || "UNPAID").toUpperCase();
  const badgeClass =
    invoice.status === "Paid"
      ? "bg-emerald-600 text-white"
      : invoice.status === "Rejected" || invoice.status === "Overdue"
      ? "bg-red-600 text-white"
      : "bg-[#f97316] text-white";

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 print:static print:bg-transparent print:p-0">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-slate-200 print:max-h-none print:shadow-none print:border-0">
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-slate-200 print:hidden">
          <p className="text-sm font-semibold text-slate-700">
            Invoice Preview — {invoice.invoice_number}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <Download size={14} /> Download PDF
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#475569] hover:bg-slate-700 text-white text-xs font-semibold"
            >
              <Printer size={14} /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
        <div ref={sheetRef} className="p-7 sm:p-9 bg-white text-slate-800 space-y-6">
          {/* Brand + Title */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b-2 border-[#f97316]">
            <div className="flex items-center gap-3">
              <img
                src={logoSrc}
                alt="Campus 95"
                className="h-16 w-auto object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-wide text-[#002855]">
              FEE INVOICE
            </h1>
          </div>

          {/* Invoice Meta */}
          <div className="grid grid-cols-[150px_1fr] gap-y-1.5 text-sm">
            <span className="font-semibold text-[#002855]">Invoice Number:</span>
            <span className="font-medium text-slate-800">{invoice.invoice_number}</span>

            <span className="font-semibold text-[#002855]">Invoice Date:</span>
            <span className="text-slate-700">{formatDate(invoice.invoice_date)}</span>

            {!hideDueDate && (
              <>
                <span className="font-semibold text-[#002855]">Due Date:</span>
                <span className="text-slate-700">
                  {formatDate(invoice.due_date)}
                  {invoice.due_time ? ` ${invoice.due_time}` : ""}
                </span>
              </>
            )}

            {months.length > 0 && (
              <>
                <span className="font-semibold text-[#002855]">Fee Period:</span>
                <span className="font-semibold text-slate-800">
                  3 Months: {months[0]} to {months[months.length - 1]}
                </span>
              </>
            )}
          </div>

          {/* Student Information Box */}
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="bg-[#002855] text-white text-xs font-bold px-4 py-2">
              Student Information
            </div>
            <div className="grid grid-cols-[130px_1fr] gap-y-2 px-4 py-3.5 text-sm bg-white">
              <span className="font-semibold text-[#002855]">Student:</span>
              <span>{invoice.student_name || "-"}</span>

              <span className="font-semibold text-[#002855]">Student ID:</span>
              <span>{invoice.student_code || "-"}</span>

              <span className="font-semibold text-[#002855]">Country:</span>
              <span>{invoice.country || "-"}</span>
            </div>
          </div>

          {/* Description & Amount Table */}
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#002855] text-white">
                  <th className="py-2.5 px-4 text-left font-bold">Description</th>
                  <th className="py-2.5 px-4 text-right font-bold w-40">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((item, idx) => (
                  <tr key={item.id ?? idx}>
                    <td className="py-3 px-4 border-r border-slate-200">{item.course_title}</td>
                    <td className="py-3 px-4 text-right font-medium">
                      {formatMoney(Number(item.amount || 0), invoice.currency)}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-3 px-4 border-r border-slate-200 text-slate-700">
                    Previous Balance
                  </td>
                  <td className="py-3 px-4 text-right">
                    {formatMoney(prevBalNum, invoice.currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 border-r border-slate-200 text-slate-700">
                    Discount
                  </td>
                  <td className="py-3 px-4 text-right">
                    {formatMoney(discountNum, invoice.currency)}
                  </td>
                </tr>
                <tr className="bg-[#002855] text-white font-bold">
                  <td className="py-3 px-4">Total Due</td>
                  <td className="py-3 px-4 text-right">
                    {formatMoney(totalNum, invoice.currency)} {invoice.currency}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Payment Status Box */}
          <div className="border border-slate-200 rounded-md py-3.5 px-4 flex items-center justify-center gap-4">
            <span className="text-sm font-bold text-[#002855]">Payment Status:</span>
            <span className={`px-4 py-1 rounded text-xs font-extrabold tracking-wide ${badgeClass}`}>
              {statusUpper}
            </span>
          </div>

          {/* Payment Methods + Footer */}
          <div className="text-center space-y-3 pt-1">
            <p className="text-xs text-[#002855]">
              <span className="font-bold">Payment Methods:</span> Remitly / TapTap Send / Bank Transfer
            </p>
            <div className="border-t border-[#f97316] pt-3 text-xs text-slate-600 space-y-1">
              <p>Thank you for choosing Campus 95.</p>
              <p>Please submit your payment proof through your student portal.</p>
            </div>
          </div>

          {invoice.rejection_reason && (
            <div className="rounded-md bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              <strong>Rejection Reason:</strong> {invoice.rejection_reason}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}