// Website ka likha hua text aur tasveerein yahan se badlein.
// Apni bari (1920px chori) photos public/site/hero/ mein isi naam se rakh sakte hain.
export const SLIDES = [
  { image: "/site/hero/class.jpg", title: "Your own teacher,", accent: "live at home.", text: "One to one online classes for children and adults, at a time that suits your family.", to: "/our-courses", link: "View courses" },
  { image: "/site/hero/quran.jpg", title: "Read the Quran", accent: "with confidence.", text: "Noorani Qaida, Nazra, Tajweed and Hifz, taught patiently one letter at a time.", to: "/our-courses?category=Islamic%20Courses", link: "Islamic courses" },
  { image: "/site/hero/study.jpg", title: "Understand what", accent: "you recite.", text: "Translation, Tafseer, Hadith and Islamic studies for young and grown learners.", to: "/our-courses?category=Islamic%20Courses", link: "Islamic courses" },
  { image: "/site/hero/code.jpg", title: "Skills for school", accent: "and beyond.", text: "Maths, science, English, exam preparation, programming and web design.", to: "/our-courses?category=IT%20Courses", link: "IT courses" },
];

const c = (name: string) => `/site/courses/${name}.jpg`;
export const WORLDS = [
  { category: "Islamic Courses", title: "Quran and Islamic studies", text: "Noorani Qaida, Nazra, Tajweed, Hifz, translation, Tafseer and Hadith.", image: c("nazra-quran-islamic-courses") },
  { category: "Subject Tutoring", title: "School subjects", text: "English, Maths, Science, Physics, Chemistry and Biology.", image: c("chemistry-subject-tutoring") },
  { category: "Language Courses", title: "Languages", text: "English, Urdu and Arabic, spoken and written.", image: c("arabic-language-courses") },
  { category: "IT Courses", title: "Computer and IT", text: "Computer basics, programming, web design and game development.", image: c("game-development-it-courses") },
  { category: "Test Preparation", title: "Exam preparation", text: "GCSE, IGCSE, SAT and NAPLAN.", image: c("igcse-test-preparation") },
];

export const INCLUDED = [
  ["One to one", "A teacher for a single student, so every question gets an answer."],
  ["Your own time", "Pick a day and time in your timezone, wherever you live."],
  ["A written record", "Attendance, lesson covered and homework are saved in your portal."],
];

export const CLASS_STAGES = [
  { name: "Before class", image: c("math-subject-tutoring"), points: ["Your class shows in the portal in your own timezone", "The Join button holds your class link", "You get an email if a class is moved or cancelled"] },
  { name: "During class", image: "/site/hero.jpg", points: ["Live and one to one with your teacher", "Ask questions the moment you are stuck", "The lesson moves at your pace"] },
  { name: "After class", image: "/site/about.jpg", points: ["See the lesson covered and your homework", "Check attendance and progress for the month", "Islamic courses can earn a certificate"] },
];

export const STEPS = [
  { title: "Book", text: "Choose a course, a day and a time.", image: "/site/kid.jpg" },
  { title: "Meet", text: "We assign a teacher and send the class link.", image: "/site/hero.jpg" },
  { title: "Try", text: "Attend 3 days free and see if it suits you.", image: c("islamic-study-islamic-courses") },
  { title: "Continue", text: "Classes, homework and invoices in your portal.", image: "/site/about.jpg" },
];

export const FAQ: [string, string][] = [
  ["Is the free trial really free?", "Yes. The trial is 3 days of one to one classes and you do not pay anything to book it."],
  ["How are classes taken?", "Online and live, through a Zoom or Google Meet link. A phone, tablet or computer with internet is enough."],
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
  { title: "Quran", image: c("quran-translation-islamic-courses"), text: "We start from the letters, correct pronunciation as you read, and revise old lessons before adding new ones." },
  { title: "School subjects", image: c("physics-subject-tutoring"), text: "The teacher finds the weak topic, explains it with examples and sets short practice for after class." },
  { title: "Languages", image: c("urdu-language-courses"), text: "Speaking comes early. Reading, writing and vocabulary grow alongside it." },
  { title: "IT skills", image: c("web-design-it-courses"), text: "You learn by building. Each topic ends with something you made yourself." },
];
