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

export default function Campus95InvoiceModal({ invoice, onClose }: Props) {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const symbol = currencySymbols[invoice.currency] || `${invoice.currency} `;
  const fee = Number(invoice.course_fee || 0).toFixed(2);
  const discount = Number(invoice.discount || 0).toFixed(2);
  const total = Number(invoice.total_due || 0).toFixed(2);

  const invoiceDate = invoice.invoice_date?.slice(0, 10) || "-";
  const dueDate = invoice.due_date?.slice(0, 10) || "-";

  const statusColor =
    invoice.status === "Paid"
      ? "bg-green-600 text-white"
      : invoice.status === "Pending Verification"
      ? "bg-amber-500 text-white"
      : invoice.status === "Overdue" || invoice.status === "Rejected"
      ? "bg-red-600 text-white"
      : "bg-orange-500 text-white";

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!invoiceRef.current) return;
    setDownloading(true);
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const opt = {
        margin: 10,
        filename: `${invoice.invoice_number}.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
      };
      await html2pdf().set(opt).from(invoiceRef.current).save();
      await html2pdf().set(opt).from(invoiceRef.current).save();
    } catch (err) {
      console.error("PDF download failed:", err);
      window.print(); // Fallback to browser Save as PDF
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* TOP ACTION BAR (Hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden">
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
              <Download size={14} /> {downloading ? "Downloading..." : "Download PDF"}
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

        {/* SCROLLABLE INVOICE BODY */}
        <div className="overflow-y-auto bg-white">
          <div ref={invoiceRef} className="px-8 sm:px-10 py-8 bg-white">
            {/* HEADER WITH LOGO */}
            <div className="text-center pb-5 border-b-2 border-[#002855]">
              <img
                src="/campus95-logo.png"
                alt="Campus 95 Logo"
                className="h-14 w-auto mx-auto mb-3 object-contain"
              />
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[0.2em] text-[#002855]">
                INVOICE
              </h1>
              <p className="text-xs text-slate-500 mt-1 tracking-wide">
                Campus 95 Learning Management System
              </p>
            </div>

            {/* TWO-COLUMN INFO GRID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6">
              <div className="space-y-2 text-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[#002855] bg-slate-50 px-3 py-1.5 rounded-md border border-slate-100 mb-3">
                  Invoice Details
                </p>
                <div className="flex justify-between px-1">
                  <span className="font-semibold text-slate-600">Invoice #</span>
                  <span className="font-medium text-slate-900">
                    {invoice.invoice_number}
                  </span>
                </div>
                <div className="flex justify-between px-1">
                  <span className="font-semibold text-slate-600">Invoice Date</span>
                  <span className="text-slate-800">{invoiceDate}</span>
                </div>
                <div className="flex justify-between px-1">
                  <span className="font-semibold text-slate-600">Due Date</span>
                  <span className="text-slate-800">{dueDate}</span>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[#002855] bg-slate-50 px-3 py-1.5 rounded-md border border-slate-100 mb-3">
                  Student Information
                </p>
                <div className="flex justify-between px-1">
                  <span className="font-semibold text-slate-600">Student</span>
                  <span className="font-medium text-slate-900">
                    {invoice.student_name || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between px-1">
                  <span className="font-semibold text-slate-600">Student ID</span>
                  <span className="text-slate-800">
                    {invoice.student_code || `STU-${invoice.student_id}`}
                  </span>
                </div>
                <div className="flex justify-between px-1">
                  <span className="font-semibold text-slate-600">Country</span>
                  <span className="text-slate-800">
                    {invoice.country || "Not Provided"}
                  </span>
                </div>
              </div>
            </div>

            {/* AMOUNT TABLE */}
            <div className="border border-slate-200 rounded-xl overflow-hidden mt-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[#002855] border-b border-slate-200">
                    <th className="text-left px-5 py-3 font-bold">Description</th>
                    <th className="text-right px-5 py-3 font-bold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-5 py-3.5 text-slate-800">
                      {invoice.course_title}
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-800 font-medium">
                      {symbol}
                      {fee}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 text-slate-600">Discount</td>
                    <td className="px-5 py-3.5 text-right text-slate-600">
                      {symbol}
                      {discount}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/80">
                    <td className="px-5 py-4 font-bold text-[#002855]">
                      Total Due
                    </td>
                    <td className="px-5 py-4 text-right font-extrabold text-[#002855] text-base">
                      {symbol}
                      {total} {invoice.currency}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* PAYMENT STATUS BAR */}
            <div className="mt-6 border border-slate-200 rounded-xl py-4 px-5 flex items-center justify-center gap-4 bg-slate-50/40">
              <span className="text-sm font-bold text-[#002855]">
                Payment Status:
              </span>
              <span
                className={`px-5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider shadow-sm ${statusColor}`}
              >
                {invoice.status}
              </span>
            </div>

            {/* RECEIPT NUMBER IF PAID */}
            {invoice.receipt_number && (
              <p className="text-center text-xs text-green-700 font-semibold mt-4">
                Receipt #: {invoice.receipt_number}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}