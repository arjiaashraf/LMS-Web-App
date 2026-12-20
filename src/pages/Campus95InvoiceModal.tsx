import { X, Printer } from "lucide-react";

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
};

type Props = {
  invoice: InvoiceRecord;
  onClose: () => void;
};

export default function Campus95InvoiceModal({ invoice, onClose }: Props) {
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#002855] text-white border-b-2 border-[#f97316] print:hidden">
          <h2 className="text-lg font-bold">
            Invoice Preview — {invoice.invoice_number}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f97316] hover:bg-orange-600 text-white text-xs font-semibold"
            >
              <Printer size={14} /> Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-white/10"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Body */}
        <div className="p-6 space-y-5 text-sm text-slate-800">
          <div className="flex flex-wrap justify-between gap-4 border-b pb-4">
            <div>
              <h3 className="text-xl font-extrabold text-[#002855]">
                Campus 95
              </h3>
              <p className="text-xs text-slate-500">
                Official Student Fee Invoice
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold text-[#002855]">
                {invoice.invoice_number}
              </p>
              <p className="text-xs text-slate-500">
                Status:{" "}
                <span
                  className={`font-semibold ${
                    invoice.status === "Paid"
                      ? "text-green-600"
                      : invoice.status === "Rejected" ||
                        invoice.status === "Overdue"
                      ? "text-red-600"
                      : "text-orange-600"
                  }`}
                >
                  {invoice.status}
                </span>
              </p>
              {invoice.due_date && (
                <p className="text-xs text-slate-500">
                  Due: {invoice.due_date.slice(0, 10)}
                  {invoice.due_time ? ` ${invoice.due_time}` : ""}
                </p>
              )}
            </div>
          </div>

          {/* Student Info */}
          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border text-xs">
            <div>
              <p className="text-slate-500">Student Name</p>
              <p className="font-semibold text-slate-800">
                {invoice.student_name || "-"}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Student ID</p>
              <p className="font-semibold text-slate-800">
                {invoice.student_code || "-"}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Email</p>
              <p className="font-semibold text-slate-800">
                {invoice.student_email || "-"}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Country</p>
              <p className="font-semibold text-slate-800">
                {invoice.country || "-"}
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase">
                <tr>
                  <th className="p-3">Course / Description</th>
                  <th className="p-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((item, idx) => (
                  <tr key={item.id ?? idx}>
                    <td className="p-3 font-medium">{item.course_title}</td>
                    <td className="p-3 text-right">
                      {invoice.currency} {Number(item.amount || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="ml-auto max-w-xs space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Previous Balance</span>
              <span>
                {invoice.currency} {prevBalNum.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span>
                - {invoice.currency} {discountNum.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-[#002855] border-t pt-2">
              <span>Total Due</span>
              <span>
                {invoice.currency} {totalNum.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Rejection Reason */}
          {invoice.rejection_reason && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              <strong>Rejection Reason:</strong> {invoice.rejection_reason}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}