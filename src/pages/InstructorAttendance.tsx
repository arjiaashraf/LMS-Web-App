import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../services/api";
import {
  Calendar,
  Clock,
  ArrowLeft,
  Save,
  Users,
  BookOpen,
  FileText,
} from "lucide-react";

type ClassSession = {
  id: number;
  course_id: number;
  course_title: string;
  session_date: string;
  start_time: string;
  end_time: string;
  status: string;
  course_batch_id: number | null;
  lesson_topic?: string | null;
  student_id?: number | null;
  student_name?: string | null;
};

const scheduledMinutes = (session: ClassSession) => {
  const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const length = toMinutes(session.end_time || "") - toMinutes(session.start_time || "");
  return length > 0 ? length : 30;
};

type Student = {
  id: number;
  name: string;
  email: string;
};

type AttendanceStatus = "Present" | "Absent" | "Leave" | "Holiday";

interface InstructorAttendanceProps {
  onBack?: () => void;
}

function InstructorAttendance({ onBack }: InstructorAttendanceProps) {
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<ClassSession | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<{ [studentId: number]: AttendanceStatus }>({});
  const [sessionLesson, setSessionLesson] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [studentLessons, setStudentLessons] = useState<{ [studentId: number]: string }>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const teacherUser = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    if (!teacherUser.id) {
      navigate("/login");
      return;
    }
    fetchTeacherSessions();
  }, []);

  const fetchTeacherSessions = async () => {
    try {
      const res = await fetch(`/api/teacher/class-schedules/${teacherUser.id}`);
      if (!res.ok) {
        throw new Error("Failed to fetch class sessions");
      }
      const data = await res.json();
      setSessions(data);
    } catch (err) {
      console.error("Error fetching teacher sessions:", err);
    }
  };

  const handleSelectSession = async (session: ClassSession) => {
    setSelectedSession(session);
    setLoading(true);
    setStudents([]);
    setAttendance({});
    setSessionLesson(session.lesson_topic || "");
    setStudentLessons({});

    try {
      if (!session.course_batch_id) {
        alert("This class has no batch assigned.");
        return;
      }

      const studentsRes = await fetch(
        `/api/admin/class-batch-students/${session.course_batch_id}`
      );

      if (!studentsRes.ok) {
        throw new Error("Failed to fetch batch students");
      }

      // 1-on-1 class mein sirf usi class ka student, poora batch nahi.
      const batchStudents: Student[] = await studentsRes.json();
      const studentsData = session.student_id
        ? batchStudents.filter((student) => student.id === session.student_id)
        : batchStudents;

      const attendanceRes = await fetch(`/api/teacher/attendance/${session.id}`);

      let attendanceData: {
        student_id: number;
        status: string;
        lesson_topic?: string;
        actual_minutes?: number | null;
      }[] = [];

      if (attendanceRes.ok) {
        attendanceData = await attendanceRes.json();
      }

      setStudents(studentsData);

      const initialAttendance: { [studentId: number]: AttendanceStatus } = {};
      const initialStudentLessons: { [studentId: number]: string } = {};
      let detectedTopic = session.lesson_topic || "";

      setMinutes(String(attendanceData.find((r) => r.actual_minutes)?.actual_minutes ?? scheduledMinutes(session)));

      studentsData.forEach((student) => {
        const existingRecord = attendanceData.find(
          (record) => record.student_id === student.id
        );

        const rawStatus = existingRecord?.status || "Present";
        const normalizedStatus: AttendanceStatus =
          rawStatus === "Absent"
            ? "Absent"
            : rawStatus === "Leave" || rawStatus === "Excused"
            ? "Leave"
            : rawStatus === "Holiday"
            ? "Holiday"
            : "Present";

        initialAttendance[student.id] = normalizedStatus;

        if (existingRecord?.lesson_topic) {
          initialStudentLessons[student.id] = existingRecord.lesson_topic;
          if (!detectedTopic) {
            detectedTopic = existingRecord.lesson_topic;
          }
        } else {
          initialStudentLessons[student.id] = "";
        }
      });

      setSessionLesson(detectedTopic);
      setStudentLessons(initialStudentLessons);
      setAttendance(initialAttendance);
    } catch (err) {
      console.error("Error loading attendance:", err);
      alert("Failed to load students for this batch.");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (studentId: number, status: AttendanceStatus) => {
    setAttendance((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const handleSubmitAttendance = async () => {
    if (!selectedSession) return;

    const attendanceData = Object.keys(attendance).map((studentId) => {
      const id = Number(studentId);
      const status = attendance[id];
      const specificTopic = (studentLessons[id] || "").trim();
      const finalTopic =
        status === "Present" ? specificTopic || sessionLesson.trim() : specificTopic;

      return {
        student_id: id,
        status,
        lesson_topic: finalTopic,
        actual_minutes: status === "Present" ? Number(minutes) || null : null,
      };
    });

    setSubmitting(true);
    try {
      const res = await fetch("/api/teacher/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_session_id: selectedSession.id,
          teacher_id: teacherUser.id,
          lesson_topic: sessionLesson.trim(),
          attendance_data: attendanceData,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert("Attendance and daily lesson saved successfully!");
        setSelectedSession(null);
        fetchTeacherSessions();
      } else {
        alert(data.message || "Failed to submit attendance.");
      }
    } catch (err) {
      console.error("Error submitting attendance:", err);
      alert("An error occurred while submitting attendance.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* HEADER */}
        <div className="flex items-center justify-between bg-white p-6 rounded-2xl shadow-sm border">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (onBack) onBack();
                else navigate("/instructor-dashboard");
              }}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                Attendance &amp; Daily Lessons
              </h1>
              <p className="text-sm text-slate-500">
                Record student attendance and the daily lesson/topic taught in class
              </p>
            </div>
          </div>
        </div>

        {!selectedSession ? (
          /* SESSIONS LIST */
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4 border">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Calendar size={20} className="text-blue-600" /> Select a Class Session to Mark Attendance
            </h2>

            {sessions.length === 0 ? (
              <p className="text-slate-500 text-center py-10">
                No class sessions assigned to you yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sessions.map((session) => (
                  <div
                    key={`${session.id}-${session.student_id ?? ""}`}
                    className="border border-slate-200 rounded-xl p-5 hover:border-blue-500 transition flex flex-col justify-between space-y-4 bg-slate-50/50"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-700">
                          {session.status}
                        </span>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Clock size={14} /> {session.start_time} - {session.end_time}
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                        <BookOpen size={18} className="text-blue-600" /> {session.course_title}
                      </h3>
                      {session.student_name && (
                        <p className="text-sm font-semibold text-slate-800">Student: {session.student_name}</p>
                      )}
                      <p className="text-xs text-slate-500">
                        Date: {session.session_date.split("T")[0]}
                      </p>
                      {session.lesson_topic && (
                        <p className="text-xs text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-lg border border-blue-100">
                          <strong>Lesson:</strong> {session.lesson_topic}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => handleSelectSession(session)}
                      className="w-full bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Users size={16} /> Mark / Edit Attendance &amp; Lesson
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ATTENDANCE MARKING FORM */
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-6 border">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Mark Attendance: {selectedSession.course_title}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Session Date: {selectedSession.session_date.split("T")[0]} ({selectedSession.start_time} - {selectedSession.end_time})
                </p>
              </div>
              <button
                onClick={() => setSelectedSession(null)}
                className="text-sm text-slate-600 hover:text-slate-900 border px-3 py-1.5 rounded-lg cursor-pointer"
              >
                Back to Sessions
              </button>
            </div>

            {/* DAILY LESSON / TOPIC INPUT */}
            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-2">
              <label className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <FileText size={16} className="text-blue-600" />
                Daily Lesson / Topic Covered Today
              </label>
              <input
                type="text"
                value={sessionLesson}
                onChange={(e) => setSessionLesson(e.target.value)}
                placeholder="e.g., Noorani Qaida - Lesson 5 or Surah Al-Fatiha"
                className="w-full bg-white border border-slate-300 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <p className="text-xs text-slate-500">
                This topic will appear automatically on the Student &amp; Admin Attendance report for all Present students (or customize per student below).
              </p>
            </div>

            <label className="block max-w-xs text-sm font-semibold text-slate-800">
              Class duration (minutes)
              <input
                type="number"
                min="1"
                max="300"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-4 py-2.5 text-sm font-normal outline-none focus:border-blue-600"
              />
            </label>

            {loading ? (
              <p className="text-center py-10 text-slate-500">Loading enrolled students...</p>
            ) : students.length === 0 ? (
              <p className="text-center py-10 text-slate-500">No students enrolled in this course.</p>
            ) : (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => students.forEach((s) => handleStatusChange(s.id, "Present"))}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Mark all present
                </button>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b text-slate-600 text-sm">
                        <th className="pb-3 font-semibold">Student Name</th>
                        <th className="pb-3 font-semibold text-center">Attendance Status</th>
                        <th className="pb-3 font-semibold">Individual Lesson / Note (Optional)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-700">
                      {students.map((student) => (
                        <tr key={student.id} className="hover:bg-slate-50">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-slate-800">{student.name}</p>
                            <p className="text-xs text-slate-500">{student.email}</p>
                          </td>
                          <td className="py-3">
                            <div className="flex justify-center flex-wrap gap-2">
                              {(["Present", "Absent", "Leave", "Holiday"] as AttendanceStatus[]).map(
                                (status) => {
                                  const isSelected = attendance[student.id] === status;
                                  return (
                                    <button
                                      key={status}
                                      type="button"
                                      onClick={() => handleStatusChange(student.id, status)}
                                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                                        isSelected
                                          ? status === "Present"
                                            ? "bg-emerald-600 text-white shadow-sm"
                                            : status === "Absent"
                                            ? "bg-red-600 text-white shadow-sm"
                                            : status === "Leave"
                                            ? "bg-amber-500 text-white shadow-sm"
                                            : "bg-indigo-600 text-white shadow-sm"
                                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                      }`}
                                    >
                                      {status}
                                    </button>
                                  );
                                }
                              )}
                            </div>
                          </td>
                          <td className="py-3 pl-4">
                            <input
                              type="text"
                              value={studentLessons[student.id] || ""}
                              onChange={(e) =>
                                setStudentLessons((prev) => ({
                                  ...prev,
                                  [student.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                attendance[student.id] === "Present"
                                  ? sessionLesson || "Same as class lesson"
                                  : "—"
                              }
                              className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t">
                  <button
                    onClick={() => setSelectedSession(null)}
                    className="px-4 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmitAttendance}
                    disabled={submitting}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition flex items-center gap-2 shadow-sm cursor-pointer"
                  >
                    <Save size={16} /> {submitting ? "Saving..." : "Save Attendance & Lesson"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default InstructorAttendance;