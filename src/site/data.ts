export const CONTACT = { phone: "(+92) 318 0718103", email: "info@campus95.com", address: "Rawalpindi, Punjab, Pakistan" };
export const SHOW_FEES = true; // website ke course cards par fee chhupani ho to false karein
export const whatsappLink = (message: string) => `https://wa.me/923180718103?text=${encodeURIComponent(message)}`;

// name khali ho to sirf role dikhta hai.
export const TEAM = [
  { name: "Ayub Hussain", role: "CEO", photo: "/site/team-ayub.jpg" },
  { name: "Muhammad Nouman", role: "Manager", photo: "/site/team-manager.jpeg" },
  { name: "Haleema Tahir", role: "Quran Instructor", photo: "/site/team-haleema.jpg" },
  { name: "Noor Ul Ain", role: "Math Instructor", photo: "/site/team-noor.jpg" },
  { name: "Urooj Karim", role: "Subject Tutor", photo: "/site/team-urooj.jpeg" },
  { name: "Arjia Ashraf", role: "Web Developer", photo: "/site/team-arjia.jpg" },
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

// Fee bhejne ke tareeqe (Fees page ke aakhir mein). bg: logo ka apna peeche wala rang.
export const PAY_METHODS = [
  { name: "Western Union", logo: "/site/pay/western-union.png", bg: "#ffdd00" },
  { name: "Wise", logo: "/site/pay/wise.png", bg: "#9ee86f" },
  { name: "Taptap Send", logo: "/site/pay/taptap-send.png", bg: "#ffffff" },
  { name: "Google Pay", logo: "/site/pay/google-pay.png", bg: "#ffffff" },
  { name: "UBL Pay", logo: "/site/pay/ubl-pay.png", bg: "#ffffff" },
  { name: "Remitly", logo: "/site/pay/remitly.png", bg: "#2c425a" },
];

// Monthly fee plans (US dollar, per student). Fee badalni ho to sirf yahan badlein.
export const PLANS: Record<string, { title: string; length: string; options: { days: number; price: number }[] }> = {
  "Islamic Courses": { title: "Quran and Islamic studies", length: "30 minutes", options: [{ days: 2, price: 35 }, { days: 3, price: 45 }, { days: 5, price: 60 }] },
  "Subject Tutoring": { title: "Academic courses", length: "1 hour", options: [{ days: 2, price: 120 }, { days: 3, price: 160 }] },
};
export const coursePlan = (c: SiteCourse) => (SHOW_FEES ? PLANS[categoryName(c)] : undefined);
export const feeLabel = (c: SiteCourse) => {
  const plan = coursePlan(c);
  return plan ? `From $${plan.options[0].price} / month` : "";
};
