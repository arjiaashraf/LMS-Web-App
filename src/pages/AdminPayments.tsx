import * as XLSX from "xlsx";
import { download } from "../features/shared";
import { useTable } from "../components/useTable";
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { invoiceMonths } from "./invoiceMonths";
import Campus95InvoiceModal, {
  type InvoiceRecord,
} from "./Campus95InvoiceModal";
import SalarySlipModal from "../SalarySlipModal";
import WhatsAppButton, { type ShareKind } from "../components/WhatsAppButton";
import {
  ArrowLeft,
  Eye,
  X,
  Search,
  Pencil,
  Save,
  DollarSign,
  Users,
  CheckCircle,
  Clock,
  AlertCircle,
  FileText,
  Plus,
  Calendar,
  Wallet,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { apiFetch as fetch } from "../services/api";

type Student = {
  id: string;
  databaseId: number;
  name: string;
  email: string;
  course_class: string;
  fee: string;
  payment_status: string;
  account_status: string;
  country?: string;
};

type CourseOption = {
  id: number;
  title: string;
  defaultFee: number;
};

type PendingEnrollment = {
  id: number;
  student_name: string;
  student_email: string;
  course_title: string;
  timing_days: string;
  start_time: string;
  instructor_name: string;
  payment_proof: string;
  created_at: string;
  payment_method?: string;
  transaction_id?: string;
};

type PaymentSetting = {
  id?: number;
  payment_method: "Bank Transfer" | "JazzCash" | "Easypaisa";
  account_title: string;
  account_number: string;
  bank_name: string;
  iban: string;
  instructions: string;
  is_active: boolean;
};

type TeacherOption = {
  id: string;
  databaseId: number;
  name: string;
  email: string;
};

type PayrollRecord = {
  id: number;
  employee_id?: number | null;
  staff_name: string;
  role_title?: string;
  salary_month: string;
  currency: string;
  base_salary: number | string;
  bonus: number | string;
  deductions: number | string;
  net_salary: number | string;
  payment_date?: string | null;
  status: "Pending" | "Paid";
};

type SalarySlipRecord = {
  id: number;
  slip_number: string;
  teacher_id: number;
  teacher_name?: string;
  teacher_email?: string;
  salary_month: string;
  assigned_students: number;
  rate_per_student: number | string;
  gross_salary: number | string;
  bonus: number | string;
  advance_deduction: number | string;
  fine: number | string;
  net_salary: number | string;
  currency: string;
  status: "Pending" | "Paid" | string;
  payment_method?: string | null;
  transaction_ref?: string | null;
  paid_at?: string | null;
};

type MonthlySummaryData = {
  month: string;
  paidInvoices: {
    id: number;
    invoice_number: string;
    student_name: string;
    course_title: string;
    currency: string;
    total_due: number | string;
    invoice_date?: string;
  }[];
  salaries: PayrollRecord[];
  otherExpenses: {
    id: number;
    category: string;
    description: string;
    amount: number | string;
    currency: string;
    payment_date: string;
  }[];
  revenueByCurrency: Record<string, number>;
  expensesByCurrency: Record<string, number>;
  counts: {
    paidInvoicesCount: number;
    totalSalariesCount: number;
    paidSalariesCount: number;
    otherExpensesCount: number;
  };
};

const paymentMethods: PaymentSetting["payment_method"][] = [
  "Bank Transfer",
  "JazzCash",
  "Easypaisa",
];

const currencies = ["USD", "GBP", "CAD", "AUD", "EUR", "PKR"] as const;

function AdminPayments() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<
    | "invoices"
    | "student-fees"
    | "verification"
    | "salaries"
    | "summary"
    | "settings"
  >("invoices");

  const [students, setStudents] = useState<Student[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(
    null
  );

  // Create Invoice modal
  const [showCreateInvoice, setShowCreateInvoice] = useState(false);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [availableCourses, setAvailableCourses] = useState<CourseOption[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<Record<string, number>>(
    {}
  );
  const [invoiceForm, setInvoiceForm] = useState({
    student_id: "",
    billing_type: "monthly",
    currency: "USD",
    previous_balance: "0",
    discount: "0",
    due_date: "",
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [savingFee, setSavingFee] = useState(false);

  const [pendingEnrollments, setPendingEnrollments] = useState<
    PendingEnrollment[]
  >([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSetting[]>([]);
  const [savingMethod, setSavingMethod] = useState<string | null>(null);

  // Teacher Salaries, Salary Slips & Monthly Summary state
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [payroll, setPayroll] = useState<PayrollRecord[]>([]);
  const [salarySlips, setSalarySlips] = useState<SalarySlipRecord[]>([]);
  const [selectedSalarySlip, setSelectedSalarySlip] =
    useState<SalarySlipRecord | null>(null);
  const [generatingSlip, setGeneratingSlip] = useState(false);
  const [payingSlipId, setPayingSlipId] = useState<number | null>(null);
  const [slipForm, setSlipForm] = useState({
    teacher_id: "",
    salary_month: new Date().toISOString().slice(0, 7),
    assigned_students: "0",
    rate_per_student: "0",
    bonus: "0",
    advance_deduction: "0",
    fine: "0",
    currency: "PKR",
    notes: "",
  });

  const [summaryMonth, setSummaryMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [monthlySummary, setMonthlySummary] =
    useState<MonthlySummaryData | null>(null);
  const [savingSalary, setSavingSalary] = useState(false);
  const [salaryForm, setSalaryForm] = useState({
    employee_id: "",
    staff_name: "",
    role_title: "Instructor",
    salary_month: new Date().toISOString().slice(0, 7),
    currency: "PKR",
    base_salary: "",
    bonus: "0",
    deductions: "0",
    status: "Paid" as "Paid" | "Pending",
  });

  const [receiptEnrollmentId, setReceiptEnrollmentId] = useState<number | null>(
    null
  );
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptType, setReceiptType] = useState("");
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState("");

  const [pageError, setPageError] = useState("");

  useEffect(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      if (
        user.role !== "admin" ||
        typeof user.token !== "string" ||
        !user.token
      ) {
        navigate("/login", { replace: true });
        return;
      }
      void fetchAll();
    } catch {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  const fetchMonthlySummary = async (month: string) => {
    try {
      const res = await fetch(`/api/admin/monthly-summary?month=${month}`);
      if (res.ok) {
        const data = await res.json();
        setMonthlySummary(data);
      }
    } catch (err) {
      console.error("Monthly summary fetch error:", err);
    }
  };

  useEffect(() => {
    void fetchMonthlySummary(summaryMonth);
  }, [summaryMonth]);

  const fetchAll = async () => {
    try {
      setPageError("");
      const [
        resStudents,
        resInvoices,
        resPayments,
        resSettings,
        resTeachers,
        resPayroll,
        resCourses,
        resSlips,
      ] = await Promise.all([
        fetch("/api/students"),
        fetch("/api/admin/invoices"),
        fetch("/api/admin/pending-enrollments"),
        fetch("/api/admin/payment-settings"),
        fetch("/api/teachers"),
        fetch("/api/admin/payroll"),
        fetch("/api/admin/courses"),
        fetch("/api/admin/salary-slips"),
      ]);

      const [
        dataStudents,
        dataInvoices,
        dataPayments,
        dataSettings,
        dataTeachers,
        dataPayroll,
        dataCourses,
        dataSlips,
      ] = await Promise.all([
        resStudents.json(),
        resInvoices.json().catch(() => []),
        resPayments.json(),
        resSettings.json(),
        resTeachers.json().catch(() => []),
        resPayroll.json().catch(() => []),
        resCourses.json().catch(() => []),
        resSlips.json().catch(() => ({ slips: [] })),
      ]);

      if (resStudents.ok && Array.isArray(dataStudents)) {
        setStudents(dataStudents);
      }
      if (resInvoices.ok && Array.isArray(dataInvoices)) {
        setInvoices(dataInvoices);
      }
      if (resPayments.ok && Array.isArray(dataPayments)) {
        setPendingEnrollments(dataPayments);
      }
      if (resSettings.ok && Array.isArray(dataSettings)) {
        setPaymentSettings(
          dataSettings.map((item: PaymentSetting) => ({
            ...item,
            bank_name: item.bank_name || "",
            iban: item.iban || "",
            instructions: item.instructions || "",
            is_active: Boolean(item.is_active),
          }))
        );
      }
      if (resTeachers.ok && Array.isArray(dataTeachers)) {
        setTeachers(dataTeachers);
      }
      if (resPayroll.ok && Array.isArray(dataPayroll)) {
        setPayroll(dataPayroll);
      }
      if (resSlips.ok && Array.isArray(dataSlips?.slips)) {
        setSalarySlips(dataSlips.slips);
      }
      if (resCourses.ok && Array.isArray(dataCourses)) {
        setAvailableCourses(
          dataCourses.map(
            (c: { id: number; title: string; fee?: number | string }) => ({
              id: c.id,
              title: c.title,
              defaultFee: Number(c.fee || 0),
            })
          )
        );
      }

      await fetchMonthlySummary(summaryMonth);
    } catch (error) {
      console.error("Error loading payments data:", error);
      setPageError("Unable to load payment data.");
    }
  };

  // ==========================================
  // TEACHER SALARY SLIPS (GENERATE / PAY)
  // ==========================================
  const slipGross =
    Number(slipForm.assigned_students || 0) *
    Number(slipForm.rate_per_student || 0);
  const slipNet =
    slipGross +
    Number(slipForm.bonus || 0) -
    Number(slipForm.advance_deduction || 0) -
    Number(slipForm.fine || 0);

  // Invoice / slip banne ke baad WhatsApp banner
  const [created, setCreated] = useState<{
    kind: ShareKind;
    id: number;
    title: string;
    sent: boolean;
    note: string;
  } | null>(null);

  const announce = (
    kind: ShareKind,
    id: number,
    title: string,
    whatsapp?: { sent?: boolean; reason?: string | null }
  ) => {
    setCreated({
      kind,
      id,
      title,
      sent: Boolean(whatsapp?.sent),
      note: whatsapp?.sent
        ? "The PDF was sent on WhatsApp automatically."
        : `Not sent automatically${whatsapp?.reason ? `: ${whatsapp.reason}` : "."} Use the button to send it.`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleGenerateSalarySlip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generatingSlip) return;
    setGeneratingSlip(true);
    try {
      const res = await fetch("/api/admin/salary-slips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: Number(slipForm.teacher_id),
          salary_month: slipForm.salary_month,
          assigned_students: Number(slipForm.assigned_students || 0),
          rate_per_student: Number(slipForm.rate_per_student || 0),
          bonus: Number(slipForm.bonus || 0),
          advance_deduction: Number(slipForm.advance_deduction || 0),
          fine: Number(slipForm.fine || 0),
          currency: slipForm.currency,
          notes: slipForm.notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Failed to generate salary slip.");
        return;
      }
      announce("salary", data.slip.id, "Salary slip created.", data.whatsapp);
      setSlipForm((prev) => ({
        ...prev,
        assigned_students: "0",
        rate_per_student: "0",
        bonus: "0",
        advance_deduction: "0",
        fine: "0",
        notes: "",
      }));
      await fetchAll();
    } catch {
      alert("Server error while generating salary slip.");
    } finally {
      setGeneratingSlip(false);
    }
  };

  const handlePaySalarySlip = async (slipId: number) => {
    if (payingSlipId !== null) return;
    const payment_method =
      window.prompt(
        "Payment method (e.g. Bank Transfer, JazzCash):",
        "Bank Transfer"
      ) || "Bank Transfer";
    const transaction_ref =
      window.prompt("Transaction reference (optional):", "") || "";

    setPayingSlipId(slipId);
    try {
      const res = await fetch(`/api/admin/salary-slips/${slipId}/pay`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_method, transaction_ref }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Failed to mark slip as paid.");
        return;
      }
      alert(data.message || "Salary slip marked as Paid.");
      await fetchAll();
    } catch {
      alert("Server error while updating salary slip.");
    } finally {
      setPayingSlipId(null);
    }
  };

  // ==========================================
  // TEACHER SALARY ACTIONS (LEGACY PAYROLL)
  // ==========================================
  const handleAddSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salaryForm.staff_name.trim() || !salaryForm.base_salary) {
      alert("Teacher name and base salary are required.");
      return;
    }
    setSavingSalary(true);
    try {
      const res = await fetch("/api/admin/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: salaryForm.employee_id
            ? Number(salaryForm.employee_id)
            : null,
          staff_name: salaryForm.staff_name.trim(),
          role_title: salaryForm.role_title,
          salary_month: salaryForm.salary_month,
          currency: salaryForm.currency,
          base_salary: Number(salaryForm.base_salary),
          bonus: Number(salaryForm.bonus || 0),
          deductions: Number(salaryForm.deductions || 0),
          payment_date:
            salaryForm.status === "Paid"
              ? new Date().toISOString().slice(0, 10)
              : null,
          status: salaryForm.status,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        announce("payroll", data.id, "Salary record saved.", data.whatsapp);
        setSalaryForm({
          ...salaryForm,
          employee_id: "",
          staff_name: "",
          base_salary: "",
          bonus: "0",
          deductions: "0",
        });
        await fetchAll();
      } else {
        alert(data.message || "Failed to save salary.");
      }
    } catch {
      alert("Server error while saving salary.");
    } finally {
      setSavingSalary(false);
    }
  };

  const handleToggleSalaryStatus = async (
    id: number,
    newStatus: "Paid" | "Pending"
  ) => {
    try {
      const res = await fetch(`/api/admin/payroll/${id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        await fetchAll();
      }
    } catch {
      alert("Failed to update salary status.");
    }
  };

  // ==========================================
  // STUDENT ENROLLED COURSES & MULTI-COURSE HELPERS
  // ==========================================
  const selectedStudentObj = students.find(
    (s) => String(s.databaseId) === String(invoiceForm.student_id)
  );

  const enrolledCourseNames = selectedStudentObj?.course_class
    ? selectedStudentObj.course_class
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  const handleStudentSelectChange = (studentId: string) => {
    setInvoiceForm((prev) => ({ ...prev, student_id: studentId }));

    const student = students.find((s) => String(s.databaseId) === studentId);
    if (!student?.course_class) {
      setSelectedCourses({});
      return;
    }

    const enrolledList = student.course_class
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    const preselected: Record<string, number> = {};
    enrolledList.forEach((title) => {
      const match = availableCourses.find(
        (c) => c.title.toLowerCase() === title.toLowerCase()
      );
      if (match) {
        preselected[match.title] = Number(match.defaultFee || 0);
      }
    });

    setSelectedCourses(preselected);
  };

  const toggleCourse = (title: string, defaultFee: number) => {
    setSelectedCourses((prev) => {
      const updated = { ...prev };
      if (updated[title] !== undefined) {
        delete updated[title];
      } else {
        updated[title] = defaultFee;
      }
      return updated;
    });
  };

  const updateCourseFee = (title: string, amount: number) => {
    setSelectedCourses((prev) => ({
      ...prev,
      [title]: Math.max(0, Number.isNaN(amount) ? 0 : amount),
    }));
  };

  const selectedItems = Object.entries(selectedCourses).map(
    ([course_title, amount]) => ({
      course_title,
      amount: Number(amount || 0),
    })
  );
  const [invoiceMonthCount, setInvoiceMonthCount] = useState<1 | 3>(1);
  const [startMonth, setStartMonth] = useState("");
  const monthlyTotal = selectedItems.reduce((sum, item) => sum + item.amount, 0);
  const coursesTotal = monthlyTotal * invoiceMonthCount;
  const selectedMonths = invoiceMonths({ months_count: invoiceMonthCount, period_start: startMonth });
  const prevBalNum = Number(invoiceForm.previous_balance || 0);
  const discountNum = Number(invoiceForm.discount || 0);
  const calculatedTotalDue = Math.max(
    0,
    coursesTotal + prevBalNum - discountNum
  );

  // ==========================================
  // INVOICE ACTIONS
  // ==========================================
  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingInvoice) return;

    if (selectedItems.length === 0) {
      alert("Please select at least one course.");
      return;
    }
    if (coursesTotal <= 0) {
      alert("Total course fee must be greater than 0.");
      return;
    }

    setCreatingInvoice(true);
    try {
      const response = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: Number(invoiceForm.student_id),
          billing_type: invoiceForm.billing_type,
          currency: invoiceForm.currency,
          items: selectedItems, // aik month ki fee; 3 months par server x3 karta hai
          months: invoiceMonthCount,
          start_month: invoiceMonthCount === 3 ? startMonth : undefined,
          course_title: selectedItems.map((i) => i.course_title).join(", "),
          course_fee: coursesTotal,
          previous_balance: prevBalNum,
          discount: discountNum,
          due_date: invoiceForm.due_date,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        announce("invoice", data.id, `Invoice ${data.invoice_number} created.`, data.whatsapp);
        setShowCreateInvoice(false);
        setSelectedCourses({});
        setInvoiceMonthCount(1);
        setStartMonth("");
        setInvoiceForm({
          student_id: "",
          billing_type: "monthly",
          currency: "USD",
          previous_balance: "0",
          discount: "0",
          due_date: "",
        });
        await fetchAll();
      } else {
        alert(data.message || "Failed to create invoice.");
      }
    } catch (error) {
      console.error("Create invoice error:", error);
      alert("Unable to create invoice.");
    } finally {
      setCreatingInvoice(false);
    }
  };

  const handleVerifyInvoice = async (
    invoiceId: number,
    status: "Paid" | "Rejected"
  ) => {
    let rejection_reason = "";
    if (status === "Paid") {
      if (!window.confirm("Approve this payment and mark invoice Paid?")) {
        return;
      }
    } else {
      const reason = window.prompt("Enter rejection reason:");
      if (reason === null) return;
      rejection_reason = reason.trim();
      if (!rejection_reason) {
        alert("Rejection reason is required.");
        return;
      }
    }

    try {
      const response = await fetch(`/api/admin/invoices/${invoiceId}/verify`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, rejection_reason }),
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message || "Invoice updated.");
        await fetchAll();
      } else {
        alert(data.message || "Failed to verify invoice.");
      }
    } catch (error) {
      console.error("Invoice verify error:", error);
      alert("Server error while verifying invoice.");
    }
  };

  const handleExtendDueDate = async (invoiceId: number) => {
    const newDate = window.prompt("Enter new due date (YYYY-MM-DD):");
    if (!newDate) return;
    const reason =
      window.prompt("Reason for extending due date (optional):") || "";
    try {
      const response = await fetch(
        `/api/admin/invoices/${invoiceId}/extend-due`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ due_date: newDate.trim(), reason }),
        }
      );
      const data = await response.json();
      if (response.ok) {
        alert(data.message || "Due date extended.");
        await fetchAll();
      } else {
        alert(data.message || "Could not extend due date.");
      }
    } catch (error) {
      console.error("Extend due error:", error);
      alert("Server error.");
    }
  };

  // ==========================================
  // STUDENT FEE UPDATE
  // ==========================================
  const handleSaveStudentFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || savingFee) return;
    setSavingFee(true);

    try {
      const response = await fetch(
        `/api/admin/update-student/${editingStudent.databaseId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...editingStudent,
            student_id: editingStudent.id,
          }),
        }
      );
      const data = await response.json();
      if (response.ok) {
        alert("Student fee & payment status updated!");
        setEditingStudent(null);
        await fetchAll();
      } else {
        alert(data.message || "Failed to update payment details.");
      }
    } catch (error) {
      console.error("Update student fee error:", error);
      alert("Unable to update payment details.");
    } finally {
      setSavingFee(false);
    }
  };

  // ==========================================
  // PAYMENT VERIFICATION RECEIPT PREVIEW
  // ==========================================
  useEffect(() => {
    if (receiptEnrollmentId === null) {
      setReceiptUrl(null);
      setReceiptType("");
      setReceiptError("");
      setReceiptLoading(false);
      return;
    }

    const controller = new AbortController();
    let objectUrl: string | null = null;

    const loadReceipt = async () => {
      setReceiptLoading(true);
      setReceiptError("");
      setReceiptUrl(null);
      setReceiptType("");

      try {
        const response = await fetch(
          `/api/admin/payment-receipt/${receiptEnrollmentId}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          let errorMessage = "Failed to load payment receipt.";
          try {
            const errorData = await response.json();
            errorMessage = errorData.message || errorMessage;
          } catch {
            // Keep fallback message
          }
          throw new Error(errorMessage);
        }

        const blob = await response.blob();
        if (controller.signal.aborted) return;

        const mimeType = blob.type.split(";")[0].toLowerCase();
        if (
          !["image/jpeg", "image/png", "application/pdf"].includes(mimeType)
        ) {
          throw new Error(
            "Unsupported receipt format. Only JPG, PNG and PDF are allowed."
          );
        }

        objectUrl = URL.createObjectURL(blob);
        setReceiptType(mimeType);
        setReceiptUrl(objectUrl);
      } catch (error) {
        if (controller.signal.aborted) return;
        setReceiptError(
          error instanceof Error
            ? error.message
            : "Unable to display payment receipt."
        );
      } finally {
        if (!controller.signal.aborted) setReceiptLoading(false);
      }
    };

    void loadReceipt();

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [receiptEnrollmentId]);

  const handleVerifyEnrollment = async (
    enrollmentId: number,
    status: "Active" | "Rejected"
  ) => {
    let rejectionReason = "";

    if (status === "Active") {
      if (
        !window.confirm(
          "Have you checked the payment receipt and transaction details?"
        )
      ) {
        return;
      }
    } else {
      const reason = window.prompt(
        "Enter the reason for rejecting this payment:"
      );
      if (reason === null) return;
      rejectionReason = reason.trim();
      if (!rejectionReason) {
        alert("Rejection reason is required.");
        return;
      }
    }

    try {
      const response = await fetch(
        `/api/admin/verify-enrollment/${enrollmentId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            rejection_reason: rejectionReason,
          }),
        }
      );

      const data = await response.json();
      if (response.ok) {
        alert(data.message || "Enrollment updated.");
        setReceiptEnrollmentId(null);
        await fetchAll();
      } else {
        alert(data.message || "Could not update enrollment.");
      }
    } catch (error) {
      console.error("Verification error:", error);
      alert("Server error while verifying enrollment.");
    }
  };

  // ==========================================
  // PAYMENT SETTINGS
  // ==========================================
  const getPaymentSetting = (
    method: PaymentSetting["payment_method"]
  ): PaymentSetting =>
    paymentSettings.find((s) => s.payment_method === method) || {
      payment_method: method,
      account_title: "",
      account_number: "",
      bank_name: "",
      iban: "",
      instructions: "",
      is_active: true,
    };

  const updatePaymentSetting = (
    method: PaymentSetting["payment_method"],
    changes: Partial<PaymentSetting>
  ) => {
    setPaymentSettings((prev) => {
      const existing = prev.find((s) => s.payment_method === method);
      if (existing) {
        return prev.map((s) =>
          s.payment_method === method ? { ...s, ...changes } : s
        );
      }
      return [
        ...prev,
        {
          payment_method: method,
          account_title: "",
          account_number: "",
          bank_name: "",
          iban: "",
          instructions: "",
          is_active: true,
          ...changes,
        },
      ];
    });
  };

  const handleSavePaymentSetting = async (
    method: PaymentSetting["payment_method"]
  ) => {
    const setting = getPaymentSetting(method);
    if (!setting.account_title.trim() || !setting.account_number.trim()) {
      alert("Account title and account number are required.");
      return;
    }

    setSavingMethod(method);
    try {
      const response = await fetch("/api/admin/payment-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setting),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Could not save payment settings.");
      }
      alert(data.message || "Payment settings saved.");
      await fetchAll();
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Failed to save payment settings."
      );
    } finally {
      setSavingMethod(null);
    }
  };

  // ==========================================
  // FILTERS & STATS
  // ==========================================
  const filteredStudents = students.filter((s) => {
    const search = searchTerm.toLowerCase();
    const matchesSearch =
      s.id?.toLowerCase().includes(search) ||
      s.name?.toLowerCase().includes(search) ||
      s.email?.toLowerCase().includes(search) ||
      s.course_class?.toLowerCase().includes(search);

    const status = s.payment_status || "Unpaid";
    const matchesFilter =
      statusFilter === "All" ||
      (statusFilter === "Pending"
        ? status === "Pending" || status === "Pending Verification"
        : status === statusFilter);

    return matchesSearch && matchesFilter;
  });

  const paidCount = students.filter((s) => s.payment_status === "Paid").length;
  const unpaidCount = students.filter(
    (s) => !s.payment_status || s.payment_status === "Unpaid"
  ).length;
  const pendingCount = students.filter(
    (s) =>
      s.payment_status === "Pending" ||
      s.payment_status === "Pending Verification"
  ).length;

  const invoiceTable = useTable(invoices, (r) => [r.invoice_number, r.student_name, r.course_title], (r) => String(r.status));

  const slipTable = useTable(salarySlips, (r) => [r.slip_number, r.teacher_name, r.salary_month], (r) => String(r.status));

  const payrollTable = useTable(payroll, (r) => [r.staff_name, r.salary_month], (r) => String(r.status));

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      {/* HEADER */}
      <header className="flex flex-wrap justify-between items-center gap-4 mb-6 bg-white p-5 rounded-xl shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            to="/admin-dashboard"
            className="p-2 rounded-lg hover:bg-slate-100"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Payments &amp; Fees Management
            </h1>
            <p className="text-sm text-slate-500">
              Manage Campus 95 invoices, student fees, teacher salaries,
              receipts, and payment accounts
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowCreateInvoice(true)}
          className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg font-semibold hover:bg-blue-700 shadow-sm text-sm"
        >
          <Plus size={18} /> Create Invoice
        </button>
      </header>

      {pageError && (
        <div
          role="alert"
          className="mb-5 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700"
        >
          {pageError}
        </div>
      )}

      {created && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4"
        >
          <div>
            <p className="font-semibold text-green-900">{created.title}</p>
            <p className="text-sm text-green-800">{created.note}</p>
          </div>
          <div className="flex items-center gap-2">
            <WhatsAppButton
              kind={created.kind}
              id={created.id}
              label={created.sent ? "Open chat" : "Send on WhatsApp"}
            />
            <button
              type="button"
              onClick={() => setCreated(null)}
              aria-label="Dismiss"
              className="rounded p-1 text-green-800 hover:bg-green-100"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* TABS */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={() => setActiveTab("invoices")}
          className={`px-5 py-2.5 rounded-xl font-semibold transition ${
            activeTab === "invoices"
              ? "bg-blue-600 text-white"
              : "bg-white text-slate-700 border"
          }`}
        >
          Invoices ({invoices.length})
        </button>

        <button
          onClick={() => setActiveTab("student-fees")}
          className={`px-5 py-2.5 rounded-xl font-semibold transition ${
            activeTab === "student-fees"
              ? "bg-blue-600 text-white"
              : "bg-white text-slate-700 border"
          }`}
        >
          Student Fees ({students.length})
        </button>

        <button
          onClick={() => setActiveTab("verification")}
          className={`px-5 py-2.5 rounded-xl font-semibold transition ${
            activeTab === "verification"
              ? "bg-blue-600 text-white"
              : "bg-white text-slate-700 border"
          }`}
        >
          Payment Verification Queue ({pendingEnrollments.length})
        </button>

        <button
          onClick={() => setActiveTab("salaries")}
          className={`px-5 py-2.5 rounded-xl font-semibold transition ${
            activeTab === "salaries"
              ? "bg-blue-600 text-white"
              : "bg-white text-slate-700 border"
          }`}
        >
          Teacher Salaries ({salarySlips.length || payroll.length})
        </button>

        <button
          onClick={() => setActiveTab("summary")}
          className={`px-5 py-2.5 rounded-xl font-semibold transition ${
            activeTab === "summary"
              ? "bg-blue-600 text-white"
              : "bg-white text-slate-700 border"
          }`}
        >
          Monthly Summary
        </button>

        <button
          onClick={() => setActiveTab("settings")}
          className={`px-5 py-2.5 rounded-xl font-semibold transition ${
            activeTab === "settings"
              ? "bg-blue-600 text-white"
              : "bg-white text-slate-700 border"
          }`}
        >
          Payment Settings
        </button>
      </div>

      {/* TAB 0: INVOICES */}
      {activeTab === "invoices" && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <FileText size={20} className="text-blue-600" />
              All Invoices
            </h3>
            <button
              type="button"
              onClick={() => {
                const sheet = XLSX.utils.json_to_sheet(invoices.map((i) => ({
                  Invoice: i.invoice_number, Student: i.student_name, Course: i.course_title,
                  Amount: Number(i.total_due), Currency: i.currency,
                  Months: invoiceMonths(i).join(", "),
                  "Due date": i.status === "Paid" && invoiceMonths(i).length ? "" : i.due_date?.slice(0, 10), Status: i.status,
                })));
                const book = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(book, sheet, "Invoices");
                XLSX.writeFile(book, "invoices.xlsx");
              }}
              className="rounded-lg border px-3 py-1.5 text-sm font-semibold text-[#002855] hover:bg-slate-50"
            >
              Download Excel
            </button>
          </div>

          {invoiceTable.bar}
<div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3.5">Invoice #</th>
                  <th className="p-3.5">Student</th>
                  <th className="p-3.5">Course</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Due Date</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      No invoices yet. Click "Create Invoice" to generate one.
                    </td>
                  </tr>
                ) : (
                  invoiceTable.rows.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-semibold text-blue-600">
                        {inv.invoice_number}
                      </td>
                      <td className="p-3.5">
                        <p className="font-medium text-slate-800">
                          {inv.student_name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {inv.student_code}
                        </p>
                      </td>
                      <td className="p-3.5 text-slate-700">
                        {inv.course_title}
                        {invoiceMonths(inv).length > 0 && (
                          <p className="text-xs font-semibold text-[#c2410c]">3 Months: {invoiceMonths(inv).join(", ")}</p>
                        )}
                      </td>
                      <td className="p-3.5 font-bold text-slate-800">
                        {Number(inv.total_due).toFixed(2)} {inv.currency}
                      </td>
                      <td className="p-3.5 text-slate-600">
                        {inv.status === "Paid" && invoiceMonths(inv).length > 0 ? "—" : inv.due_date?.slice(0, 10)}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                            inv.status === "Paid"
                              ? "bg-green-100 text-green-700"
                              : inv.status === "Pending Verification"
                              ? "bg-amber-100 text-amber-700"
                              : inv.status === "Overdue" ||
                                inv.status === "Rejected"
                              ? "bg-red-100 text-red-700"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setSelectedInvoice(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold"
                          >
                            <Eye size={13} /> View / PDF
                          </button>
                          <WhatsAppButton kind="invoice" id={inv.id} />
                          {inv.status === "Paid" && (
                            <button
                              type="button"
                              onClick={() => void download(`/api/x/receipt/${inv.id}`, `receipt-${inv.id}.pdf`)}
                              className="rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              Receipt
                            </button>
                          )}
                          {inv.status !== "Paid" && inv.due_date && new Date(inv.due_date) < new Date() && (
                            <WhatsAppButton kind="reminder" id={inv.id} label="Reminder" />
                          )}
                          {inv.status !== "Paid" && (
                            <>
                              <button
                                onClick={() =>
                                  handleVerifyInvoice(inv.id, "Paid")
                                }
                                className="px-2.5 py-1 rounded bg-green-600 text-white hover:bg-green-700 text-xs font-semibold"
                              >
                                Mark Paid
                              </button>
                              <button
                                onClick={() => handleExtendDueDate(inv.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs"
                                title="Extend Due Date"
                              >
                                <Calendar size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 1: STUDENT FEES */}
      {activeTab === "student-fees" && (
        <div className="space-y-5">
          {/* STATS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3 border">
              <div className="bg-blue-100 text-blue-600 p-3 rounded-lg">
                <Users size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Students</p>
                <p className="text-xl font-bold text-slate-800">
                  {students.length}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3 border">
              <div className="bg-green-100 text-green-600 p-3 rounded-lg">
                <CheckCircle size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Paid</p>
                <p className="text-xl font-bold text-green-600">{paidCount}</p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3 border">
              <div className="bg-amber-100 text-amber-600 p-3 rounded-lg">
                <Clock size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Pending</p>
                <p className="text-xl font-bold text-amber-600">
                  {pendingCount}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3 border">
              <div className="bg-red-100 text-red-600 p-3 rounded-lg">
                <AlertCircle size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Unpaid</p>
                <p className="text-xl font-bold text-red-600">{unpaidCount}</p>
              </div>
            </div>
          </div>

          {/* SEARCH & FILTER */}
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <div className="p-4 border-b flex flex-wrap gap-3 items-center justify-between">
              <div className="relative max-w-md w-full">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Search by Student ID, name, email or course..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg pl-9 pr-4 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:border-blue-500"
              >
                <option value="All">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending Verification</option>
                <option value="Unpaid">Unpaid</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3.5">Student ID</th>
                    <th className="p-3.5">Student Name</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Course</th>
                    <th className="p-3.5">Fee</th>
                    <th className="p-3.5">Payment Status</th>
                    <th className="p-3.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-slate-400"
                      >
                        No students found.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((student) => (
                      <tr key={student.databaseId} className="hover:bg-slate-50">
                        <td className="p-3.5 font-semibold text-blue-600">
                          {student.id}
                        </td>
                        <td className="p-3.5 font-medium text-slate-800">
                          {student.name}
                        </td>
                        <td className="p-3.5 text-slate-600">{student.email}</td>
                        <td className="p-3.5 text-slate-600">
                          {student.course_class || "-"}
                        </td>
                        <td className="p-3.5 font-semibold text-slate-800">
                          {student.fee || "-"}
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                              student.payment_status === "Paid"
                                ? "bg-green-100 text-green-700"
                                : student.payment_status === "Pending" ||
                                  student.payment_status ===
                                    "Pending Verification"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {student.payment_status || "Unpaid"}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <button
                            onClick={() => setEditingStudent(student)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold"
                          >
                            <Pencil size={14} /> Update Fee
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
      )}

      {/* TAB 2: PAYMENT VERIFICATION QUEUE */}
      {activeTab === "verification" && (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden p-6">
          <h3 className="text-lg font-bold text-slate-800 mb-4">
            Student Batch Enrollments Awaiting Payment Verification
          </h3>

          {pendingEnrollments.length === 0 ? (
            <p className="text-slate-500 py-6 text-center">
              No pending payment verifications.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs text-slate-500 uppercase">
                    <th className="p-3">Student</th>
                    <th className="p-3">Course &amp; Batch Timing</th>
                    <th className="p-3">Assigned Instructor</th>
                    <th className="p-3">Payment Details &amp; Receipt</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingEnrollments.map((enrollment) => (
                    <tr key={enrollment.id} className="border-b text-sm">
                      <td className="p-3 font-medium">
                        {enrollment.student_name}
                        <p className="text-xs text-slate-400">
                          {enrollment.student_email}
                        </p>
                      </td>
                      <td className="p-3">
                        {enrollment.course_title}
                        <p className="text-xs text-purple-600">
                          {enrollment.timing_days} ({enrollment.start_time})
                        </p>
                      </td>
                      <td className="p-3">{enrollment.instructor_name}</td>
                      <td className="p-3 text-xs space-y-1">
                        <p>
                          <strong>Method:</strong>{" "}
                          {enrollment.payment_method || "Not recorded"}
                        </p>
                        <p>
                          <strong>Transaction ID:</strong>{" "}
                          {enrollment.transaction_id || "Not recorded"}
                        </p>
                        <button
                          type="button"
                          onClick={() => setReceiptEnrollmentId(enrollment.id)}
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                        >
                          <Eye size={14} /> View Receipt
                        </button>
                      </td>
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              handleVerifyEnrollment(enrollment.id, "Active")
                            }
                            className="bg-green-600 text-white px-3 py-1 rounded text-xs font-medium hover:bg-green-700"
                          >
                            Verify &amp; Activate
                          </button>
                          <button
                            onClick={() =>
                              handleVerifyEnrollment(enrollment.id, "Rejected")
                            }
                            className="bg-red-600 text-white px-3 py-1 rounded text-xs font-medium hover:bg-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: TEACHER SALARIES & SALARY SLIPS */}
      {activeTab === "salaries" && (
        <div className="space-y-6">
          {/* GENERATE MONTHLY SALARY SLIP */}
          <form
            onSubmit={handleGenerateSalarySlip}
            className="bg-white rounded-xl p-6 shadow-sm border space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Wallet size={20} className="text-[#0b2545]" />
              Generate Monthly Teacher Salary Slip
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Select Teacher
                </label>
                <select
                  required
                  value={slipForm.teacher_id}
                  onChange={(e) =>
                    setSlipForm({ ...slipForm, teacher_id: e.target.value })
                  }
                  className="w-full border rounded-lg p-2.5 bg-white"
                >
                  <option value="">-- Choose Teacher --</option>
                  {teachers.map((t) => (
                    <option key={t.databaseId} value={t.databaseId}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Salary Month
                </label>
                <input
                  type="month"
                  required
                  value={slipForm.salary_month}
                  onChange={(e) =>
                    setSlipForm({ ...slipForm, salary_month: e.target.value })
                  }
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={slipForm.currency}
                  onChange={(e) =>
                    setSlipForm({ ...slipForm, currency: e.target.value })
                  }
                  className="w-full border rounded-lg p-2.5 bg-white"
                >
                  {currencies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Assigned Students
                </label>
                <input
                  type="number"
                  min="0"
                  value={slipForm.assigned_students}
                  onChange={(e) =>
                    setSlipForm({
                      ...slipForm,
                      assigned_students: e.target.value,
                    })
                  }
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Rate per Student
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={slipForm.rate_per_student}
                  onChange={(e) =>
                    setSlipForm({
                      ...slipForm,
                      rate_per_student: e.target.value,
                    })
                  }
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Bonus
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={slipForm.bonus}
                  onChange={(e) =>
                    setSlipForm({ ...slipForm, bonus: e.target.value })
                  }
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Advance Deduction
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={slipForm.advance_deduction}
                  onChange={(e) =>
                    setSlipForm({
                      ...slipForm,
                      advance_deduction: e.target.value,
                    })
                  }
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Fine
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={slipForm.fine}
                  onChange={(e) =>
                    setSlipForm({ ...slipForm, fine: e.target.value })
                  }
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div className="flex items-center rounded-lg bg-slate-50 border px-3 font-semibold text-slate-800">
                Net Preview: {slipForm.currency} {slipNet.toLocaleString()}
              </div>
            </div>

            <button
              type="submit"
              disabled={generatingSlip}
              className="bg-[#0b2545] text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-[#091d36] disabled:opacity-50 text-sm"
            >
              {generatingSlip ? "Generating..." : "Generate & Send Slip"}
            </button>
          </form>

          {/* GENERATED SALARY SLIPS TABLE */}
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <div className="p-4 border-b">
              <h4 className="font-bold text-slate-800">
                Generated Teacher Salary Slips
              </h4>
            </div>
            {slipTable.bar}
<div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3.5">Slip #</th>
                    <th className="p-3.5">Teacher</th>
                    <th className="p-3.5">Month</th>
                    <th className="p-3.5">Net Salary</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {salarySlips.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-6 text-center text-slate-400"
                      >
                        No salary slips generated yet.
                      </td>
                    </tr>
                  ) : (
                    slipTable.rows.map((slip) => (
                      <tr key={slip.id} className="hover:bg-slate-50">
                        <td className="p-3.5 font-semibold text-[#0b2545]">
                          {slip.slip_number}
                        </td>
                        <td className="p-3.5">{slip.teacher_name}</td>
                        <td className="p-3.5">{slip.salary_month}</td>
                        <td className="p-3.5 font-bold text-slate-800">
                          {slip.currency} {Number(slip.net_salary).toLocaleString()}
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                              slip.status === "Paid"
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {slip.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-center space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedSalarySlip(slip)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold"
                          >
                            <Eye size={13} /> View Slip
                          </button>
                          <WhatsAppButton kind="salary" id={slip.id} />
                          {slip.status !== "Paid" ? (
                            <button
                              type="button"
                              disabled={payingSlipId === slip.id}
                              onClick={() => void handlePaySalarySlip(slip.id)}
                              className="px-2.5 py-1 rounded bg-green-600 text-white hover:bg-green-700 text-xs font-semibold disabled:opacity-50"
                            >
                              {payingSlipId === slip.id ? "Paying..." : "Mark Paid"}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Paid {slip.paid_at?.slice(0, 10) || ""}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* LEGACY PAYROLL EXPENSE RECORD */}
          <form
            onSubmit={handleAddSalary}
            className="bg-white rounded-xl p-6 shadow-sm border space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Wallet size={20} className="text-blue-600" />
              Record Teacher Salary (Expense)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Select Teacher
                </label>
                <select
                  value={salaryForm.employee_id}
                  onChange={(e) => {
                    const selected = teachers.find(
                      (t) => String(t.databaseId) === e.target.value
                    );
                    setSalaryForm({
                      ...salaryForm,
                      employee_id: e.target.value,
                      staff_name: selected ? selected.name : "",
                    });
                  }}
                  className="w-full border rounded-lg p-2.5 bg-white"
                >
                  <option value="">-- Choose Teacher --</option>
                  {teachers.map((t) => (
                    <option key={t.databaseId} value={t.databaseId}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Salary Month
                </label>
                <input
                  type="month"
                  required
                  value={salaryForm.salary_month}
                  onChange={(e) =>
                    setSalaryForm({ ...salaryForm, salary_month: e.target.value })
                  }
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={salaryForm.currency}
                  onChange={(e) =>
                    setSalaryForm({ ...salaryForm, currency: e.target.value })
                  }
                  className="w-full border rounded-lg p-2.5 bg-white"
                >
                  {currencies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Base Salary
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={salaryForm.base_salary}
                  onChange={(e) =>
                    setSalaryForm({ ...salaryForm, base_salary: e.target.value })
                  }
                  placeholder="e.g. 40000"
                  className="w-full border rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Bonus / Deductions
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    placeholder="Bonus"
                    value={salaryForm.bonus}
                    onChange={(e) =>
                      setSalaryForm({ ...salaryForm, bonus: e.target.value })
                    }
                    className="w-1/2 border rounded-lg p-2.5"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Deduct"
                    value={salaryForm.deductions}
                    onChange={(e) =>
                      setSalaryForm({
                        ...salaryForm,
                        deductions: e.target.value,
                      })
                    }
                    className="w-1/2 border rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={salaryForm.status}
                  onChange={(e) =>
                    setSalaryForm({
                      ...salaryForm,
                      status: e.target.value as "Paid" | "Pending",
                    })
                  }
                  className="w-full border rounded-lg p-2.5 bg-white"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSalary}
              className="bg-blue-600 text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm"
            >
              {savingSalary ? "Saving..." : "Save Salary Record"}
            </button>
          </form>

          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <div className="p-4 border-b">
              <h4 className="font-bold text-slate-800">All Salary Records</h4>
            </div>
            {payrollTable.bar}
<div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3.5">Teacher</th>
                    <th className="p-3.5">Month</th>
                    <th className="p-3.5">Net Salary</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payroll.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        No teacher salary records yet.
                      </td>
                    </tr>
                  ) : (
                    payrollTable.rows.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="p-3.5 font-medium text-slate-800">
                          {p.staff_name}
                        </td>
                        <td className="p-3.5 text-slate-600">
                          {p.salary_month}
                        </td>
                        <td className="p-3.5 font-bold text-slate-800">
                          {Number(p.net_salary).toFixed(2)} {p.currency}
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                              p.status === "Paid"
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-center space-x-2">
                          <WhatsAppButton kind="payroll" id={p.id} />
                          {p.status === "Pending" ? (
                            <button
                              onClick={() =>
                                handleToggleSalaryStatus(p.id, "Paid")
                              }
                              className="px-3 py-1 rounded bg-green-600 text-white text-xs font-semibold hover:bg-green-700"
                            >
                              Mark Paid
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Paid {p.payment_date?.slice(0, 10) || ""}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MONTHLY SUMMARY (REVENUE vs EXPENSES) */}
      {activeTab === "summary" && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl p-5 shadow-sm border flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                Monthly Revenue vs Expenses Summary
              </h3>
              <p className="text-sm text-slate-500">
                Student fee revenue compared against teacher salaries &amp;
                expenses
              </p>
            </div>
            <input
              type="month"
              value={summaryMonth}
              onChange={(e) => setSummaryMonth(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl p-5 shadow-sm border">
              <div className="flex items-center gap-2 text-green-600 font-bold mb-2">
                <TrendingUp size={20} />
                Total Revenue (Student Payments)
              </div>
              {monthlySummary &&
              Object.keys(monthlySummary.revenueByCurrency).length > 0 ? (
                <div className="space-y-1">
                  {Object.entries(monthlySummary.revenueByCurrency).map(
                    ([cur, total]) => (
                      <p
                        key={cur}
                        className="text-2xl font-extrabold text-slate-800"
                      >
                        {cur} {Number(total).toFixed(2)}
                      </p>
                    )
                  )}
                </div>
              ) : (
                <p className="text-slate-400 text-sm">
                  No approved student payments for {summaryMonth}.
                </p>
              )}
            </div>

            <div className="bg-white rounded-xl p-5 shadow-sm border">
              <div className="flex items-center gap-2 text-red-600 font-bold mb-2">
                <TrendingDown size={20} />
                Total Expenses (Teacher Salaries)
              </div>
              {monthlySummary &&
              Object.keys(monthlySummary.expensesByCurrency).length > 0 ? (
                <div className="space-y-1">
                  {Object.entries(monthlySummary.expensesByCurrency).map(
                    ([cur, total]) => (
                      <p
                        key={cur}
                        className="text-2xl font-extrabold text-slate-800"
                      >
                        {cur} {Number(total).toFixed(2)}
                      </p>
                    )
                  )}
                </div>
              ) : (
                <p className="text-slate-400 text-sm">
                  No paid teacher salaries for {summaryMonth}.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT SETTINGS */}
      {activeTab === "settings" && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-bold text-lg text-slate-800">
              Payment Account Settings
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              These active account details will appear in the Student Enrollment
              payment form.
            </p>
          </div>

          {paymentMethods.map((method) => {
            const setting = getPaymentSetting(method);
            return (
              <div
                key={method}
                className="bg-white rounded-xl p-6 shadow-sm border space-y-4"
              >
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-lg text-blue-700">{method}</h4>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={setting.is_active}
                      onChange={(e) =>
                        updatePaymentSetting(method, {
                          is_active: e.target.checked,
                        })
                      }
                    />
                    Active
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="text-sm font-medium">
                    Account Title
                    <input
                      value={setting.account_title}
                      onChange={(e) =>
                        updatePaymentSetting(method, {
                          account_title: e.target.value,
                        })
                      }
                      className="mt-1 block w-full border rounded-lg p-2.5"
                      placeholder="Account holder name"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    Account Number
                    <input
                      value={setting.account_number}
                      onChange={(e) =>
                        updatePaymentSetting(method, {
                          account_number: e.target.value,
                        })
                      }
                      className="mt-1 block w-full border rounded-lg p-2.5"
                      placeholder="Account / wallet number"
                    />
                  </label>
                  {method === "Bank Transfer" && (
                    <>
                      <label className="text-sm font-medium">
                        Bank Name
                        <input
                          value={setting.bank_name}
                          onChange={(e) =>
                            updatePaymentSetting(method, {
                              bank_name: e.target.value,
                            })
                          }
                          className="mt-1 block w-full border rounded-lg p-2.5"
                          placeholder="Bank name"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        IBAN
                        <input
                          value={setting.iban}
                          onChange={(e) =>
                            updatePaymentSetting(method, {
                              iban: e.target.value,
                            })
                          }
                          className="mt-1 block w-full border rounded-lg p-2.5"
                          placeholder="IBAN (optional)"
                        />
                      </label>
                    </>
                  )}
                </div>

                <label className="block text-sm font-medium">
                  Payment Instructions
                  <textarea
                    value={setting.instructions}
                    onChange={(e) =>
                      updatePaymentSetting(method, {
                        instructions: e.target.value,
                      })
                    }
                    className="mt-1 block w-full border rounded-lg p-2.5"
                    rows={2}
                    placeholder="Optional instructions for students"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => handleSavePaymentSetting(method)}
                  disabled={savingMethod !== null}
                  className="bg-blue-600 text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingMethod === method
                    ? "Saving..."
                    : `Save ${method} Settings`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE INVOICE MODAL */}
      {showCreateInvoice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-[#002855] text-white border-b-2 border-[#f97316]">
              <h3 className="text-lg font-bold">Create New Invoice</h3>
              <button
                onClick={() => setShowCreateInvoice(false)}
                className="text-white/80 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleCreateInvoice}
              className="overflow-y-auto px-6 py-5 space-y-4 text-sm"
            >
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Student
                </label>
                <select
                  required
                  value={invoiceForm.student_id}
                  onChange={(e) => handleStudentSelectChange(e.target.value)}
                  className="w-full border px-3 py-2 rounded-lg bg-white"
                >
                  <option value="">Select Student</option>
                  {students.map((s) => (
                    <option key={s.databaseId} value={s.databaseId}>
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>

                {/* Enrolled Courses of Selected Student */}
                {selectedStudentObj && (
                  <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                    <span className="font-semibold text-[#002855]">
                      Enrolled Courses:{" "}
                    </span>
                    {enrolledCourseNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-1">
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
                      <span className="text-slate-400">
                        No enrolled courses
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* 1 MONTH YA 3 MONTHS */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Fee Duration</label>
                  <select
                    value={invoiceMonthCount}
                    onChange={(e) => setInvoiceMonthCount(e.target.value === "3" ? 3 : 1)}
                    className="w-full border px-3 py-2 rounded-lg bg-white"
                  >
                    <option value={1}>1 Month</option>
                    <option value={3}>3 Months (advance)</option>
                  </select>
                </div>
                {invoiceMonthCount === 3 && (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">First Month</label>
                    <input
                      required
                      type="month"
                      value={startMonth}
                      onChange={(e) => setStartMonth(e.target.value)}
                      className="w-full border px-3 py-2 rounded-lg"
                    />
                  </div>
                )}
              </div>
              {invoiceMonthCount === 3 && (
                <p className="text-xs text-slate-500">
                  Enter the fee for one month for each course. It is multiplied by 3.
                  {selectedMonths.length > 0 && ` Months: ${selectedMonths.join(", ")}.`}
                </p>
              )}

              {/* CREATED COURSES CHECKBOXES */}
              <div>
                <label className="block font-medium text-slate-700 mb-1.5">
                  Select Courses (More than 1 allowed)
                </label>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-52 overflow-y-auto">
                  {availableCourses.length === 0 ? (
                    <p className="p-3 text-xs text-slate-400">
                      No created courses found.
                    </p>
                  ) : (
                    availableCourses.map((course) => {
                      const isChecked =
                        selectedCourses[course.title] !== undefined;
                      return (
                        <div
                          key={course.id}
                          className={`flex items-center justify-between gap-3 px-3 py-2.5 ${
                            isChecked ? "bg-blue-50/70" : "bg-white"
                          }`}
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                toggleCourse(
                                  course.title,
                                  Number(course.defaultFee || 0)
                                )
                              }
                              className="h-4 w-4 accent-[#002855] rounded"
                            />
                            <span className="font-medium text-slate-800">
                              {course.title}
                            </span>
                          </label>

                          {isChecked && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-slate-500">
                                {invoiceForm.currency}
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={selectedCourses[course.title]}
                                onChange={(e) =>
                                  updateCourseFee(
                                    course.title,
                                    parseFloat(e.target.value)
                                  )
                                }
                                className="w-24 px-2 py-1 border border-slate-300 rounded-md text-right"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Billing Type
                  </label>
                  <select
                    value={invoiceForm.billing_type}
                    onChange={(e) =>
                      setInvoiceForm({
                        ...invoiceForm,
                        billing_type: e.target.value,
                      })
                    }
                    className="w-full border px-3 py-2 rounded-lg bg-white"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="per_course">Per Course</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={invoiceForm.currency}
                    onChange={(e) =>
                      setInvoiceForm({
                        ...invoiceForm,
                        currency: e.target.value,
                      })
                    }
                    className="w-full border px-3 py-2 rounded-lg bg-white"
                  >
                    {currencies.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Previous Balance
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invoiceForm.previous_balance}
                    onChange={(e) =>
                      setInvoiceForm({
                        ...invoiceForm,
                        previous_balance: e.target.value,
                      })
                    }
                    className="w-full border px-3 py-2 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Discount
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invoiceForm.discount}
                    onChange={(e) =>
                      setInvoiceForm({
                        ...invoiceForm,
                        discount: e.target.value,
                      })
                    }
                    className="w-full border px-3 py-2 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Due Date
                </label>
                <input
                  required
                  type="date"
                  value={invoiceForm.due_date}
                  onChange={(e) =>
                    setInvoiceForm({
                      ...invoiceForm,
                      due_date: e.target.value,
                    })
                  }
                  className="w-full border px-3 py-2 rounded-lg"
                />
              </div>

              {/* LIVE SUMMARY */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <p className="text-xs font-bold uppercase text-[#002855] mb-1">
                  Invoice Summary
                </p>
                {selectedItems.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    No courses selected yet.
                  </p>
                ) : (
                  selectedItems.map((item) => (
                    <div
                      key={item.course_title}
                      className="flex justify-between text-slate-700"
                    >
                      <span>{item.course_title}</span>
                      <span>
                        {invoiceForm.currency} {item.amount.toFixed(2)}
                      </span>
                    </div>
                  ))
                )}
                {invoiceMonthCount === 3 && selectedItems.length > 0 && (
                  <div className="border-t border-slate-200 pt-1">
                    {(selectedMonths.length ? selectedMonths : ["Month 1", "Month 2", "Month 3"]).map((month) => (
                      <div key={month} className="flex justify-between text-slate-700">
                        <span>{month}</span>
                        <span>{invoiceForm.currency} {monthlyTotal.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-between text-slate-700">
                  <span>Previous Balance</span>
                  <span>
                    {invoiceForm.currency} {prevBalNum.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Discount</span>
                  <span>
                    - {invoiceForm.currency} {discountNum.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-[#002855] pt-1.5 border-t border-slate-300">
                  <span>Total Due</span>
                  <span>
                    {invoiceForm.currency} {calculatedTotalDue.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowCreateInvoice(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingInvoice}
                  className="px-4 py-2 bg-[#002855] text-white rounded-lg font-medium hover:bg-[#001d3d] disabled:opacity-50"
                >
                  {creatingInvoice ? "Creating..." : "Generate Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE STUDENT FEE MODAL */}
      {editingStudent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800">
                  Update Student Fee
                </h3>
                <p className="text-xs text-blue-600 font-semibold">
                  {editingStudent.name} ({editingStudent.id})
                </p>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveStudentFee} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Fee Amount
                </label>
                <div className="relative">
                  <DollarSign
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={editingStudent.fee}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        fee: e.target.value,
                      })
                    }
                    placeholder="e.g. 35 USD"
                    className="w-full border pl-9 pr-3 py-2 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Payment Status
                </label>
                <select
                  value={editingStudent.payment_status}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      payment_status: e.target.value,
                    })
                  }
                  className="w-full border px-3 py-2 rounded-lg bg-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Paid">Paid</option>
                  <option value="Unpaid">Unpaid</option>
                  <option value="Pending">Pending</option>
                  <option value="Pending Verification">
                    Pending Verification
                  </option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFee}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium disabled:opacity-50"
                >
                  <Save size={16} />
                  {savingFee ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVOICE PDF / PRINT MODAL */}
      {selectedInvoice && (
        <Campus95InvoiceModal
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      )}

      {/* TEACHER SALARY SLIP MODAL */}
      {selectedSalarySlip && (
        <SalarySlipModal
          slip={selectedSalarySlip}
          onClose={() => setSelectedSalarySlip(null)}
        />
      )}

      {/* RECEIPT PREVIEW MODAL */}
      {receiptEnrollmentId !== null && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-5 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">
                Payment Receipt — Enrollment #{receiptEnrollmentId}
              </h3>
              <button
                type="button"
                onClick={() => setReceiptEnrollmentId(null)}
                className="text-slate-500 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </div>

            {receiptLoading ? (
              <div className="h-[60vh] border rounded-lg flex items-center justify-center">
                <p className="text-slate-500 font-medium">
                  Loading payment receipt...
                </p>
              </div>
            ) : receiptError ? (
              <div className="h-[40vh] border border-red-200 bg-red-50 rounded-lg flex items-center justify-center p-6">
                <p className="text-red-700 text-center">{receiptError}</p>
              </div>
            ) : receiptUrl ? (
              <div className="space-y-3">
                {receiptType.startsWith("image/") ? (
                  <div className="w-full h-[60vh] border rounded-lg bg-slate-50 flex items-center justify-center overflow-auto">
                    <img
                      src={receiptUrl}
                      alt="Student payment receipt"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                ) : (
                  <iframe
                    title="Payment Receipt"
                    src={receiptUrl}
                    className="w-full h-[60vh] border rounded-lg"
                  />
                )}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={receiptUrl}
                  className="inline-block text-blue-600 hover:underline"
                >
                  Open receipt in new tab
                </a>
              </div>
            ) : (
              <p className="text-slate-500 text-center p-8">
                Receipt unavailable.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPayments;