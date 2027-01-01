// Google aur social media ke liye har public page ka title aur description.
// Domain badalna ho to sirf SITE_URL badlein (index.html mein bhi yehi domain hai).
export const SITE_URL = "https://campus95.com";

export const SEO: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Campus 95 | Live One-to-One Online Quran, School & IT Classes",
    description: "Live one-to-one online classes in Quran, school subjects, computer and IT. Book a 3-day free trial.",
  },
  "/our-courses": {
    title: "Courses | Campus 95",
    description: "Explore live one-to-one courses in Quran, Islamic studies, school subjects, languages, and IT.",
  },
  "/how-it-works": {
    title: "How It Works | Campus 95",
    description: "Free trial, live one-to-one sessions, progress reports, assessments, and certificates.",
  },
  "/fees": {
    title: "Tuition & Fee Plans | Campus 95",
    description: "Monthly fee plans for one-to-one Quran and academic classes with international payment options.",
  },
  "/our-team": {
    title: "Faculty & Team | Campus 95",
    description: "Certified instructors, tutors, and academic coordinators behind Campus 95.",
  },
  "/about-us": {
    title: "About Campus 95 | Global One-to-One Online Education",
    description: "Personalized one-to-one online learning for students across time zones.",
  },
  "/contact-us": {
    title: "Contact Us | Campus 95",
    description: "Reach Campus 95 via email or WhatsApp for admissions, schedules, and tuition inquiries.",
  },
  "/trial": {
    title: "Book a Free Trial | Campus 95",
    description: "Start with a 3-day live one-to-one trial class tailored to your course and schedule.",
  },
};