import { download } from "../features/shared";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CreditCard,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  FileText,
  Calendar,
  Eye,
  Upload,
  X,
} from "lucide-react";
import Campus95InvoiceModal, {
  type InvoiceRecord,
} from "./Campus95InvoiceModal";
import { invoiceMonths } from "./invoiceMonths";
import { apiFetch as fetch } from "../services/api";

type InvoiceItem = {
  id?: number;
  course_title: string;
  amount: number | string;
};

type StudentInvoice = {
  months_count?: number;
  period_start?: string | null;
  id: number;
  invoice_number: string;
  course_title: string;
  currency: string;
  course_fee: number | string;
  previous_balance?: number | string;
  discount?: number | string;
  total_due: number | string;
  invoice_date?: string;
  due_date?: string;
  status: string;
  rejection_reason?: string | null;
  items?: InvoiceItem[];
};

type PaymentSetting = {
  id: number;
  payment_method: string;
  account_title: string;
  account_number: string;
  bank_name: string | null;
  iban: string | null;
  instructions: string | null;
};

function getDisplayStatus(status: string): {
  label: string;
  classes: string;
  icon: typeof Clock;
} {
  const s = (status || "").toLowerCase();
  if (s === "paid" || s === "approved" || s === "active") {
    return {
      label: "Approved",
      classes: "bg-green-100 text-green-700",
      icon: CheckCircle,
    };
  }
  if (s === "pending verification" || s === "submitted") {
    return {
      label: "Submitted",
      classes: "bg-blue-100 text-blue-700",
      icon: Clock,
    };
  }
  if (s === "rejected") {
    return {
      label: "Rejected",
      classes: "bg-red-100 text-red-700",
      icon: XCircle,
    };
  }
  if (s === "overdue") {
    return {
      label: "Overdue",
      classes: "bg-red-100 text-red-700",
      icon: AlertCircle,
    };
  }
  return {
    label: "Pending",
    classes: "bg-amber-100 text-amber-700",
    icon: Clock,
  };
}

function StudentPayments() {
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState<number>(0);
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Upload Receipt Modal State
  const [payingInvoice, setPayingInvoice] = useState<StudentInvoice | null>(
    null
  );
  const [paymentSettings, setPaymentSettings] = useState<PaymentSetting[]>([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadInvoices = async (id: number) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/student/invoices/${id}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to load payment records.");
      }
      setInvoices(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Student payments error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load payment history."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let id = 0;
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      id = Number(user.id);
      if (
        user.role !== "student" ||
        !user.token ||
        !Number.isSafeInteger(id) ||
        id <= 0
      ) {
        navigate("/login", { replace: true });
        return;
      }
      setStudentId(id);
    } catch {
      navigate("/login", { replace: true });
      return;
    }

    void loadInvoices(id);
  }, [navigate]);

  const handleOpenPayModal = async (inv: StudentInvoice) => {
    setPayingInvoice(inv);
    setSelectedPaymentMethod("");
    setTransactionId("");
    setReceiptFile(null);
    try {
      const res = await fetch("/api/payment-settings");
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setPaymentSettings(data);
      } else {
        setPaymentSettings([]);
      }
    } catch {
      setPaymentSettings([]);
    }
  };

  const handleSubmitReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;

    if (!selectedPaymentMethod || !transactionId.trim() || !receiptFile) {
      alert("Please select a payment method, enter Transaction ID, and upload receipt.");
      return;
    }

    if (receiptFile.size > 5 * 1024 * 1024) {
      alert("Receipt must be smaller than 5 MB.");
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(receiptFile.type)) {
      alert("Only JPG, PNG and PDF files are allowed.");
      return;
    }

    const formData = new FormData();
    formData.append("payment_method", selectedPaymentMethod);
    formData.append("transaction_id", transactionId.trim());
    formData.append("receipt", receiptFile);

    setSubmitting(true);
    try {
      const res = await fetch(`/api/student/invoices/${payingInvoice.id}/pay`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Failed to upload receipt.");
        return;
      }
      alert(data.message || "Receipt uploaded successfully!");
      setPayingInvoice(null);
      if (studentId > 0) await loadInvoices(studentId);
    } catch (err) {
      console.error("Receipt upload error:", err);
      alert("Server error while uploading receipt.");
    } finally {
      setSubmitting(false);
    }
  };

  const approvedCount = invoices.filter(
    (i) => getDisplayStatus(i.status).label === "Approved"
  ).length;
  const submittedCount = invoices.filter(
    (i) => getDisplayStatus(i.status).label === "Submitted"
  ).length;
  const pendingCount = invoices.filter((i) =>
    ["Pending", "Overdue", "Rejected"].includes(
      getDisplayStatus(i.status).label
    )
  ).length;

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      {/* HEADER */}
      <header className="flex flex-wrap justify-between items-center gap-4 mb-6 bg-white p-5 rounded-xl shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            to="/student-dashboard"
            className="p-2 rounded-lg hover:bg-slate-100"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              My Payments &amp; Invoices
            </h1>
            <p className="text-sm text-slate-500">
              View your invoices, download PDF, and upload payment receipts
            </p>
          </div>
        </div>

        <Link
          to="/student-courses"
          className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg font-semibold hover:bg-blue-700 text-sm"
        >
          <CreditCard size={16} /> Register New Course
        </Link>
      </header>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl p-5 shadow-sm border flex items-center gap-4">
          <div className="bg-green-100 text-green-600 p-3 rounded-lg">
            <CheckCircle size={22} />
          </div>
          <div>
            <p className="text-xs text-slate-500">Approved / Paid</p>
            <p className="text-2xl font-bold text-green-600">{approvedCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 shadow-sm border flex items-center gap-4">
          <div className="bg-blue-100 text-blue-600 p-3 rounded-lg">
            <Clock size={22} />
          </div>
          <div>
            <p className="text-xs text-slate-500">Submitted (Under Review)</p>
            <p className="text-2xl font-bold text-blue-600">{submittedCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 shadow-sm border flex items-center gap-4">
          <div className="bg-amber-100 text-amber-600 p-3 rounded-lg">
            <AlertCircle size={22} />
          </div>
          <div>
            <p className="text-xs text-slate-500">Pending / Due</p>
            <p className="text-2xl font-bold text-amber-600">{pendingCount}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* PAYMENT HISTORY TABLE */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-4 border-b flex items-center gap-2">
          <FileText size={20} className="text-blue-600" />
          <h2 className="text-lg font-bold text-slate-800">Payment History</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Invoice #</th>
                <th className="p-4">Course(s)</th>
                <th className="p-4">Total Amount</th>
                <th className="p-4">Due Date</th>
                <th className="p-4">Status</th>
                <th className="p-4">Notes</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    Loading payment records...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    No invoices or payment records found yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const statusInfo = getDisplayStatus(inv.status);
                  const StatusIcon = statusInfo.icon;
                  const canPay = ["Pending", "Overdue", "Rejected"].includes(
                    statusInfo.label
                  );

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="p-4 font-semibold text-blue-600">
                        {inv.invoice_number}
                      </td>
                      <td className="p-4 text-slate-800">
                        {inv.items && inv.items.length > 0 ? (
                          <div className="space-y-0.5">
                            {inv.items.map((item, idx) => (
                              <p key={idx}>
                                {item.course_title}{" "}
                                <span className="text-xs text-slate-400">
                                  ({inv.currency}{" "}
                                  {Number(item.amount || 0).toFixed(2)})
                                </span>
                              </p>
                            ))}
                          </div>
                        ) : (
                          inv.course_title
                        )}
                        {invoiceMonths(inv).length > 0 && (
                          <p className="text-xs font-semibold text-[#c2410c]">3 Months: {invoiceMonths(inv).join(", ")}</p>
                        )}
                      </td>
                      <td className="p-4 font-bold text-slate-800">
                        {inv.currency} {Number(inv.total_due || 0).toFixed(2)}
                      </td>
                      <td className="p-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar size={14} className="text-slate-400" />
                          {inv.due_date && !(inv.status === "Paid" && invoiceMonths(inv).length) ? inv.due_date.slice(0, 10) : "—"}
                        </span>
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full ${statusInfo.classes}`}
                        >
                          <StatusIcon size={13} />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="p-4 text-xs text-slate-500">
                        {inv.rejection_reason ? (
                          <span className="text-red-600">
                            {inv.rejection_reason}
                          </span>
                        ) : statusInfo.label === "Submitted" ? (
                          "Waiting for admin verification"
                        ) : statusInfo.label === "Approved" ? (
                          "Verified & paid"
                        ) : (
                          "Upload receipt to verify payment"
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() =>
                              setSelectedInvoice(
                                inv as unknown as InvoiceRecord
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold"
                          >
                            <Eye size={14} /> View / PDF
                          </button>

                          {inv.status === "Paid" && (
                            <button
                              type="button"
                              onClick={() => void download(`/api/x/receipt/${inv.id}`, `receipt-${inv.id}.pdf`)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold"
                            >
                              Receipt
                            </button>
                          )}
                          {canPay && (
                            <button
                              onClick={() => handleOpenPayModal(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 text-xs font-semibold"
                            >
                              <Upload size={14} /> Pay
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PAY / UPLOAD RECEIPT MODAL */}
      {payingInvoice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800">
                  Pay Invoice — {payingInvoice.invoice_number}
                </h3>
                <p className="text-xs text-slate-500">
                  Amount Due:{" "}
                  <strong className="text-green-600">
                    {payingInvoice.currency}{" "}
                    {Number(payingInvoice.total_due || 0).toFixed(2)}
                  </strong>
                </p>
              </div>
              <button
                onClick={() => setPayingInvoice(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitReceipt} className="space-y-4 text-sm">
              <div>
                <label className="block font-semibold mb-1.5">
                  Select Payment Method
                </label>
                <select
                  value={selectedPaymentMethod}
                  onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                  className="w-full border p-2.5 rounded-lg bg-white"
                  required
                >
                  <option value="">Choose Payment Method</option>
                  {paymentSettings.map((p) => (
                    <option key={p.id} value={p.payment_method}>
                      {p.payment_method}
                    </option>
                  ))}
                </select>
                {paymentSettings.length === 0 && (
                  <p className="text-red-600 text-xs mt-1.5">
                    No active payment accounts configured. Please contact Admin.
                  </p>
                )}
              </div>

              {paymentSettings
                .filter((p) => p.payment_method === selectedPaymentMethod)
                .map((p) => (
                  <div
                    key={p.id}
                    className="bg-slate-50 border p-3.5 rounded-xl space-y-1.5"
                  >
                    <h4 className="font-bold text-blue-700">
                      {p.payment_method} Account Details
                    </h4>
                    {p.bank_name && (
                      <p>
                        <strong>Bank:</strong> {p.bank_name}
                      </p>
                    )}
                    <p>
                      <strong>Account Title:</strong> {p.account_title}
                    </p>
                    <p>
                      <strong>Account Number:</strong> {p.account_number}
                    </p>
                    {p.iban && (
                      <p>
                        <strong>IBAN:</strong> {p.iban}
                      </p>
                    )}
                    {p.instructions && (
                      <p className="text-xs text-slate-600">{p.instructions}</p>
                    )}
                  </div>
                ))}

              <div>
                <label className="block font-semibold mb-1.5">
                  Transaction ID / Reference Number
                </label>
                <input
                  type="text"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="Enter transaction reference"
                  className="w-full border p-2.5 rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold mb-1.5">
                  Upload Payment Receipt (JPG, PNG, PDF)
                </label>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                  className="w-full border p-2.5 rounded-lg"
                  required
                />
                {receiptFile && (
                  <p className="text-green-600 text-xs mt-1">
                    Selected: {receiptFile.name}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="px-4 py-2 border rounded-lg text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50"
                >
                  {submitting ? "Uploading..." : "Submit Payment Receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVOICE PDF / PRINT MODAL */}
      {selectedInvoice && (
        <Campus95InvoiceModal
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      )}
    </div>
  );
}

export default StudentPayments;