import { useState, useEffect, useMemo } from "react";
import {
  CalendarDays,
  Check,
  X,
  Pause,
  Star,
  ArrowLeft,
  Info,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../services/api";

type AttendanceLessonRecord = {
  id: number;
  fullDate: string;
  dateDay: string;
  dayName: string;
  monthKey: string;
  monthLabel: string;
  status: string;
  lessonTopic: string;
  course: string;
  instructorName?: string;
};

type CourseAttendance = {
  course: string;
  code: string;
  total: number;
  present: number;
  absent: number;
  leave?: number;
  holiday?: number;
  percentage: number;
};

function StudentAttendance() {
  const [records, setRecords] = useState<AttendanceLessonRecord[]>([]);
  const [courses, setCourses] = useState<CourseAttendance[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [appliedMonth, setAppliedMonth] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();
  const studentUser = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    if (!studentUser.id) {
      navigate("/login");
      return;
    }
    fetchStudentAttendance(studentUser.id);
  }, []);

  const fetchStudentAttendance = async (studentId: number) => {
    try {
      const res = await fetch(`/api/student/attendance/${studentId}`);
      const data = await res.json();
      if (res.ok) {
        const fetchedRecords: AttendanceLessonRecord[] = data.records || [];
        setRecords(fetchedRecords);
        setCourses(data.courses || []);

        if (fetchedRecords.length > 0) {
          const latestMonth =
            fetchedRecords[fetchedRecords.length - 1].monthKey;
          setSelectedMonth(latestMonth);
          setAppliedMonth(latestMonth);
        } else {
          const now = new Date();
          const currentKey = `${now.getFullYear()}-${String(
            now.getMonth() + 1
          ).padStart(2, "0")}`;
          setSelectedMonth(currentKey);
          setAppliedMonth(currentKey);
        }
      }
    } catch (err) {
      console.error("Error fetching attendance:", err);
    } finally {
      setLoading(false);
    }
  };

  const monthOptions = useMemo(() => {
    const map = new Map<string, string>();
    records.forEach((r) => {
      if (r.monthKey && !map.has(r.monthKey)) {
        map.set(r.monthKey, r.monthLabel);
      }
    });

    if (map.size === 0) {
      const now = new Date();
      const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
        2,
        "0"
      )}`;
      const label = now.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
      map.set(key, label);
    }

    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [records]);

  const monthlyRecords = useMemo(() => {
    if (!appliedMonth || appliedMonth === "ALL") return records;
    return records.filter((r) => r.monthKey === appliedMonth);
  }, [records, appliedMonth]);

  const summary = useMemo(() => {
    const present = monthlyRecords.filter(
      (r) => r.status === "Present"
    ).length;
    const absent = monthlyRecords.filter((r) => r.status === "Absent").length;
    const leave = monthlyRecords.filter(
      (r) => r.status === "Leave" || r.status === "Excused"
    ).length;
    const holiday = monthlyRecords.filter(
      (r) => r.status === "Holiday"
    ).length;

    const workingDays = present + absent + leave;
    const percentage =
      workingDays > 0 ? Math.round((present / workingDays) * 100) : 0;

    return { present, absent, leave, holiday, percentage };
  }, [monthlyRecords]);

  const activeMonthLabel =
    appliedMonth === "ALL"
      ? "All Months"
      : monthOptions.find((m) => m.key === appliedMonth)?.label || appliedMonth;

  const handleExportExcel = () => {
    const headers = [
      "Date",
      "Day",
      "Course",
      "Attendance",
      "Daily Lesson / Topic",
    ];
    const rows = monthlyRecords.map((r) => [
      r.fullDate,
      r.dayName,
      r.course,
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
    link.setAttribute(
      "download",
      `Attendance_Lessons_${activeMonthLabel.replace(/\s+/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    window.print();
  };

  const renderStatusBadge = (status: string) => {
    if (status === "Present") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-emerald-700 text-sm">
          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center">
            <Check size={12} strokeWidth={3} />
          </span>
          Present
        </span>
      );
    }
    if (status === "Absent") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-red-600 text-sm">
          <span className="w-5 h-5 rounded-full bg-red-500 text-white inline-flex items-center justify-center">
            <X size={12} strokeWidth={3} />
          </span>
          Absent
        </span>
      );
    }
    if (status === "Leave" || status === "Excused") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-amber-600 text-sm">
          <span className="w-5 h-5 rounded-full bg-amber-400 text-white inline-flex items-center justify-center">
            <Pause size={11} strokeWidth={3} />
          </span>
          Leave
        </span>
      );
    }
    if (status === "Holiday") {
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-indigo-600 text-sm">
          <span className="w-5 h-5 rounded-full bg-indigo-500 text-white inline-flex items-center justify-center">
            <Star size={11} fill="currentColor" />
          </span>
          Holiday
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-2 font-semibold text-slate-700 text-sm">
        {status}
      </span>
    );
  };

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (summary.percentage / 100) * circumference;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-slate-600 font-medium">
          Loading attendance &amp; lessons...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* TOP BAR */}
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Link
            to="/student-dashboard"
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
            title="Back to Dashboard"
          >
            <ArrowLeft size={20} />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CalendarDays size={20} />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
              Monthly Attendance &amp; Lessons
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold text-slate-800">
              {studentUser.name || "Student"}
            </p>
            <p className="text-xs text-slate-500">Student</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold">
            {studentUser.name
              ? studentUser.name.substring(0, 2).toUpperCase()
              : "ST"}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6 space-y-6">
          {/* MONTH FILTER ROW */}
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <label className="text-sm font-semibold text-slate-700">
              Select Month:
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="border border-slate-300 rounded-lg px-4 py-2 text-sm font-medium text-slate-700 bg-white outline-none focus:border-emerald-600 min-w-44"
            >
              {monthOptions.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
              <option value="ALL">All Months</option>
            </select>
            <button
              onClick={() => setAppliedMonth(selectedMonth)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-5 py-2 rounded-lg transition shadow-sm cursor-pointer"
            >
              View Report
            </button>
          </div>

          {/* SUMMARY CARDS + DONUT PERCENTAGE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
            {/* Present */}
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-4 flex items-center gap-3.5">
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

            {/* Absent */}
            <div className="rounded-xl bg-red-50/70 border border-red-100 p-4 flex items-center gap-3.5">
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

            {/* Leave */}
            <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-4 flex items-center gap-3.5">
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

            {/* Holiday */}
            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-4 flex items-center gap-3.5">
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

            {/* Attendance Percentage Donut */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-col items-center justify-center">
              <p className="text-xs font-bold text-slate-700 mb-1">
                Attendance Percentage
              </p>
              <div className="relative w-20 h-20 flex items-center justify-center">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 84 84">
                  <circle
                    cx="42"
                    cy="42"
                    r={radius}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="8"
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r={radius}
                    fill="none"
                    stroke="#16a34a"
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

          {/* MONTHLY ATTENDANCE & LESSONS TABLE */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-emerald-700 text-white text-sm">
                    <th className="px-5 py-3.5 font-semibold w-24">Date</th>
                    <th className="px-5 py-3.5 font-semibold w-36">Day</th>
                    <th className="px-5 py-3.5 font-semibold w-40">
                      Attendance
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Daily Lesson / Topic
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {monthlyRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-6 py-10 text-center text-slate-500"
                      >
                        No attendance or lesson records found for{" "}
                        {activeMonthLabel}.
                      </td>
                    </tr>
                  ) : (
                    monthlyRecords.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/90">
                        <td className="px-5 py-3.5 font-semibold text-slate-800">
                          {row.dateDay}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-700">
                          {row.dayName}
                        </td>
                        <td className="px-5 py-3.5">
                          {renderStatusBadge(row.status)}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-800">
                          {row.lessonTopic ? (
                            <span>{row.lessonTopic}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* FOOTER NOTE + EXPORT BUTTONS */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <p className="text-xs sm:text-sm text-slate-600 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                <Info size={12} />
              </span>
              <span>
                <strong>Note:</strong> Attendance and lessons are updated by your
                teacher.
              </span>
            </p>

            <div className="flex items-center gap-2.5 print:hidden">
              <button
                onClick={handleExportPDF}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <FileText size={15} className="text-emerald-700" /> Export PDF
              </button>
              <button
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
              >
                <FileSpreadsheet size={15} /> Export Excel
              </button>
            </div>
          </div>
        </div>

        {/* COURSE BREAKDOWN SUMMARY */}
        {courses.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6 print:hidden">
            <h2 className="text-base font-bold text-slate-800 mb-4">
              Course-wise Attendance Summary
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courses.map((c) => (
                <div
                  key={c.code}
                  className="border border-slate-200 rounded-xl p-4 flex items-center justify-between"
                >
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">
                      {c.course}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Present: {c.present} / {c.total} classes
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                    {c.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default StudentAttendance;