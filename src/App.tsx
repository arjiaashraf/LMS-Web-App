import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

// ================= ADMIN PAGES =================

import AdminDashboard from "./dashboard/AdminDashboard";
import Students from "./pages/Students";
import Courses from "./pages/Courses";
import Teachers from "./pages/Teachers";
import Assignments from "./pages/Assignments";
import Attendance from "./pages/Attendance";
import AdminExams from "./pages/AdminExams";
import OnlineClasses from "./pages/OnlineClass";
import Reports from "./pages/Reports";
import AdminComplaints from "./pages/AdminComplaints";
import VerifyEmail from "./pages/VerifyEmail";
import AdminPayments from "./pages/AdminPayments";
import StudentPayments from "./pages/StudentPayments";

// ================= AUTH PAGES =================

import Login from "./pages/Login";
import Register from "./pages/Register";

// ================= INSTRUCTOR PAGES =================

import InstructorDashboard from "./pages/InstructorDashboard";
import InstructorAttendance from "./pages/InstructorAttendance";
import InstructorExamReview from "./pages/InstructorExamReview";
import InstructorExams from "./pages/InstructorExams";
import InstructorExamExtensions from "./pages/InstructorExamExtensions";

// ================= STUDENT PAGES =================

import StudentDashboard from "./pages/StudentDashboard";
import StudentCourses from "./pages/StudentCourses";
import StudentAssignments from "./pages/StudentAssignments";
import StudentAttendance from "./pages/StudentAttendance";
import StudentResults from "./pages/StudentResults";
import StudentAnnouncements from "./pages/StudentAnnouncements";
import StudentProfile from "./pages/StudentProfile";
import StudentOnlineClasses from "./pages/StudentOnlineClasses";
import StudentExamAttempt from "./pages/StudentExamAttempt";
import SubmitComplaint from "./pages/SubmitComplaint";

// ================= MAIN APP =================

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* ========== PUBLIC / AUTH ========== */}

        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* ========== ADMIN ROUTES ========== */}

        <Route
          path="/admin-dashboard"
          element={<AdminDashboard />}
        />

        <Route
          path="/students"
          element={<Students />}
        />

        <Route
          path="/courses"
          element={<Courses />}
        />

        <Route
          path="/teachers"
          element={<Teachers />}
        />

        <Route
          path="/assignments"
          element={<Assignments />}
        />

        <Route
          path="/attendance"
          element={<Attendance />}
        />

        {/* ADMIN EXAMS & RESULTS */}

        <Route
          path="/exams"
          element={<AdminExams />}
        />

        {/* ADMIN ONLINE CLASSES */}

        <Route
          path="/announcements"
          element={<OnlineClasses />}
        />

        <Route
          path="/admin/complaints"
          element={<AdminComplaints />}
        />

        <Route path="/reports" element={<Reports />} />

        {/* ========== INSTRUCTOR ROUTES ========== */}

        <Route
          path="/instructor-dashboard"
          element={<InstructorDashboard />}
        />

        <Route
          path="/teacher-attendance"
          element={<InstructorAttendance />}
        />

        <Route
          path="/instructor/exams"
          element={<InstructorExams />}
        />

        <Route
          path="/instructor/exams/:examId/submissions"
          element={<InstructorExamReview />}
        />

        <Route
          path="/instructor/exams/:examId/extensions"
          element={<InstructorExamExtensions />}
        />

        {/* ========== STUDENT & INSTRUCTOR COMPLAINTS ========== */}

        <Route
          path="/submit-complaint"
          element={<SubmitComplaint />}
        />

        {/* ========== STUDENT ROUTES ========== */}

        <Route
          path="/student-dashboard"
          element={<StudentDashboard />}
        />

        <Route
          path="/student-courses"
          element={<StudentCourses />}
        />

        <Route
          path="/student-assignments"
          element={<StudentAssignments />}
        />

        <Route
          path="/student-classes"
          element={<StudentOnlineClasses />}
        />

        <Route
          path="/student-attendance"
          element={<StudentAttendance />}
        />

        <Route
          path="/student-results"
          element={<StudentResults />}
        />

        <Route
          path="/student-announcements"
          element={<StudentAnnouncements />}
        />

        <Route
          path="/student-profile"
          element={<StudentProfile />}
        />

        {/* STUDENT ONLINE EXAM ATTEMPT */}

        <Route
          path="/student/exam-attempt/:attemptId"
          element={<StudentExamAttempt />}
        />

        <Route
          path="/admin-payments"
          element={<AdminPayments />}
        />

        {/* ========== FALLBACK ROUTE ========== */}

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/student-payments"
          element={<StudentPayments />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;