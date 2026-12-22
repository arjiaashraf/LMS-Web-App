import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Campus95PortalLayout from "../layouts/Campus95PortalLayout";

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
import AdminWhatsAppLogs from "./pages/AdminWhatsAppLogs";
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

const ADMIN_NAV = [
  { label: "Dashboard", to: "/admin-dashboard" },
  { label: "Students", to: "/students" },
  { label: "Courses", to: "/courses" },
  { label: "Payments", to: "/admin-payments" },
  { label: "WhatsApp Logs", to: "/admin/whatsapp" },
  { label: "Reports", to: "/reports" },
];

const INSTRUCTOR_NAV = [
  { label: "Dashboard", to: "/instructor-dashboard" },
  { label: "Attendance", to: "/teacher-attendance" },
  { label: "Exams", to: "/instructor/exams" },
];

const STUDENT_NAV = [
  { label: "Dashboard", to: "/student-dashboard" },
  { label: "Courses", to: "/student-courses" },
  { label: "Assignments", to: "/student-assignments" },
  { label: "Classes", to: "/student-classes" },
  { label: "Payments", to: "/student-payments" },
];

function PortalRoute({
  title,
  navItems,
  chrome = true,
  children,
}: {
  title: string;
  navItems: { label: string; to: string }[];
  chrome?: boolean;
  children: ReactNode;
}) {
  return (
    <Campus95PortalLayout title={title} navItems={navItems} showChrome={chrome}>
      {children}
    </Campus95PortalLayout>
  );
}

// ================= MAIN APP =================

function App() {
  return (
    <div className="c95-theme-scope min-h-screen">
      <BrowserRouter>
        <Routes>
          {/* ========== PUBLIC / AUTH ========== */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/verify-email"
            element={
              <PortalRoute title="Verify Email" navItems={STUDENT_NAV}>
                <VerifyEmail />
              </PortalRoute>
            }
          />

          {/* ========== ADMIN ROUTES ========== */}
          <Route
            path="/admin-dashboard"
            element={
              <PortalRoute title="Admin Dashboard" navItems={ADMIN_NAV} chrome={false}>
                <AdminDashboard />
              </PortalRoute>
            }
          />
          <Route
            path="/students"
            element={
              <PortalRoute title="Students" navItems={ADMIN_NAV}>
                <Students />
              </PortalRoute>
            }
          />
          <Route
            path="/courses"
            element={
              <PortalRoute title="Courses" navItems={ADMIN_NAV}>
                <Courses />
              </PortalRoute>
            }
          />
          <Route
            path="/teachers"
            element={
              <PortalRoute title="Teachers" navItems={ADMIN_NAV}>
                <Teachers />
              </PortalRoute>
            }
          />
          <Route
            path="/assignments"
            element={
              <PortalRoute title="Assignments" navItems={ADMIN_NAV}>
                <Assignments />
              </PortalRoute>
            }
          />
          <Route
            path="/attendance"
            element={
              <PortalRoute title="Attendance" navItems={ADMIN_NAV}>
                <Attendance />
              </PortalRoute>
            }
          />
          <Route
            path="/exams"
            element={
              <PortalRoute title="Exams & Results" navItems={ADMIN_NAV}>
                <AdminExams />
              </PortalRoute>
            }
          />
          <Route
            path="/announcements"
            element={
              <PortalRoute title="Online Classes" navItems={ADMIN_NAV}>
                <OnlineClasses />
              </PortalRoute>
            }
          />
          <Route
            path="/admin/whatsapp"
            element={
              <PortalRoute title="WhatsApp Logs" navItems={ADMIN_NAV}>
                <AdminWhatsAppLogs />
              </PortalRoute>
            }
          />
          <Route
            path="/admin/complaints"
            element={
              <PortalRoute title="Complaints" navItems={ADMIN_NAV}>
                <AdminComplaints />
              </PortalRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <PortalRoute title="Reports" navItems={ADMIN_NAV}>
                <Reports />
              </PortalRoute>
            }
          />
          <Route
            path="/admin-payments"
            element={
              <PortalRoute title="Payments & Invoices" navItems={ADMIN_NAV}>
                <AdminPayments />
              </PortalRoute>
            }
          />

          {/* ========== INSTRUCTOR ROUTES ========== */}
          <Route
            path="/instructor-dashboard"
            element={
              <PortalRoute title="Instructor Dashboard" navItems={INSTRUCTOR_NAV} chrome={false}>
                <InstructorDashboard />
              </PortalRoute>
            }
          />
          <Route
            path="/teacher-attendance"
            element={
              <PortalRoute title="Attendance" navItems={INSTRUCTOR_NAV}>
                <InstructorAttendance />
              </PortalRoute>
            }
          />
          <Route
            path="/instructor/exams"
            element={
              <PortalRoute title="Exams" navItems={INSTRUCTOR_NAV}>
                <InstructorExams />
              </PortalRoute>
            }
          />
          <Route
            path="/instructor/exams/:examId/submissions"
            element={
              <PortalRoute title="Exam Submissions" navItems={INSTRUCTOR_NAV}>
                <InstructorExamReview />
              </PortalRoute>
            }
          />
          <Route
            path="/instructor/exams/:examId/extensions"
            element={
              <PortalRoute title="Exam Extensions" navItems={INSTRUCTOR_NAV}>
                <InstructorExamExtensions />
              </PortalRoute>
            }
          />

          {/* ========== STUDENT & INSTRUCTOR COMPLAINTS ========== */}
          <Route
            path="/submit-complaint"
            element={
              <PortalRoute title="Submit Complaint" navItems={STUDENT_NAV}>
                <SubmitComplaint />
              </PortalRoute>
            }
          />

          {/* ========== STUDENT ROUTES ========== */}
          <Route
            path="/student-dashboard"
            element={
              <PortalRoute title="Student Dashboard" navItems={STUDENT_NAV} chrome={false}>
                <StudentDashboard />
              </PortalRoute>
            }
          />
          <Route
            path="/student-courses"
            element={
              <PortalRoute title="My Courses" navItems={STUDENT_NAV}>
                <StudentCourses />
              </PortalRoute>
            }
          />
          <Route
            path="/student-assignments"
            element={
              <PortalRoute title="Assignments" navItems={STUDENT_NAV}>
                <StudentAssignments />
              </PortalRoute>
            }
          />
          <Route
            path="/student-classes"
            element={
              <PortalRoute title="Online Classes" navItems={STUDENT_NAV}>
                <StudentOnlineClasses />
              </PortalRoute>
            }
          />
          <Route
            path="/student-attendance"
            element={
              <PortalRoute title="Attendance" navItems={STUDENT_NAV}>
                <StudentAttendance />
              </PortalRoute>
            }
          />
          <Route
            path="/student-results"
            element={
              <PortalRoute title="Results" navItems={STUDENT_NAV}>
                <StudentResults />
              </PortalRoute>
            }
          />
          <Route
            path="/student-announcements"
            element={
              <PortalRoute title="Announcements" navItems={STUDENT_NAV}>
                <StudentAnnouncements />
              </PortalRoute>
            }
          />
          <Route
            path="/student-profile"
            element={
              <PortalRoute title="Student Profile" navItems={STUDENT_NAV}>
                <StudentProfile />
              </PortalRoute>
            }
          />
          <Route
            path="/student/exam-attempt/:attemptId"
            element={
              <PortalRoute title="Exam Attempt" navItems={STUDENT_NAV}>
                <StudentExamAttempt />
              </PortalRoute>
            }
          />
          <Route
            path="/student-payments"
            element={
              <PortalRoute title="Payments & Invoices" navItems={STUDENT_NAV}>
                <StudentPayments />
              </PortalRoute>
            }
          />

          {/* ========== FALLBACK ROUTE ========== */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;