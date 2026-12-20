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
} from "lucide-react";
import Campus95InvoiceModal, {
  type InvoiceRecord,
} from "./Campus95InvoiceModal";
import { apiFetch as fetch } from "../services/api";

type InvoiceItem = {
  id?: number;
  course_title: string;
  amount: number | string;
};

type StudentInvoice = {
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
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let studentId = 0;
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      studentId = Number(user.id);
      if (
        user.role !== "student" ||
        !user.token ||
        !Number.isSafeInteger(studentId) ||
        studentId <= 0
      ) {
        navigate("/login", { replace: true });
        return;
      }
    } catch {
      navigate("/login", { replace: true });
      return;
    }

    const loadInvoices = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/student/invoices/${studentId}`);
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

    void loadInvoices();
  }, [navigate]);

  const approvedCount = invoices.filter(
    (i) => getDisplayStatus(i.status).label === "Approved"
  ).length;
  const submittedCount = invoices.filter(
    (i) => getDisplayStatus(i.status).label === "Submitted"
  ).length;
  const pendingCount = invoices.filter((i) =>
    ["Pending", "Overdue"].includes(getDisplayStatus(i.status).label)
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
              Track your course fees, due dates, and payment verification status
            </p>
          </div>
        </div>

        <Link
          to="/student-courses"
          className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg font-semibold hover:bg-blue-700 text-sm"
        >
          <CreditCard size={16} /> Enroll / Pay Fee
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
                <th className="p-4 text-center">Action</th>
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
                      </td>
                      <td className="p-4 font-bold text-slate-800">
                        {inv.currency} {Number(inv.total_due || 0).toFixed(2)}
                      </td>
                      <td className="p-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar size={14} className="text-slate-400" />
                          {inv.due_date ? inv.due_date.slice(0, 10) : "—"}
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
                          "Payment required before due date"
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() =>
                            setSelectedInvoice(inv as unknown as InvoiceRecord)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold"
                        >
                          <Eye size={14} /> View / PDF
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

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