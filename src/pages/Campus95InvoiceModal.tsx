import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";

export type StudentOption = {
  id: string; // e.g. STD-180017 / STU-001
  databaseId: number;
  name: string;
  email?: string;
  course_class?: string; // comma-separated enrolled course titles
};

export type CourseOption = {
  id: number;
  title: string;
  fee: number | string;
  status?: string;
};

type SelectedCourseItem = {
  course_title: string;
  amount: string;
};

type Props = {
  apiUrl: string;
  onClose: () => void;
  onCreated: () => void;
};

export default function CreateInvoiceModal({
  apiUrl,
  onClose,
  onCreated,
}: Props) {
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedCourses, setSelectedCourses] = useState<SelectedCourseItem[]>(
    []
  );
  const [billingType, setBillingType] = useState("monthly");
  const [currency, setCurrency] = useState("USD");
  const [previousBalance, setPreviousBalance] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    const headers: HeadersInit = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    Promise.all([
      fetch(`${apiUrl}/api/students`, { headers }).then((r) => r.json()),
      fetch(`${apiUrl}/api/admin/courses`, { headers }).then((r) => r.json()),
    ])
      .then(([studentsData, coursesData]) => {
        if (Array.isArray(studentsData)) setStudents(studentsData);
        if (Array.isArray(coursesData)) setCourses(coursesData);
      })
      .catch((err) => {
        console.error("Load error:", err);
        setError("Failed to load students or courses.");
      })
      .finally(() => setLoading(false));
  }, [apiUrl]);

  const selectedStudent = useMemo(
    () =>
      students.find(
        (s) => String(s.databaseId ?? s.id) === String(selectedStudentId)
      ) || null,
    [students, selectedStudentId]
  );

  const enrolledCourseNames = useMemo(() => {
    if (!selectedStudent?.course_class) return [];
    return selectedStudent.course_class
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
  }, [selectedStudent]);

  const handleStudentChange = (studentDbId: string) => {
    setSelectedStudentId(studentDbId);
    setError("");

    const student = students.find(
      (s) => String(s.databaseId ?? s.id) === String(studentDbId)
    );

    if (!student?.course_class) {
      setSelectedCourses([]);
      return;
    }

    const enrolledList = student.course_class
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    const matched: SelectedCourseItem[] = enrolledList
      .map((title) => {
        const found = courses.find(
          (c) => c.title.toLowerCase() === title.toLowerCase()
        );
        if (!found) return null;
        return {
          course_title: found.title,
          amount: Number(found.fee || 0) > 0 ? String(found.fee) : "",
        };
      })
      .filter((item): item is SelectedCourseItem => item !== null);

    setSelectedCourses(matched);
  };

  const toggleCourse = (course: CourseOption) => {
    setSelectedCourses((prev) => {
      const exists = prev.some((c) => c.course_title === course.title);
      if (exists) {
        return prev.filter((c) => c.course_title !== course.title);
      }
      return [
        ...prev,
        {
          course_title: course.title,
          amount: Number(course.fee || 0) > 0 ? String(course.fee) : "",
        },
      ];
    });
  };

  const updateCourseAmount = (courseTitle: string, amount: string) => {
    setSelectedCourses((prev) =>
      prev.map((c) =>
        c.course_title === courseTitle ? { ...c, amount } : c
      )
    );
  };

  const coursesTotal = useMemo(
    () =>
      selectedCourses.reduce(
        (sum, item) => sum + Number(item.amount || 0),
        0
      ),
    [selectedCourses]
  );

  const totalDue = useMemo(
    () =>
      Math.max(
        0,
        coursesTotal + Number(previousBalance || 0) - Number(discount || 0)
      ),
    [coursesTotal, previousBalance, discount]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!selectedStudentId) {
      setError("Please select a student.");
      return;
    }
    if (selectedCourses.length === 0) {
      setError("Please select at least one course.");
      return;
    }
    if (coursesTotal <= 0) {
      setError("Please enter a valid fee amount for selected course(s).");
      return;
    }
    if (!dueDate) {
      setError("Please select a due date.");
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${apiUrl}/api/admin/invoices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          student_id: Number(selectedStudentId),
          billing_type: billingType,
          currency,
          previous_balance: Number(previousBalance || 0),
          discount: Number(discount || 0),
          due_date: dueDate,
          items: selectedCourses.map((c) => ({
            course_title: c.course_title,
            amount: Number(c.amount || 0),
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || "Failed to create invoice.");
        return;
      }

      onCreated();
      onClose();
    } catch (err) {
      console.error("Create invoice failed:", err);
      setError("Network error while creating invoice.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#002855] text-white border-b-2 border-[#f97316]">
          <h2 className="text-lg font-bold">Create New Invoice</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 transition"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-500 text-center py-6">
              Loading students and created courses...
            </p>
          ) : (
            <>
              {/* Student Dropdown */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Student
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => handleStudentChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#002855]"
                >
                  <option value="">Select Student</option>
                  {students.map((s) => (
                    <option
                      key={s.databaseId ?? s.id}
                      value={String(s.databaseId ?? s.id)}
                    >
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>

                {/* Enrolled Courses of Selected Student */}
                {selectedStudent && (
                  <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                    <span className="font-semibold text-[#002855]">
                      Enrolled Courses:
                    </span>
                    {enrolledCourseNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {enrolledCourseNames.map((name) => (
                          <span
                            key={name}
                            className="px-2.5 py-0.5 rounded-full bg-orange-100 text-[#c2410c] font-medium"
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="ml-1.5 text-slate-400">
                        No enrolled courses
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Created Courses Checkboxes */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Select Courses (More than 1 allowed)
                </label>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-52 overflow-y-auto">
                  {courses.length === 0 ? (
                    <p className="p-3 text-xs text-slate-400">
                      No created courses found.
                    </p>
                  ) : (
                    courses.map((course) => {
                      const selectedItem = selectedCourses.find(
                        (c) => c.course_title === course.title
                      );
                      const isChecked = Boolean(selectedItem);

                      return (
                        <div
                          key={course.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-slate-50"
                        >
                          <label className="flex items-center gap-2 cursor-pointer flex-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleCourse(course)}
                              className="rounded border-slate-300 text-[#002855]"
                            />
                            <span className="text-slate-800">
                              {course.title}
                            </span>
                          </label>

                          {isChecked ? (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Fee"
                              value={selectedItem?.amount ?? ""}
                              onChange={(e) =>
                                updateCourseAmount(course.title, e.target.value)
                              }
                              className="w-24 rounded border border-slate-300 px-2 py-1 text-xs text-right"
                            />
                          ) : (
                            <span className="text-xs text-slate-400">
                              {Number(course.fee || 0) > 0
                                ? `${currency} ${course.fee}`
                                : "-"}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Billing Type & Currency */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Billing Type
                  </label>
                  <select
                    value={billingType}
                    onChange={(e) => setBillingType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="one-time">One-Time</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                    <option value="CAD">CAD</option>
                    <option value="AUD">AUD</option>
                    <option value="EUR">EUR</option>
                    <option value="PKR">PKR</option>
                  </select>
                </div>
              </div>

              {/* Previous Balance & Discount */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Previous Balance
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={previousBalance}
                    onChange={(e) => setPreviousBalance(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Discount
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Due Date */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {/* Total Preview */}
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-sm">
                <span className="font-semibold text-[#002855]">Total Due</span>
                <span className="font-bold text-slate-900">
                  {currency} {totalDue.toFixed(2)}
                </span>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#002855] text-white text-sm font-semibold hover:bg-[#001d3d] disabled:opacity-60"
                >
                  {submitting ? "Creating..." : "Create Invoice"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}