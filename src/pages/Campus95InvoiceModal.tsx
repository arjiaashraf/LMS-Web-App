import { Printer, X } from "lucide-react";

export type InvoiceRecord = {
  id: number;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  student_name: string;
  student_code: string;
  country?: string;
  course_title: string;
  course_fee: number;
  discount: number;
  total_due: number;
  currency: string;
  status: string;
  payment_method?: string;
  receipt_number?: string;
};

const symbolMap: Record<string, string> = {
  USD: "$",
  GBP: "£",
  CAD: "CA$",
  AUD: "A$",
  EUR: "€",
  PKR: "Rs. ",
};

function Campus95InvoiceModal({
  invoice,
  onClose,
}: {
  invoice: InvoiceRecord;
  onClose: () => void;
}) {
  const sym = symbolMap[invoice.currency] || "";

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

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0">
      <div className="bg-white rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden print:shadow-none print:max-w-full">
        {/* Top Action Bar (Hidden in Print) */}
        <div className="flex justify-between items-center px-6 py-3 bg-slate-100 border-b print:hidden">
          <span className="text-sm font-semibold text-slate-700">
            Invoice Preview — {invoice.invoice_number}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0b2545] text-white text-xs font-semibold rounded-lg hover:opacity-90"
            >
              <Printer size={15} /> Print / Download PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Invoice Area */}
        <div className="p-8 bg-white text-slate-900">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-[#0b2545] pb-5 mb-6">
            <img
              src="/campus95-logo.png"
              alt="Campus 95"
              className="h-16 object-contain"
            />
            <div className="text-right">
              <h1 className="text-2xl font-extrabold text-[#0b2545] tracking-wide">
                CAMPUS 95
              </h1>
              <p className="text-sm text-[#0b2545]/80">
                Online Education &amp; Learning
              </p>
            </div>
          </div>

          <h2 className="text-center text-3xl font-extrabold text-[#0b2545] tracking-widest mb-6">
            INVOICE
          </h2>

          {/* Meta */}
          <div className="space-y-1.5 text-sm mb-6">
            <p>
              <strong className="inline-block w-36">Invoice Number:</strong>
              {invoice.invoice_number}
            </p>
            <p>
              <strong className="inline-block w-36">Invoice Date:</strong>
              {invoice.invoice_date?.slice(0, 10)}
            </p>
            <p>
              <strong className="inline-block w-36">Due Date:</strong>
              {invoice.due_date?.slice(0, 10)}
            </p>
            {invoice.receipt_number && (
              <p>
                <strong className="inline-block w-36">Receipt Number:</strong>
                <span className="font-semibold text-green-700">
                  {invoice.receipt_number}
                </span>
              </p>
            )}
          </div>

          {/* Student Info */}
          <div className="bg-slate-100 px-4 py-2 font-bold text-[#0b2545] text-sm mb-3">
            Student Information
          </div>
          <div className="space-y-1.5 text-sm px-1 mb-6">
            <p>
              <strong className="inline-block w-36">Student:</strong>
              {invoice.student_name}
            </p>
            <p>
              <strong className="inline-block w-36">Student ID:</strong>
              {invoice.student_code}
            </p>
            <p>
              <strong className="inline-block w-36">Country:</strong>
              {invoice.country || "Not Provided"}
            </p>
          </div>

          {/* Fee Table */}
          <table className="w-full border border-slate-300 text-sm mb-6">
            <thead>
              <tr className="bg-slate-100 text-[#0b2545]">
                <th className="text-left p-3 border border-slate-300">
                  Description
                </th>
                <th className="text-right p-3 border border-slate-300 w-44">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="p-3 border border-slate-300">
                  {invoice.course_title}
                </td>
                <td className="p-3 border border-slate-300 text-right">
                  {sym}
                  {Number(invoice.course_fee).toFixed(2)}
                </td>
              </tr>
              <tr>
                <td className="p-3 border border-slate-300">Discount</td>
                <td className="p-3 border border-slate-300 text-right">
                  {sym}
                  {Number(invoice.discount).toFixed(2)}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold text-[#0b2545]">
                <td className="p-3 border border-slate-300">Total Due</td>
                <td className="p-3 border border-slate-300 text-right">
                  {sym}
                  {Number(invoice.total_due).toFixed(2)} {invoice.currency}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Status Box */}
          <div className="border border-slate-400 p-3 flex items-center justify-center gap-4 mb-5">
            <span className="font-bold text-[#0b2545]">Payment Status:</span>
            <span
              className={`px-6 py-1.5 rounded font-bold text-sm uppercase ${statusColor}`}
            >
              {invoice.status}
            </span>
          </div>

          <p className="text-center text-sm mb-6">
            <strong className="text-[#0b2545]">Payment Methods:</strong> Remitly
            / TapTap Send / Bank Transfer
          </p>

          <div className="border-t-2 border-[#0b2545] pt-4 text-center text-xs text-slate-700 leading-relaxed">
            <p className="font-medium">Thank you for choosing Campus 95.</p>
            <p>
              Please submit your payment proof through your student portal.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Campus95InvoiceModal;