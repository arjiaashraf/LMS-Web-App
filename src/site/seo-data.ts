// Google aur social media ke liye har public page ka title aur description.
// Domain badalna ho to sirf SITE_URL badlein (index.html mein bhi yehi domain hai).
export const SITE_URL = "https://campus95.com";

export const SEO: Record<string, { title: string; description: string }> = {
  "/": { title: "Campus 95 | Online Quran, School and IT Classes, One to One", description: "Live one-to-one online classes in Quran, school subjects, computer and IT. Book a 3 day free trial with Campus 95." },
  "/our-courses": { title: "Online Courses: Quran, School Subjects and IT | Campus 95", description: "See Campus 95 courses in Quran and Islamic studies, school subjects, languages, computer and IT. Every class is live and one to one." },
  "/how-it-works": { title: "How Online Classes Work | Campus 95", description: "From your free trial to weekly classes, lesson reports, exams and certificates: how learning at Campus 95 works." },
  "/fees": { title: "Fee Plans for Online Quran and Academic Classes | Campus 95", description: "Monthly fee plans for one-to-one Quran and academic classes, and the ways you can pay from your country." },
  "/our-team": { title: "Our Teachers and Team | Campus 95", description: "Meet the teachers and team who run live online classes at Campus 95." },
  "/about-us": { title: "About Campus 95 | Online Learning from Rawalpindi", description: "Who we are and how Campus 95 teaches learners at home, one to one." },
  "/contact-us": { title: "Contact Campus 95 | Ask About Courses and Fees", description: "Send a message or WhatsApp Campus 95 to ask about courses, class timings and fees." },
  "/trial": { title: "Book a 3 Day Free Trial Class | Campus 95", description: "Try a live one-to-one online class free for 3 days. Choose your course and send your details." },
};
