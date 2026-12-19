import { useRef, useState } from "react";
import { X, Printer, Download } from "lucide-react";

export type InvoiceRecord = {
  id: number;
  invoice_number: string;
  student_id: number;
  student_name?: string;
  student_code?: string;
  student_email?: string;
  country?: string;
  course_title: string;
  billing_type: string;
  currency: string;
  course_fee: number | string;
  previous_balance?: number | string;
  discount: number | string;
  total_due: number | string;
  invoice_date?: string;
  due_date?: string;
  due_time?: string;
  status: string;
  receipt_number?: string | null;
  rejection_reason?: string | null;
};

type Props = {
  invoice: InvoiceRecord;
  onClose: () => void;
};

const currencySymbols: Record<string, string> = {
  USD: "$",
  GBP: "£",
  CAD: "CA$",
  AUD: "A$",
  EUR: "€",
  PKR: "Rs. ",
};

function formatDate(dateStr?: string) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr.slice(0, 10);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Campus95InvoiceModal({ invoice, onClose }: Props) {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const symbol = currencySymbols[invoice.currency] || `${invoice.currency} `;
  const feeNum = Number(invoice.course_fee || 0);
  const prevBalanceNum = Number(invoice.previous_balance || 0);
  const discountNum = Number(invoice.discount || 0);
  const totalNum =
    invoice.total_due !== undefined && invoice.total_due !== null
      ? Number(invoice.total_due)
      : Math.max(0, feeNum + prevBalanceNum - discountNum);

  const fee = feeNum.toFixed(2);
  const prevBalance = prevBalanceNum.toFixed(2);
  const discount = discountNum.toFixed(2);
  const total = totalNum.toFixed(2);

  const statusColor =
    invoice.status === "Paid"
      ? "bg-green-600 text-white"
      : invoice.status === "Pending Verification"
      ? "bg-amber-500 text-white"
      : invoice.status === "Overdue" || invoice.status === "Rejected"
      ? "bg-red-600 text-white"
      : "bg-[#f97316] text-white";

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!invoiceRef.current) return;
    setDownloading(true);
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const opt = {
        margin: 8,
        filename: `${invoice.invoice_number}.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: {
          unit: "mm" as const,
          format: "a4" as const,
          orientation: "portrait" as const,
        },
      };
      await html2pdf().set(opt).from(invoiceRef.current).save();
    } catch (err) {
      console.error("PDF download failed:", err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-[680px] max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* TOP ACTION BAR (Hidden when printing/downloading) */}
        <div className="flex items-center justify-between px-5 py-3 bg-slate-50 border-b border-slate-200 print:hidden">
          <span className="text-sm font-semibold text-slate-700">
            Invoice Preview — {invoice.invoice_number}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 transition"
            >
              <Download size={14} />{" "}
              {downloading ? "Downloading..." : "Download PDF"}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#002855] text-white text-xs font-semibold hover:bg-[#001d3d] transition"
            >
              <Printer size={14} /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition"
              aria-label="Close invoice"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* SCROLLABLE INVOICE SHEET */}
        <div className="overflow-y-auto bg-white">
          <div ref={invoiceRef} className="px-8 sm:px-10 py-8 bg-white text-slate-900">
            {/* TOP BRAND HEADER (Logo Left + Title Right) */}
            <div className="flex items-center justify-between gap-4 pb-5">
              <img
                src="/campus95-logo.png"
                alt="Campus 95 Logo"
                className="h-20 sm:h-24 w-auto object-contain"
              />
              <div className="text-right">
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#002855] leading-none">
                  CAMPUS 95
                </h2>
                <p className="text-sm sm:text-base text-[#002855] font-medium mt-1.5">
                  Online Education &amp; Learning
                </p>
              </div>
            </div>

            {/* INVOICE TITLE */}
            <h1 className="text-center text-3xl sm:text-4xl font-extrabold tracking-wide text-[#002855] my-4">
              INVOICE
            </h1>

            {/* INVOICE META */}
            <div className="mt-6 space-y-1.5 text-[15px]">
              <div className="flex">
                <span className="w-44 font-bold text-slate-900">
                  Invoice Number:
                </span>
                <span className="text-slate-900">{invoice.invoice_number}</span>
              </div>
              <div className="flex">
                <span className="w-44 font-bold text-slate-900">
                  Invoice Date:
                </span>
                <span className="text-slate-900">
                  {formatDate(invoice.invoice_date)}
                </span>
              </div>
              <div className="flex">
                <span className="w-44 font-bold text-slate-900">Due Date:</span>
                <span className="text-slate-900">
                  {formatDate(invoice.due_date)}
                </span>
              </div>
            </div>

            {/* STUDENT INFORMATION */}
            <div className="mt-6">
              <div className="bg-[#e8edf5] px-4 py-2 font-bold text-[#002855] text-[15px]">
                Student Information
              </div>
              <div className="px-4 py-3 space-y-1.5 text-[15px]">
                <div className="flex">
                  <span className="w-40 text-slate-900">Student:</span>
                  <span className="text-slate-900">
                    {invoice.student_name || "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-40 text-slate-900">Student ID:</span>
                  <span className="text-slate-900">
                    {invoice.student_code || `STU-${invoice.student_id}`}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-40 text-slate-900">Country:</span>
                  <span className="text-slate-900">
                    {invoice.country || "Not Provided"}
                  </span>
                </div>
              </div>
            </div>

            {/* DESCRIPTION & AMOUNT TABLE */}
            <div className="mt-5">
              <table className="w-full border-collapse border border-slate-500 text-[15px]">
                <thead>
                  <tr className="bg-[#e8edf5]">
                    <th className="border border-slate-500 text-left px-4 py-2.5 font-bold text-slate-900">
                      Description
                    </th>
                    <th className="border border-slate-500 text-right px-4 py-2.5 font-bold text-slate-900 w-44">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-500 px-4 py-2.5 text-slate-900">
                      {invoice.course_title}
                    </td>
                    <td className="border border-slate-500 px-4 py-2.5 text-right text-slate-900">
                      {symbol}
                      {fee}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-500 px-4 py-2.5 text-slate-900">
                      Previous Balance
                    </td>
                    <td className="border border-slate-500 px-4 py-2.5 text-right text-slate-900">
                      {symbol}
                      {prevBalance}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-500 px-4 py-2.5 text-slate-900">
                      Discount
                    </td>
                    <td className="border border-slate-500 px-4 py-2.5 text-right text-slate-900">
                      {symbol}
                      {discount}
                    </td>
                  </tr>
                  <tr className="bg-[#e8edf5]">
                    <td className="border border-slate-500 px-4 py-2.5 font-bold text-slate-900">
                      Total Due
                    </td>
                    <td className="border border-slate-500 px-4 py-2.5 text-right font-bold text-slate-900">
                      {symbol}
                      {total} {invoice.currency}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* PAYMENT STATUS BOX */}
            <div className="mt-6 border border-slate-500 py-3 px-4 flex items-center justify-center gap-4">
              <span className="text-base font-bold text-[#002855]">
                Payment Status:
              </span>
              <span
                className={`px-7 py-1.5 rounded text-sm font-bold uppercase tracking-wider ${statusColor}`}
              >
                {invoice.status}
              </span>
            </div>

            {/* RECEIPT NUMBER IF PAID */}
            {invoice.receipt_number && (
              <p className="text-center text-xs text-green-700 font-semibold mt-3">
                Receipt #: {invoice.receipt_number}
              </p>
            )}

            {/* PAYMENT METHODS */}
            <p className="text-center text-[15px] text-slate-900 mt-5">
              <span className="font-bold">Payment Methods:</span> Remitly /
              TapTap Send / Bank Transfer
            </p>

            {/* FOOTER */}
            <div className="mt-5 pt-4 border-t-2 border-[#002855] text-center text-[15px] text-slate-900 space-y-1">
              <p>Thank you for choosing Campus 95.</p>
              <p>Please submit your payment proof through your student portal.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}