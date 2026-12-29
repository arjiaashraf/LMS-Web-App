import { Award, BarChart3, CalendarDays, Check, ClipboardCheck, ClipboardList, Globe2, Receipt } from "lucide-react";

// Portal ke har hisse ka icon
export const ICONS: Record<string, typeof Check> = {
  schedule: CalendarDays, timezone: Globe2, attendance: ClipboardCheck, report: BarChart3,
  exams: ClipboardList, payment: Receipt, certificate: Award,
};
