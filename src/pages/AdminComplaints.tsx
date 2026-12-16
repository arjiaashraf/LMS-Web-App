import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../services/api";
import {
  Headphones,
  ArrowLeft,
  Search,
  MessageSquareReply,
  Clock,
  Info,
  CheckCircle2,
  X,
  Send,
  RefreshCw,
} from "lucide-react";

type AdminComplaint = {
  id: number;
  user_id: number;
  user_role: "student" | "instructor";
  user_name: string;
  user_email: string;
  category: string;
  subject: string;
  message: string;
  status: "Pending" | "In Progress" | "Resolved";
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
};

function AdminComplaints() {
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState<AdminComplaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [activeComplaint, setActiveComplaint] =
    useState<AdminComplaint | null>(null);
  const [replyStatus, setReplyStatus] =
    useState<AdminComplaint["status"]>("In Progress");
  const [replyText, setReplyText] = useState("");
  const [savingReply, setSavingReply] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      navigate("/login");
      return;
    }
    fetchAllComplaints();
  }, [navigate]);

  const fetchAllComplaints = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiFetch("/api/admin/complaints");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to fetch complaints");
      }
      setComplaints(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Admin complaints fetch error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to load complaints."
      );
    } finally {
      setLoading(false);
    }
  };

  const openRespondModal = (item: AdminComplaint) => {
    setActiveComplaint(item);
    setReplyStatus(item.status === "Pending" ? "In Progress" : item.status);
    setReplyText(item.admin_reply || "");
  };

  const handleSaveResponse = async () => {
    if (!activeComplaint || savingReply) return;

    setSavingReply(true);
    try {
      const res = await apiFetch(
        `/api/admin/complaints/${activeComplaint.id}/respond`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: replyStatus,
            admin_reply: replyText.trim(),
          }),
        }
      );

      const data = await res.json();
      if (res.ok) {
        alert("Response saved and updated for user!");
        setActiveComplaint(null);
        fetchAllComplaints();
      } else {
        alert(data.message || "Failed to save response.");
      }
    } catch (err) {
      console.error("Save response error:", err);
      alert("An error occurred while saving your response.");
    } finally {
      setSavingReply(false);
    }
  };

  const stats = useMemo(() => {
    return {
      total: complaints.length,
      pending: complaints.filter((c) => c.status === "Pending").length,
      inProgress: complaints.filter((c) => c.status === "In Progress").length,
      resolved: complaints.filter((c) => c.status === "Resolved").length,
    };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return complaints.filter((c) => {
      if (roleFilter !== "ALL" && c.user_role !== roleFilter) return false;
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;

      return (
        String(c.id).includes(q) ||
        c.user_name.toLowerCase().includes(q) ||
        c.user_email.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.message.toLowerCase().includes(q)
      );
    });
  }, [complaints, searchTerm, roleFilter, statusFilter]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr.slice(0, 10);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const renderStatusBadge = (status: AdminComplaint["status"]) => {
    if (status === "Resolved") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
          <CheckCircle2 size={13} />
          Resolved
        </span>
      );
    }
    if (status === "In Progress") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
          <Info size={13} />
          In Progress
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
        <Clock size={13} />
        Pending
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {/* HEADER */}
      <header className="bg-white border-b px-6 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/admin-dashboard"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} />
            </Link>
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <Headphones size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                Complaints &amp; Support Desk
              </h1>
              <p className="text-sm text-slate-500">
                Review and respond to complaints submitted by students and instructors
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchAllComplaints}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        {/* STATS CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80">
            <p className="text-xs font-semibold text-slate-500">
              Total Complaints
            </p>
            <p className="text-2xl font-extrabold text-slate-800 mt-1">
              {stats.total}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-amber-100">
            <p className="text-xs font-semibold text-amber-700">Pending</p>
            <p className="text-2xl font-extrabold text-slate-800 mt-1">
              {stats.pending}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-blue-100">
            <p className="text-xs font-semibold text-blue-600">In Progress</p>
            <p className="text-2xl font-extrabold text-slate-800 mt-1">
              {stats.inProgress}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-emerald-100">
            <p className="text-xs font-semibold text-emerald-700">Resolved</p>
            <p className="text-2xl font-extrabold text-slate-800 mt-1">
              {stats.resolved}
            </p>
          </div>
        </div>

        {/* FILTER & TABLE CARD */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="p-5 border-b flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-60">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search by name, email, category, subject..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border border-slate-300 rounded-lg pl-10 pr-4 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-700 bg-white outline-none focus:border-blue-600"
            >
              <option value="ALL">All Users (Students &amp; Instructors)</option>
              <option value="student">Students Only</option>
              <option value="instructor">Instructors Only</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-700 bg-white outline-none focus:border-blue-600"
            >
              <option value="ALL">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          {error && <p className="px-6 py-4 text-sm text-red-600">{error}</p>}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-blue-600 text-white text-sm">
                  <th className="px-5 py-3.5 font-semibold">Date</th>
                  <th className="px-5 py-3.5 font-semibold">Submitted By</th>
                  <th className="px-5 py-3.5 font-semibold">Category</th>
                  <th className="px-5 py-3.5 font-semibold">Subject</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold">Admin Reply</th>
                  <th className="px-5 py-3.5 font-semibold">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 text-sm">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-slate-500"
                    >
                      Loading complaints...
                    </td>
                  </tr>
                ) : filteredComplaints.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-slate-500"
                    >
                      No complaints found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filteredComplaints.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                        {formatDate(c.created_at)}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0">
                            {c.user_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-800">
                                {c.user_name}
                              </p>
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                  c.user_role === "instructor"
                                    ? "bg-indigo-100 text-indigo-700"
                                    : "bg-sky-100 text-sky-700"
                                }`}
                              >
                                {c.user_role}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">
                              {c.user_email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 font-medium text-slate-700">
                        {c.category}
                      </td>

                      <td className="px-5 py-3.5 font-semibold text-slate-800">
                        {c.subject}
                      </td>

                      <td className="px-5 py-3.5">
                        {renderStatusBadge(c.status)}
                      </td>

                      <td className="px-5 py-3.5 text-slate-700 max-w-xs truncate">
                        {c.admin_reply ? (
                          c.admin_reply
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => openRespondModal(c)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer"
                        >
                          <MessageSquareReply size={14} />
                          Respond
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* ADMIN RESPOND MODAL */}
      {activeComplaint && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50">
              <div>
                <h3 className="text-lg font-bold text-slate-800">
                  Respond to Complaint #{activeComplaint.id}
                </h3>
                <p className="text-xs text-slate-500 capitalize">
                  From {activeComplaint.user_name} ({activeComplaint.user_role})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveComplaint(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <X size={19} />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">
                  {activeComplaint.category}
                </span>
                <span className="text-xs text-slate-500">
                  {formatDate(activeComplaint.created_at)}
                </span>
              </div>

              <div>
                <p className="text-xs text-slate-500">Subject</p>
                <p className="font-bold text-slate-800 text-base">
                  {activeComplaint.subject}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-500 mb-1">
                  Complaint Message
                </p>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {activeComplaint.message}
                </p>
              </div>

              {/* UPDATE STATUS */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Update Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["Pending", "In Progress", "Resolved"] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setReplyStatus(st)}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          replyStatus === st
                            ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* ADMIN REPLY INPUT */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Reply Message (Visible to {activeComplaint.user_role})
                </label>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your response or resolution note..."
                  className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t bg-slate-50 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setActiveComplaint(null)}
                disabled={savingReply}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveResponse}
                disabled={savingReply}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Send size={15} />
                {savingReply ? "Saving..." : "Send Response"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminComplaints;