import { useTable } from "../components/useTable";
import { apiFetch } from "../services/api";
import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Search,
  Eye,
  CalendarDays,
  ArrowLeft,
  X,
  Check,
  Pause,
  Star,
  FileSpreadsheet,
  FileText,
} from "lucide-react";

type AttendanceRecord = {
  id: number;
  studentId: number;
  studentName: string;
  studentEmail: string;
  course: string;
  batchId: number;
  date: string;
  dateDay?: string;
  dayName?: string;
  monthKey?: string;
  monthLabel?: string;
  startTime: string;
  endTime: string;
  status: string;
  lessonTopic?: string;
  instructorId: number;
  instructorName: string;
};

function Attendance() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("ALL");
  const [selectedStudentId, setSelectedStudentId] = useState("ALL");
  const [selectedRecord, setSelectedRecord] =
    useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    const user = localStorage.getItem("user");
    if (!user) {
      navigate("/login");
      return;
    }
    fetchAttendance();
  }, [navigate]);

  const fetchAttendance = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await apiFetch("/api/admin/attendance");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.message || `Attendance API error (${response.status})`
        );
      }
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Attendance fetch error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load attendance records."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string) => {
    if (!date) return "-";
    const [year, month, day] = date.slice(0, 10).split("-");
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    ).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getDayName = (record: AttendanceRecord) => {
    if (record.dayName) return record.dayName;
    if (!record.date) return "-";
    const [year, month, day] = record.date.slice(0, 10).split("-");
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    ).toLocaleDateString("en-US", { weekday: "long" });
  };

  const getMonthKey = (record: AttendanceRecord) => {
    if (record.monthKey) return record.monthKey;
    return record.date ? record.date.slice(0, 7) : "";
  };

  const formatTime = (time: string) => {
    if (!time) return "-";
    const [hours, minutes] = time.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const hour12 = hours % 12 || 12;
    return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
  };

  const monthOptions = useMemo(() => {
    const map = new Map<string, string>();
    records.forEach((r) => {
      const key = getMonthKey(r);
      if (key && !map.has(key)) {
        const [y, m] = key.split("-");
        const label =
          r.monthLabel ||
          new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          });
        map.set(key, label);
      }
    });
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [records]);

  const studentOptions = useMemo(() => {
    const map = new Map<number, string>();
    records.forEach((r) => {
      if (!map.has(r.studentId)) {
        map.set(r.studentId, r.studentName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const search = searchTerm.toLowerCase();
    return records.filter((record) => {
      if (selectedMonth !== "ALL" && getMonthKey(record) !== selectedMonth) {
        return false;
      }
      if (
        selectedStudentId !== "ALL" &&
        String(record.studentId) !== selectedStudentId
      ) {
        return false;
      }

      if (!search) return true;

      return (
        String(record.id).includes(search) ||
        String(record.studentId).includes(search) ||
        record.studentName.toLowerCase().includes(search) ||
        record.studentEmail.toLowerCase().includes(search) ||
        record.course.toLowerCase().includes(search) ||
        String(record.batchId).includes(search) ||
        (record.instructorName || "").toLowerCase().includes(search) ||
        (record.lessonTopic || "").toLowerCase().includes(search) ||
        formatDate(record.date).toLowerCase().includes(search) ||
        record.status.toLowerCase().includes(search)
      );
    });
  }, [records, searchTerm, selectedMonth, selectedStudentId]);

  const summary = useMemo(() => {
    const present = filteredRecords.filter(
      (r) => r.status === "Present"
    ).length;
    const absent = filteredRecords.filter((r) => r.status === "Absent").length;
    const leave = filteredRecords.filter(
      (r) => r.status === "Leave" || r.status === "Excused"
    ).length;
    const holiday = filteredRecords.filter(
      (r) => r.status === "Holiday"
    ).length;

    const workingDays = present + absent + leave;
    const percentage =
      workingDays > 0 ? Math.round((present / workingDays) * 100) : 0;

    return { present, absent, leave, holiday, percentage };
  }, [filteredRecords]);

  const renderStatusBadge = (status: string) => {
    if (status === "Present") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-emerald-700 text-xs">
          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center">
            <Check size={12} strokeWidth={3} />
          </span>
          Present
        </span>
      );
    }
    if (status === "Absent") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-red-600 text-xs">
          <span className="w-5 h-5 rounded-full bg-red-500 text-white inline-flex items-center justify-center">
            <X size={12} strokeWidth={3} />
          </span>
          Absent
        </span>
      );
    }
    if (status === "Leave" || status === "Excused") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-amber-600 text-xs">
          <span className="w-5 h-5 rounded-full bg-amber-400 text-white inline-flex items-center justify-center">
            <Pause size={11} strokeWidth={3} />
          </span>
          Leave
        </span>
      );
    }
    if (status === "Holiday") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-indigo-600 text-xs">
          <span className="w-5 h-5 rounded-full bg-indigo-500 text-white inline-flex items-center justify-center">
            <Star size={11} fill="currentColor" />
          </span>
          Holiday
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
        {status}
      </span>
    );
  };

  const handleExportExcel = () => {
    const headers = [
      "Date",
      "Day",
      "Student Name",
      "Course",
      "Batch",
      "Instructor",
      "Attendance",
      "Daily Lesson / Topic",
    ];
    const rows = filteredRecords.map((r) => [
      r.date,
      getDayName(r),
      r.studentName,
      r.course,
      `Batch ${r.batchId}`,
      r.instructorName || "-",
      r.status,
      r.lessonTopic || "-",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers, ...rows]
        .map((row) =>
          row
            .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
            .join(",")
        )
        .join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "Admin_Attendance_Lessons_Report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (summary.percentage / 100) * circumference;

  const recordTable = useTable(filteredRecords, (r) => [Object.values(r)]);

  return (
    <div className="min-h-screen bg-slate-100">
      {/* HEADER */}
      <header className="bg-white border-b px-6 py-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/admin-dashboard"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} />
            </Link>
            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
              <CalendarDays size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                Monthly Attendance &amp; Lessons
              </h1>
              <p className="text-sm text-slate-500">
                Monitor student attendance reports and daily lessons taught
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <FileText size={15} className="text-blue-600" /> Export PDF
            </button>
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              <FileSpreadsheet size={15} /> Export Excel
            </button>
          </div>
        </div>
      </header>

      {/* MAIN */}
      <main className="p-6 max-w-7xl mx-auto space-y-6">
        {/* SUMMARY CARDS + DONUT */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-emerald-100 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Check size={22} strokeWidth={3} />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-800">Present</p>
              <p className="text-2xl font-extrabold text-slate-800">
                {summary.present}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-red-100 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-red-500 text-white flex items-center justify-center shrink-0">
              <X size={22} strokeWidth={3} />
            </div>
            <div>
              <p className="text-xs font-semibold text-red-700">Absent</p>
              <p className="text-2xl font-extrabold text-slate-800">
                {summary.absent}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-amber-100 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-amber-400 text-white flex items-center justify-center shrink-0">
              <Pause size={20} strokeWidth={3} />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-800">Leave</p>
              <p className="text-2xl font-extrabold text-slate-800">
                {summary.leave}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-indigo-100 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-indigo-500 text-white flex items-center justify-center shrink-0">
              <Star size={20} fill="currentColor" />
            </div>
            <div>
              <p className="text-xs font-semibold text-indigo-800">Holiday</p>
              <p className="text-2xl font-extrabold text-slate-800">
                {summary.holiday}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3 shadow-sm border border-blue-100 flex flex-col items-center justify-center">
            <p className="text-xs font-bold text-slate-700 mb-1">
              Attendance Percentage
            </p>
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="8"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <span className="absolute text-base font-extrabold text-slate-800">
                {summary.percentage}%
              </span>
            </div>
          </div>
        </div>

        {/* FILTER BAR & TABLE */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200/80">
          <div className="p-5 border-b flex flex-wrap items-center gap-3 print:hidden">
            <div className="relative flex-1 min-w-60">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search student, course, lesson topic, instructor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border border-slate-300 rounded-lg pl-10 pr-4 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-700 bg-white outline-none focus:border-blue-600"
            >
              <option value="ALL">All Students</option>
              {studentOptions.map((st) => (
                <option key={st.id} value={String(st.id)}>
                  {st.name} (ID: {st.id})
                </option>
              ))}
            </select>

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-700 bg-white outline-none focus:border-blue-600"
            >
              <option value="ALL">All Months</option>
              {monthOptions.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="px-6 py-4 text-red-600">{error}</p>}

          {recordTable.bar}
<div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-blue-600 text-white">
                <tr>
                  {[
                    "Date",
                    "Day",
                    "Student",
                    "Course / Batch",
                    "Attendance",
                    "Daily Lesson / Topic",
                    "Actions",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="text-left px-5 py-3.5 text-sm font-semibold"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-slate-500"
                    >
                      Loading attendance &amp; lesson records...
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-slate-500"
                    >
                      No attendance records found.
                    </td>
                  </tr>
                ) : (
                  recordTable.rows.map((record) => (
                    <tr
                      key={record.id}
                      className="border-b last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-5 py-3.5 text-sm font-semibold text-slate-800 whitespace-nowrap">
                        {formatDate(record.date)}
                      </td>

                      <td className="px-5 py-3.5 text-sm text-slate-600">
                        {getDayName(record)}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">
                            {record.studentName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              {record.studentName}
                            </p>
                            <p className="text-xs text-slate-500">
                              ID: {record.studentId}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <p className="text-sm font-medium text-slate-800">
                          {record.course}
                        </p>
                        <p className="text-xs text-slate-500">
                          Batch {record.batchId}
                        </p>
                      </td>

                      <td className="px-5 py-3.5">
                        {renderStatusBadge(record.status)}
                      </td>

                      <td className="px-5 py-3.5 text-sm font-medium text-slate-800">
                        {record.lessonTopic ? (
                          record.lessonTopic
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => setSelectedRecord(record)}
                          className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="View Details"
                        >
                          <Eye size={18} />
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

      {/* VIEW DETAILS MODAL */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-bold text-slate-800">
                Attendance &amp; Lesson Details
              </h2>
              <button
                onClick={() => setSelectedRecord(null)}
                className="p-2 hover:bg-slate-100 rounded-lg"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-3.5">
              {[
                [
                  "Record ID",
                  `ATT${String(selectedRecord.id).padStart(3, "0")}`,
                ],
                ["Student Name", selectedRecord.studentName],
                ["Student Email", selectedRecord.studentEmail],
                ["Course", selectedRecord.course],
                ["Batch", `Batch ${selectedRecord.batchId}`],
                ["Instructor", selectedRecord.instructorName || "-"],
                [
                  "Date & Day",
                  `${formatDate(selectedRecord.date)} (${getDayName(
                    selectedRecord
                  )})`,
                ],
                [
                  "Class Time",
                  `${formatTime(selectedRecord.startTime)} - ${formatTime(
                    selectedRecord.endTime
                  )} (PKT)`,
                ],
                ["Status", selectedRecord.status],
                [
                  "Daily Lesson / Topic",
                  selectedRecord.lessonTopic || "Not recorded",
                ],
              ].map(([label, value]) => (
                <div
                  key={String(label)}
                  className="flex justify-between gap-4 border-b pb-2.5"
                >
                  <span className="text-sm text-slate-500">{label}</span>
                  <span className="text-sm font-semibold text-slate-800 text-right">
                    {value}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-6 border-t flex justify-end">
              <button
                onClick={() => setSelectedRecord(null)}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium cursor-pointer"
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

export default Attendance;