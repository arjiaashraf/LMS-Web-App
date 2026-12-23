import { useTable } from "../components/useTable";
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  Users,
  ArrowLeft,
  X,
  Save,
  User,
  FileSpreadsheet
} from "lucide-react";
import * as XLSX from "xlsx";
import { apiFetch as fetch } from "../services/api";

type Student = {
  id: string;
  databaseId: number;
  name: string;
  email: string;
  family_name: string;
  age: string;
  grade: string;
  course_class: string;
  whatsapp: string;
  country: string;
  state: string;
  source: string;
  teams_id: string;
  fee: string;
  payment_status: string;
  account_status: string;
  trial_date: string;
  joining_date: string;
  profilePhoto: string;
  status: string;
};

function Students() {
  const [students, setStudents] = useState<Student[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const user = localStorage.getItem("user");
    if (!user) {
      navigate("/login");
    } else {
      fetchStudents();
    }
  }, [navigate]);

  const fetchStudents = async () => {
    try {
      const response = await fetch("/api/students");
      const data = await response.json();
      if (response.ok) {
        setStudents(data);
      } else {
        console.error("Failed to fetch students");
      }
    } catch (error) {
      console.error("Error connecting to server:", error);
    }
  };

  const handleDelete = async (databaseId: number) => {
    const confirmed = window.confirm("Are you sure you want to delete this student?");
    if (confirmed) {
      try {
        const response = await fetch(`/api/admin/delete-user/${databaseId}`, {
          method: "DELETE",
        });
        const data = await response.json();
        if (response.ok) {
          alert(data.message);
          fetchStudents();
        } else {
          alert(data.message || "Failed to delete student.");
        }
      } catch (error) {
        console.error("Error deleting student:", error);
      }
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    try {
      const response = await fetch(`/api/admin/update-student/${selectedStudent.databaseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...selectedStudent,
          student_id: selectedStudent.id,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message);
        setSelectedStudent(null);
        setIsEditing(false);
        fetchStudents();
      } else {
        alert(data.message || "Failed to update student.");
      }
    } catch (error) {
      console.error("Error updating student:", error);
    }
  };

  const filteredStudents = students.filter((student) => {
    const search = searchTerm.toLowerCase();
    return (
      student.id?.toLowerCase().includes(search) ||
      student.name?.toLowerCase().includes(search) ||
      student.email?.toLowerCase().includes(search) ||
      student.course_class?.toLowerCase().includes(search) ||
      student.whatsapp?.toLowerCase().includes(search) ||
      student.teams_id?.toLowerCase().includes(search)
    );
  });

  const handleExportExcel = () => {
    if (filteredStudents.length === 0) {
      alert("No student records available to export.");
      return;
    }

    const excelData = filteredStudents.map((student) => ({
      "Student ID": student.id,
      "Student Name": student.name,
      "Email": student.email,
      "Fee": student.fee || "-",
      "Payment Status": student.payment_status || "Unpaid",
      "Age": student.age || "-",
      "Grade": student.grade || "-",
      "Class / Course": student.course_class || "-",
      "Country": student.country || "-",
      "State": student.state || "-",
      "Family Name": student.family_name || "-",
      "WhatsApp": student.whatsapp || "-",
      "Teams ID": student.teams_id || "-",
      "Source": student.source || "-",
      "Account Status": student.account_status || "Active",
      "Trial Date": student.trial_date || "-",
      "Joining Date": student.joining_date || "-",
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Students");

    worksheet["!cols"] = Object.keys(excelData[0]).map((key) => ({
      wch: Math.max(key.length + 4, 18),
    }));

    const today = new Date().toISOString().split("T")[0];
    XLSX.writeFile(workbook, `Students_List_${today}.xlsx`);
  };

  const totalStudents = students.length;
  const activeStudents = students.filter((student) => student.account_status === "Active").length;

  const studentTable = useTable(filteredStudents, (r) => [Object.values(r)]);

  return (
    <div className="min-h-screen bg-slate-100">
      {/* HEADER */}
      <header className="bg-white border-b px-6 py-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/admin-dashboard"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Students Management</h1>
              <p className="text-sm text-slate-500 mt-1">
                View, update, or remove registered students from database
              </p>
            </div>
          </div>

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet size={18} />
            Export Excel
          </button>
        </div>
      </header>

      {/* MAIN */}
      <main className="p-6 max-w-7xl mx-auto">
        {/* STATISTICS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
          <div className="bg-white rounded-xl p-5 shadow-sm flex items-center gap-4">
            <div className="bg-blue-100 text-blue-600 p-3 rounded-lg">
              <Users size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500">Total Approved Students</p>
              <p className="text-2xl font-bold text-slate-800">{totalStudents}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm flex items-center gap-4">
            <div className="bg-green-100 text-green-600 p-3 rounded-lg">
              <Users size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500">Active Students</p>
              <p className="text-2xl font-bold text-green-600">{activeStudents}</p>
            </div>
          </div>
        </div>

        {/* STUDENT TABLE */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border">
          <div className="p-5 border-b">
            <div className="relative max-w-md">
              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search by name, email, student ID, course, WhatsApp or Teams ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border border-slate-300 rounded-lg pl-10 pr-4 py-2.5 outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {studentTable.bar}
<div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead className="bg-slate-50 border-b text-xs uppercase font-semibold text-slate-600">
                <tr>
                  <th className="p-3.5">Student ID</th>
                  <th className="p-3.5">Student Name</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">Fee</th>
                  <th className="p-3.5">Payment</th>
                  <th className="p-3.5">Age</th>
                  <th className="p-3.5">Grade</th>
                  <th className="p-3.5">Class / Course</th>
                  <th className="p-3.5">Country</th>
                  <th className="p-3.5">State</th>
                  <th className="p-3.5">Family Name</th>
                  <th className="p-3.5">WhatsApp</th>
                  <th className="p-3.5">Teams ID</th>
                  <th className="p-3.5">Source</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Trial Date</th>
                  <th className="p-3.5">Joining Date</th>
                  <th className="p-3.5 text-center sticky right-0 bg-slate-50 shadow-l">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y text-sm">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={18} className="px-6 py-10 text-center text-slate-400">
                      No students found in database.
                    </td>
                  </tr>
                ) : (
                  studentTable.rows.map((student) => (
                    <tr key={student.databaseId} className="hover:bg-slate-50">
                      <td className="p-3.5 font-semibold text-blue-600">{student.id}</td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold overflow-hidden shrink-0">
                            {student.profilePhoto ? (
                              <img src={student.profilePhoto} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <User size={16} />
                            )}
                          </div>
                          <p className="font-semibold text-slate-800">{student.name}</p>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-700">{student.email || "-"}</td>
                      <td className="p-3.5 font-medium text-slate-700">{student.fee || "-"}</td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                            student.payment_status === "Paid"
                              ? "bg-green-100 text-green-700"
                              : student.payment_status === "Pending" || student.payment_status === "Pending Verification"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {student.payment_status || "Unpaid"}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-700">{student.age || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.grade || "-"}</td>
                      <td className="p-3.5 font-medium text-slate-700">{student.course_class || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.country || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.state || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.family_name || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.whatsapp || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.teams_id || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.source || "-"}</td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                            student.account_status === "Active"
                              ? "bg-green-100 text-green-700"
                              : student.account_status === "Trial"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {student.account_status || "Active"}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-700">{student.trial_date || "-"}</td>
                      <td className="p-3.5 text-slate-700">{student.joining_date || "-"}</td>
                      <td className="p-3.5 sticky right-0 bg-white">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedStudent(student);
                              setIsEditing(false);
                            }}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                            title="View Full Details"
                          >
                            <Eye size={17} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedStudent(student);
                              setIsEditing(true);
                            }}
                            className="p-1.5 rounded-lg text-green-600 hover:bg-green-50"
                            title="Edit Student"
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            onClick={() => handleDelete(student.databaseId)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                            title="Delete Student"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* VIEW / EDIT MODAL */}
        {selectedStudent && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto shadow-xl">
              <div className="flex items-center justify-between border-b pb-4 mb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">
                    {isEditing ? "Edit Student Details" : "Student Full Profile"}
                  </h2>
                  <p className="text-xs text-blue-600 font-semibold">Student ID: {selectedStudent.id}</p>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X size={20} />
                </button>
              </div>

              {isEditing ? (
                <form onSubmit={handleUpdate} className="space-y-5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-700 mb-3">Student Profile Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Student Name</label>
                        <input
                          type="text"
                          value={selectedStudent.name}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, name: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Family Name</label>
                        <input
                          type="text"
                          value={selectedStudent.family_name}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, family_name: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Age</label>
                        <input
                          type="text"
                          value={selectedStudent.age}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, age: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Grade</label>
                        <input
                          type="text"
                          value={selectedStudent.grade}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, grade: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Course / Class</label>
                        <input
                          type="text"
                          value={selectedStudent.course_class}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, course_class: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">WhatsApp</label>
                        <input
                          type="text"
                          value={selectedStudent.whatsapp}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, whatsapp: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Country</label>
                        <input
                          type="text"
                          value={selectedStudent.country}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, country: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">State</label>
                        <input
                          type="text"
                          value={selectedStudent.state}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, state: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Source</label>
                        <input
                          type="text"
                          value={selectedStudent.source}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, source: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* ADMIN-ONLY EDITABLE FIELDS */}
                  <div className="pt-4 border-t">
                    <h3 className="text-sm font-bold text-blue-700 mb-3">Admin Controls (Hidden from Student)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Student ID <span className="text-slate-400">(Editable for old students)</span>
                        </label>
                        <input
                          type="text"
                          value={selectedStudent.id}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, id: e.target.value })}
                          placeholder="e.g. STD-0001"
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Teams ID</label>
                        <input
                          type="text"
                          value={selectedStudent.teams_id}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, teams_id: e.target.value })}
                          placeholder="Enter Microsoft Teams ID"
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Fee Amount</label>
                        <input
                          type="text"
                          value={selectedStudent.fee}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, fee: e.target.value })}
                          placeholder="e.g. 35 USD"
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Payment Status</label>
                        <select
                          value={selectedStudent.payment_status}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, payment_status: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="Paid">Paid</option>
                          <option value="Unpaid">Unpaid</option>
                          <option value="Pending">Pending</option>
                          <option value="Pending Verification">Pending Verification</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Account Status</label>
                        <select
                          value={selectedStudent.account_status}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, account_status: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="Active">Active</option>
                          <option value="Trial">Trial</option>
                          <option value="Inactive">Inactive</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Trial Date</label>
                        <input
                          type="text"
                          value={selectedStudent.trial_date}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, trial_date: e.target.value })}
                          placeholder="e.g. 26 August 2026"
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Joining Date</label>
                        <input
                          type="text"
                          value={selectedStudent.joining_date}
                          onChange={(e) => setSelectedStudent({ ...selectedStudent, joining_date: e.target.value })}
                          placeholder="e.g. 1st September 2026"
                          className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium"
                    >
                      <Save size={16} /> Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-lg border">
                    <div className="w-16 h-16 rounded-full bg-blue-600 text-white flex items-center justify-center text-2xl font-bold overflow-hidden">
                      {selectedStudent.profilePhoto ? (
                        <img src={selectedStudent.profilePhoto} alt="" className="w-full h-full object-cover" />
                      ) : (
                        selectedStudent.name[0]
                      )}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-800">{selectedStudent.name}</h3>
                      <p className="text-sm text-slate-500">{selectedStudent.email} • {selectedStudent.id}</p>
                      <div className="flex gap-2 mt-1">
                        <span className="px-2.5 py-0.5 text-xs font-semibold bg-green-100 text-green-700 rounded-full">
                          {selectedStudent.account_status || "Active"}
                        </span>
                        <span className="px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-700 rounded-full">
                          Payment: {selectedStudent.payment_status || "Unpaid"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <p className="text-xs text-slate-400">Family Name</p>
                      <p className="font-medium text-slate-700">{selectedStudent.family_name || "Not Provided"}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <p className="text-xs text-slate-400">Age</p>
                      <p className="font-medium text-slate-700">{selectedStudent.age || "Not Provided"}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <p className="text-xs text-slate-400">Grade</p>
                      <p className="font-semibold text-green-600">{selectedStudent.grade || "Not Provided"}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <p className="text-xs text-slate-400">Course / Class</p>
                      <p className="font-medium text-slate-700">{selectedStudent.course_class || "Not Provided"}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <p className="text-xs text-slate-400">WhatsApp</p>
                      <p className="font-medium text-slate-700">{selectedStudent.whatsapp || "Not Provided"}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <p className="text-xs text-slate-400">Country & State</p>
                      <p className="font-medium text-slate-700">
                        {[selectedStudent.state, selectedStudent.country].filter(Boolean).join(", ") || "Not Provided"}
                      </p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <p className="text-xs text-slate-400">Source</p>
                      <p className="font-medium text-slate-700">{selectedStudent.source || "Not Provided"}</p>
                    </div>
                    <div className="bg-blue-50/70 p-3 rounded-lg border border-blue-100">
                      <p className="text-xs text-blue-500">Teams ID (Admin Only)</p>
                      <p className="font-medium text-slate-800">{selectedStudent.teams_id || "Not Set"}</p>
                    </div>
                    <div className="bg-blue-50/70 p-3 rounded-lg border border-blue-100">
                      <p className="text-xs text-blue-500">Fee (Admin Only)</p>
                      <p className="font-semibold text-slate-800">{selectedStudent.fee || "Not Set"}</p>
                    </div>
                    <div className="bg-blue-50/70 p-3 rounded-lg border border-blue-100">
                      <p className="text-xs text-blue-500">Payment Status</p>
                      <p className="font-semibold text-slate-800">{selectedStudent.payment_status || "Unpaid"}</p>
                    </div>
                    <div className="bg-blue-50/70 p-3 rounded-lg border border-blue-100">
                      <p className="text-xs text-blue-500">Trial Date</p>
                      <p className="font-medium text-slate-800">{selectedStudent.trial_date || "Not Set"}</p>
                    </div>
                    <div className="bg-blue-50/70 p-3 rounded-lg border border-blue-100">
                      <p className="text-xs text-blue-500">Joining Date</p>
                      <p className="font-medium text-slate-800">{selectedStudent.joining_date || "Not Set"}</p>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t">
                    <button
                      onClick={() => setIsEditing(true)}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium"
                    >
                      <Pencil size={16} /> Edit Details
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Students;