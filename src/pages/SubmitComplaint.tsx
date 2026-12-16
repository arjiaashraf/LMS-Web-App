import { useState, useEffect, useMemo } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../services/api";
import {
  Headphones,
  Megaphone,
  Send,
  RotateCcw,
  Eye,
  ArrowLeft,
  Clock,
  Info,
  CheckCircle2,
  X,
  ListChecks,
  MessageSquareText,
} from "lucide-react";

type ComplaintItem = {
  id: number;
  user_id: number;
  user_role: "student" | "instructor";
  category: string;
  subject: string;
  message: string;
  status: "Pending" | "In Progress" | "Resolved";
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
};

interface SubmitComplaintProps {
  onBack?: () => void;
}

function SubmitComplaint({ onBack }: SubmitComplaintProps) {
  const navigate = useNavigate();

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const userRole: "student" | "instructor" =
    String(currentUser.role || "").toLowerCase() === "instructor"
      ? "instructor"
      : "student";

  const apiBasePath =
    userRole === "instructor"
      ? "/api/teacher/complaints"
      : "/api/student/complaints";

  const categories = useMemo(() => {
    if (userRole === "instructor") {
      return [
        "Classes / Scheduling",
        "Student Related",
        "Attendance",
        "Salary / Payment",
        "Technical / Portal Issue",
        "Other Issue",
      ];
    }
    return [
      "Teacher Related",
      "Classes / Scheduling",
      "Fee / Payment",
      "Attendance",
      "Technical / Portal Issue",
      "Other Issue",
    ];
  }, [userRole]);

  const [category, setCategory] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [selectedComplaint, setSelectedComplaint] =
    useState<ComplaintItem | null>(null);

  useEffect(() => {
    if (!currentUser.id) {
      navigate("/login");
      return;
    }
    fetchMyComplaints();
  }, [currentUser.id, apiBasePath, navigate]);

  const fetchMyComplaints = async () => {
    try {
      setLoading(true);
      const res = await apiFetch(`${apiBasePath}/${currentUser.id}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setComplaints(data);
      }
    } catch (err) {
      console.error("Fetch complaints error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCategory("");
    setSubject("");
    setMessage("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!category || !subject.trim() || !message.trim() || submitting) {
      alert("Please fill in Category, Subject, and Your Message.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch(apiBasePath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: currentUser.id,
          category,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert("Complaint submitted successfully! Admin will respond soon.");
        handleReset();
        fetchMyComplaints();
      } else {
        alert(data.message || "Failed to submit complaint.");
      }
    } catch (err) {
      console.error("Submit complaint error:", err);
      alert("An error occurred while submitting your complaint.");
    } finally {
      setSubmitting(false);
    }
  };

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

  const renderStatusBadge = (status: ComplaintItem["status"]) => {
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

  const displayedComplaints = showAll ? complaints : complaints.slice(0, 5);

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* TOP HEADER */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => {
                if (onBack) onBack();
                else
                  navigate(
                    userRole === "instructor"
                      ? "/instructor-dashboard"
                      : "/student-dashboard"
                  );
              }}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} />
            </button>

            <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <Headphones size={24} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                Submit Complaint
              </h1>
              <p className="text-sm text-slate-500">
                We&apos;re here to help! Please share your concern with the administration.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-800">
                {currentUser.name || "User"}
              </p>
              <p className="text-xs text-slate-500 capitalize">{userRole}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
              {currentUser.name
                ? currentUser.name.substring(0, 2).toUpperCase()
                : "U"}
            </div>
          </div>
        </div>

        {/* NEW COMPLAINT CARD */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* LEFT SUPPORT BANNER (BLUE THEME) */}
            <div className="lg:col-span-4 bg-gradient-to-br from-blue-600 to-blue-700 text-white p-7 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-xs px-3.5 py-1.5 rounded-full text-xs font-semibold">
                  <MessageSquareText size={14} />
                  Your feedback matters!
                </div>

                <h2 className="text-xl font-bold leading-snug">
                  Direct Support &amp; Issue Resolution
                </h2>

                <p className="text-sm text-blue-100 leading-relaxed">
                  Facing an issue with classes, scheduling, attendance, or payments?
                  Submit your concern here and our admin team will review and reply directly.
                </p>
              </div>

              <div className="mt-8 pt-5 border-t border-white/15 space-y-2 text-xs text-blue-100">
                <p className="font-semibold text-white">How it works:</p>
                <p>1. Choose the relevant category &amp; describe your issue.</p>
                <p>2. Track status updates (Pending → In Progress → Resolved).</p>
                <p>3. View admin&apos;s official reply right below.</p>
              </div>
            </div>

            {/* RIGHT COMPLAINT FORM */}
            <div className="lg:col-span-8 p-6 sm:p-7">
              <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-slate-100">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Megaphone size={18} />
                </div>
                <h2 className="text-lg font-bold text-slate-800">
                  New Complaint
                </h2>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* COMPLAINT CATEGORY */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Complaint Category <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      required
                      className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-700 bg-white outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="">Select Category</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* SUBJECT */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Subject <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      maxLength={255}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={
                        userRole === "instructor"
                          ? "Enter Subject (e.g. Schedule clash, batch issue...)"
                          : "Enter Subject (e.g. Teacher behavior, class issue...)"
                      }
                      required
                      className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                {/* MESSAGE */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Your Message <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your complaint in detail..."
                    required
                    className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 resize-y"
                  />
                </div>

                {/* ACTION BUTTONS */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition cursor-pointer"
                  >
                    <RotateCcw size={15} />
                    Reset
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
                  >
                    <Send size={15} />
                    {submitting ? "Submitting..." : "Submit Complaint"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* MY COMPLAINTS TABLE */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <ListChecks size={18} />
              </div>
              <h2 className="text-lg font-bold text-slate-800">My Complaints</h2>
            </div>

            {complaints.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {showAll ? "Show Recent" : `View All (${complaints.length})`}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-blue-600 text-white text-sm">
                  <th className="px-5 py-3.5 font-semibold w-14">#</th>
                  <th className="px-5 py-3.5 font-semibold w-32">Date</th>
                  <th className="px-5 py-3.5 font-semibold w-44">Category</th>
                  <th className="px-5 py-3.5 font-semibold">Subject</th>
                  <th className="px-5 py-3.5 font-semibold w-36">Status</th>
                  <th className="px-5 py-3.5 font-semibold">Admin Reply</th>
                  <th className="px-5 py-3.5 font-semibold w-28">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 text-sm">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-slate-500"
                    >
                      Loading your complaints...
                    </td>
                  </tr>
                ) : displayedComplaints.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-slate-500"
                    >
                      You haven&apos;t submitted any complaints yet.
                    </td>
                  </tr>
                ) : (
                  displayedComplaints.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-semibold text-slate-700">
                        {idx + 1}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                        {formatDate(item.created_at)}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-700">
                        {item.category}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">
                        {item.subject}
                      </td>
                      <td className="px-5 py-3.5">
                        {renderStatusBadge(item.status)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 max-w-xs truncate">
                        {item.admin_reply ? (
                          <span className="font-medium text-slate-800">
                            {item.admin_reply}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedComplaint(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-blue-600 text-xs font-semibold transition cursor-pointer"
                        >
                          <Eye size={14} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* VIEW COMPLAINT & REPLY MODAL */}
      {selectedComplaint && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2.5 py-1 rounded-md">
                  CMP-{String(selectedComplaint.id).padStart(3, "0")}
                </span>
                <h3 className="text-lg font-bold text-slate-800">
                  Complaint Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <X size={19} />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">
                  {selectedComplaint.category}
                </span>
                {renderStatusBadge(selectedComplaint.status)}
              </div>

              <div>
                <p className="text-xs text-slate-500">Submitted On</p>
                <p className="font-semibold text-slate-800">
                  {formatDate(selectedComplaint.created_at)}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Subject</p>
                <p className="font-bold text-slate-800 text-base">
                  {selectedComplaint.subject}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-500 mb-1">
                  Your Message
                </p>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {selectedComplaint.message}
                </p>
              </div>

              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-blue-700 mb-1">
                  Admin Response
                </p>
                {selectedComplaint.admin_reply ? (
                  <p className="text-slate-800 font-medium whitespace-pre-line leading-relaxed">
                    {selectedComplaint.admin_reply}
                  </p>
                ) : (
                  <p className="text-slate-500 italic">
                    No reply from admin yet. Status is currently{" "}
                    <strong>{selectedComplaint.status}</strong>.
                  </p>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SubmitComplaint;