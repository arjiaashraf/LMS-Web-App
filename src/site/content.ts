// Website ka likha hua text aur tasveerein yahan se badlein. Tasveerein: public/site/
const img = (name: string) => `/site/img/${name}.jpg`;
const c = (name: string) => `/site/courses/${name}.jpg`;
export { img };

export const SLIDES = [
  { tab: "Quran", image: img("home-quran"), title: "Read the Quran with your own teacher", text: "Noorani Qaida, Nazra, Tajweed and Hifz, taught one to one from your home.", to: "/our-courses?category=Islamic%20Courses", link: "Quran courses" },
  { tab: "School subjects", image: img("home-study"), title: "School subjects, explained until they click", text: "English, Maths, Science, Physics, Chemistry and Biology with a teacher who has time for you.", to: "/our-courses?category=Subject%20Tutoring", link: "Subject tutoring" },
  { tab: "Computer and IT", image: img("home-it"), title: "Skills that start with your first project", text: "Computer basics, programming, web design and game development.", to: "/our-courses?category=IT%20Courses", link: "IT courses" },
  { tab: "Learn at home", image: img("home-girl"), title: "Live classes at a time that suits your family", text: "For children and adults, in your own timezone, wherever you live.", to: "/how-it-works", link: "How it works" },
];

export const WORLDS = [
  { category: "Islamic Courses", title: "Quran and Islamic studies", text: "Noorani Qaida, Nazra, Tajweed, Hifz, translation, Tafseer and Hadith.", image: c("quran-memorization-islamic-courses") },
  { category: "Subject Tutoring", title: "School subjects", text: "English, Maths, Science, Physics, Chemistry and Biology.", image: c("math-subject-tutoring") },
  { category: "Language Courses", title: "Languages", text: "English, Urdu and Arabic, spoken and written.", image: c("arabic-language-courses") },
  { category: "IT Courses", title: "Computer and IT", text: "Computer basics, programming, web design and game development.", image: c("programming-it-courses") },
  { category: "Test Preparation", title: "Exam preparation", text: "GCSE, IGCSE, SAT, AP and NAPLAN.", image: c("sat-test-preparation") },
];

export const MODULES = [
  { id: "schedule", name: "Class schedule", image: img("schedule"), title: "A monthly timetable for each student",
    text: "Your classes are fixed in advance and kept on your own calendar, never mixed with another student's.",
    points: ["One day, a few days or the whole month", "A Join button for every class", "An email when a class is added, moved or cancelled"] },
  { id: "timezone", name: "Your timezone", image: img("timezone"), title: "Class times shown where you live",
    text: "Pick the time that suits you. The portal converts it for your teacher, so nobody has to calculate.",
    points: ["Times in your own local clock", "Morning, evening and weekend requests", "The same link to join from any device"] },
  { id: "attendance", name: "Lessons and attendance", image: img("attendance"), title: "Every class leaves a written record",
    text: "After class your teacher marks attendance, the minutes taught and the lesson covered.",
    points: ["Present, absent or holiday", "Time taught in each class", "Lesson, progress and homework"] },
  { id: "report", name: "Monthly report", image: img("report"), title: "See the whole month on one sheet",
    text: "Parents and students can check what was scheduled, what was attended and what was learned.",
    points: ["Classes scheduled, attended and missed", "Total completed time", "Download as Excel or print as PDF"] },
  { id: "exams", name: "Tests and results", image: img("exams"), title: "Tests, assignments and results",
    text: "Teachers set work in the portal and students see their marks there.",
    points: ["Online tests", "Assignments with marks", "Study material from your teacher"] },
  { id: "payment", name: "Fees and payment", image: img("payment"), title: "Clear invoices, simple payment",
    text: "Your invoice appears in the portal. Pay it, upload the proof and receive your receipt.",
    points: ["Invoice with due date", "Upload your payment proof", "Receipt after verification"] },
  { id: "certificate", name: "Certificates", image: img("certificate"), title: "A certificate for Quran and Islamic courses",
    text: "When a learner completes a Quran or Islamic studies course, Campus 95 can issue a certificate.",
    points: ["Issued by Campus 95", "Download it from the portal", "For Quran and Islamic studies courses"] },
];

export const STEPS = [
  { title: "Book", text: "Choose a course, a day and a time.", image: img("trial-book") },
  { title: "Meet", text: "We assign a teacher and send the class link.", image: img("about-one") },
  { title: "Try", text: "Attend 3 days free and see if it suits you.", image: img("trial-hero") },
  { title: "Continue", text: "Classes, homework and invoices in your portal.", image: img("report") },
];

export const FAQ: [string, string][] = [
  ["Is the free trial really free?", "Yes. The trial is 3 days of one to one classes and you do not pay anything to book it."],
  ["How are classes taken?", "Online and live, through the class link shown in your portal. A phone, tablet or computer with internet is enough."],
  ["I live outside Pakistan. Which time do I choose?", "Choose your own local time. The form shows it in your timezone and we convert it for the teacher."],
  ["Can I book for more than one child?", "Yes. Send one trial form for each child. You can use the same parent email and WhatsApp number."],
  ["What happens after the trial?", "If you want to continue, we create your portal login. You will find your classes, invoices and progress there."],
  ["How do I pay the fee?", "Your invoice appears in the portal. After paying, you upload the payment proof there."],
  ["Do I get a certificate?", "Certificates are issued for Quran and Islamic studies courses."],
];

export const VALUES = [
  ["Patience first", "A learner can ask the same question again and get a calm answer."],
  ["Parents stay informed", "Class times and changes go to the parent or guardian."],
  ["One learner, one teacher", "The lesson is planned around a single student, not a crowd."],
  ["Honest progress", "Attendance, lessons and homework are recorded after class."],
];

export const APPROACH = [
  { title: "Quran", image: c("tajweed-course-islamic-courses"), text: "We start from the letters, correct pronunciation as you read, and revise old lessons before adding new ones." },
  { title: "School subjects", image: c("physics-subject-tutoring"), text: "The teacher finds the weak topic, explains it with examples and sets short practice for after class." },
  { title: "Languages", image: c("urdu-language-courses"), text: "Speaking comes early. Reading, writing and vocabulary grow alongside it." },
  { title: "IT skills", image: c("web-design-it-courses"), text: "You learn by building. Each topic ends with something you made yourself." },
];
