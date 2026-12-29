export const CONTACT = { phone: "(+92) 318 0718103", email: "info@campus95.com", address: "Rawalpindi, Punjab, Pakistan" };
export const SHOW_FEES = true; // website ke course cards par fee chhupani ho to false karein
export const whatsappLink = (message: string) => `https://wa.me/923180718103?text=${encodeURIComponent(message)}`;

// name khali ho to sirf role dikhta hai.
export const TEAM = [
  { name: "Ayub Hussain", role: "CEO", photo: "/site/team-ayub.jpg" },
  { name: "Muhammad Nouman", role: "Manager", photo: "/site/team-manager.jpg" },
  { name: "Haleema Tahir", role: "Quran Instructor", photo: "/site/team-haleema.jpg" },
  { name: "Muhammad Haseeb", role: "Quran Tutor", photo: "/site/team-haseeb.jpg" },
  { name: "Urooj Karim", role: "Subject Tutor", photo: "/site/team-urooj.jpg" },
  { name: "JAF", role: "Web Developer", photo: "/site/team-jaf.jpg" },
];

export type SiteCourse = {
  id: number; title: string; description: string | null; level: string | null; duration: string | null;
  category: string | null; fee: string | null; thumbnail: string | null;
};

export const categoryName = (c: SiteCourse) =>
  ["Quran", "Islamic Studies", "Islamic Courses"].includes(c.category ?? "") ? "Islamic Courses" : c.category || "Other";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
export const courseImage = (c: SiteCourse) =>
  c.thumbnail === "upload" ? `${API_URL}/api/public/courses/${c.id}/image` : c.thumbnail || "";

// Monthly fee (US dollar, fi student). Fee badalni ho to sirf yahan badlein.
export const PLANS: Record<string, number> = { "Islamic Courses": 60, "Subject Tutoring": 120 };
export const monthlyFee = (c: SiteCourse) => (SHOW_FEES ? PLANS[categoryName(c)] ?? 0 : 0);
