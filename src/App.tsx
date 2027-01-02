import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Campus95PortalLayout from "../layouts/Campus95PortalLayout";
import Seo from "./site/Seo";

// ================= ADMIN PAGES =================

const AdminDashboard = lazy(() => import("./dashboard/AdminDashboard"));
const Students = lazy(() => import("./pages/Students"));
const Courses = lazy(() => import("./pages/Courses"));
const Teachers = lazy(() => import("./pages/Teachers"));
const Assignments = lazy(() => import("./pages/Assignments"));
const Attendance = lazy(() => import("./pages/Attendance"));
const AdminExams = lazy(() => import("./pages/AdminExams"));
const OnlineClasses = lazy(() => import("./pages/OnlineClass"));
const Reports = lazy(() => import("./pages/Reports"));
const AdminComplaints = lazy(() => import("./pages/AdminComplaints"));
const AdminWhatsAppLogs = lazy(() => import("./pages/AdminWhatsAppLogs"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const AdminPayments = lazy(() => import("./pages/AdminPayments"));
const StudentPayments = lazy(() => import("./pages/StudentPayments"));

// ================= NAYI FEATURES =================

const PublicHome = lazy(() => import("./features/PublicHome"));
const TrialStudents = lazy(() => import("./features/TrialStudents"));
const Timetable = lazy(() => import("./features/Timetable"));
const StudyMaterial = lazy(() => import("./features/StudyMaterial"));
const Certificates = lazy(() => import("./features/Certificates"));
const Progress = lazy(() => import("./features/Progress"));
const Home = lazy(() => import("./site/Home"));
const CourseList = lazy(() => import("./site/CoursePages"));
const CourseDetail = lazy(() => import("./site/CoursePages").then((m) => ({ default: m.CourseDetail })));
const Team = lazy(() => import("./site/InfoPages").then((m) => ({ default: m.Team })));
const About = lazy(() => import("./site/InfoPages").then((m) => ({ default: m.About })));
const Contact = lazy(() => import("./site/InfoPages").then((m) => ({ default: m.Contact })));
const HowItWorks = lazy(() => import("./site/MorePages").then((m) => ({ default: m.HowItWorks })));
const Fees = lazy(() => import("./site/MorePages").then((m) => ({ default: m.Fees })));
const Classes = lazy(() => import("./features/Classes"));
const Expenses = lazy(() => import("./features/Expenses"));
const StaffActivity = lazy(() => import("./features/StaffActivity"));

const FEATURE_ROUTES = [
  { path: "/class-schedule", title: "Class Schedule", element: <Classes /> },
  { path: "/expenses", title: "Expenses", element: <Expenses /> },
  { path: "/trial-students", title: "Trial Students", element: <TrialStudents /> },
  { path: "/timetable", title: "Timetable", element: <Timetable /> },
  { path: "/study-material", title: "Study Material", element: <StudyMaterial /> },
  { path: "/certificates", title: "Certificates", element: <Certificates /> },
  { path: "/my-progress", title: "My Progress", element: <Progress /> },
  { path: "/staff", title: "Staff & Activity", element: <StaffActivity /> },
];

// ================= AUTH PAGES =================

import Login from "./pages/Login";
import Register from "./pages/Register";

// ================= INSTRUCTOR PAGES =================

const InstructorDashboard = lazy(() => import("./pages/InstructorDashboard"));
const InstructorAttendance = lazy(() => import("./pages/InstructorAttendance"));
const InstructorExamReview = lazy(() => import("./pages/InstructorExamReview"));
const InstructorExams = lazy(() => import("./pages/InstructorExams"));
const InstructorExamExtensions = lazy(() => import("./pages/InstructorExamExtensions"));

// ================= STUDENT PAGES =================

const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const StudentCourses = lazy(() => import("./pages/StudentCourses"));
const StudentAssignments = lazy(() => import("./pages/StudentAssignments"));
const StudentAttendance = lazy(() => import("./pages/StudentAttendance"));
const StudentResults = lazy(() => import("./pages/StudentResults"));
const StudentAnnouncements = lazy(() => import("./pages/StudentAnnouncements"));
const StudentProfile = lazy(() => import("./pages/StudentProfile"));
const StudentOnlineClasses = lazy(() => import("./pages/StudentOnlineClasses"));
const StudentExamAttempt = lazy(() => import("./pages/StudentExamAttempt"));
const SubmitComplaint = lazy(() => import("./pages/SubmitComplaint"));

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

const PORTAL_HOSTS = new Set(["lms.campus95.com"]);
const isPortalHost =
  typeof window !== "undefined" && PORTAL_HOSTS.has(window.location.hostname);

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
      <Suspense fallback={<p className="py-10 text-center text-slate-500">Loading...</p>}>
        {children}
      </Suspense>
    </Campus95PortalLayout>
  );
}

// ================= MAIN APP =================

function App() {
  return (
    <div className="c95-theme-scope min-h-screen">
      <BrowserRouter>
        <Seo />
        <Routes>
          {/* ========== PUBLIC / AUTH ========== */}
          {[
            ["/", <Home />],
            ["/our-courses", <CourseList />],
            ["/our-courses/:id", <CourseDetail />],
            ["/our-team", <Team />],
            ["/about-us", <About />],
            ["/contact-us", <Contact />],
            ["/how-it-works", <HowItWorks />],
            ["/fees", <Fees />],
          ].map(([path, page]) => (
            <Route
              key={path as string}
              path={path as string}
              element={
                isPortalHost ? (
                  <Navigate to="/login" replace />
                ) : (
                  <Suspense fallback={null}>{page}</Suspense>
                )
              }
            />
          ))}
          <Route
            path="/trial"
            element={
              isPortalHost ? (
                <Navigate to="/login" replace />
              ) : (
                <Suspense fallback={null}>
                  <PublicHome />
                </Suspense>
              )
            }
          />
          {FEATURE_ROUTES.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={
                <PortalRoute title={route.title} navItems={ADMIN_NAV}>
                  {route.element}
                </PortalRoute>
              }
            />
          ))}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/verify-email"
            element={
              <PortalRoute title="Verify Email" navItems={STUDENT_NAV} chrome={false}>
                <VerifyEmail />
              </PortalRoute>
            }
          />

          {/* ========== ADMIN ROUTES ========== */}
          <Route
            path="/admin-dashboard"
            element={
              <PortalRoute title="Admin Dashboard" navItems={ADMIN_NAV}>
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
              <PortalRoute title="Instructor Dashboard" navItems={INSTRUCTOR_NAV}>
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
              <PortalRoute title="Student Dashboard" navItems={STUDENT_NAV}>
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
              <PortalRoute title="Exam Attempt" navItems={STUDENT_NAV} chrome={false}>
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