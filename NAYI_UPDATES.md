# Campus 95: nayi updates

## Chalane se pehle
1. `npm install` (root aur `server` dono mein), phir pehle jaisa chalayein.
2. Nayi database tables server khud banata hai (pehli request par). Apne TiDB user ko CREATE / ALTER ki ijazat honi chahiye.
3. Pehle database ka backup le lein: `cd server` phir `npm run backup`.

## server/.env (nayi lines)
```
FRONTEND_URL=https://aap-ki-website      # email mein login link
REMINDER_EMAILS_ENABLED=false            # true = fee aur class reminder email
CRON_SECRET=<kam az kam 16 random characters>
```
Vercel par reminders tabhi jayenge jab koi scheduler har 10 minute par
`GET /api/public/cron/all` ko header `Authorization: Bearer <CRON_SECRET>` ke sath call kare.

## Free trial kaise chalta hai
1. Login page par "Book a free trial" button se student `/trial` page kholta hai aur form bharta hai (apne time mein).
2. Admin **Trial Students** mein record kholta hai, koi bhi teacher aur Zoom/Meet link deta hai, Save karta hai.
   "busy at this time" sirf ishara hai. Student ko email jata hai; WhatsApp button se bhi bhej sakte hain.
3. Student agree ho: usi record mein fee aur due date dal kar "Create account and invoice".
   Student login page par "Forgot Password" se password banata hai.
4. Agree na ho: status "Did not join", wajah aur follow-up date dalein. Record delete nahi hota.

## Menu mein naya kya hai
- Admin: Trial Students, Timetable, Study Material, Certificates, Staff & Activity
- Teacher: Timetable, Study Material
- Student: Study Material, My Progress, Certificates
- Dashboard par: overdue fees, income aur kharcha graph (admin), notifications (student)

## Dhyan dein
- Student ko batch aur seats nazar nahi aate, sirf class timing. Bhari hui timing list mein nahi aati.
- Accountant sirf Payments dekh sakta hai.
- Study material mein sirf links hain (Google Drive, YouTube waghera).
- Mobile par "Add to Home screen" hosting (https) ke baad theek chalega.
- Abhi nahi bana: LMS ke andar video class, aur WhatsApp Cloud API setup.

## Certificate (sirf Quran / Islamic Studies courses)
Admin **Certificates** mein student, course, Male/Female, completion date chunein. Reg no aur photo optional hain
(photo na dein to student ki profile photo lagti hai). Course ke title ya category mein Quran, Tajweed, Hifz,
Nazra, Qaida, Tafseer, Islamic, Hadith, Fiqh, Seerah ya Deeniyat hona chahiye.

## Website (isi project mein)
`/` website, `/our-courses`, `/our-team`, `/about-us`, `/contact-us`, `/trial`; portal `/login`.
Courses wahi dikhte hain jo admin mein **Published** hain. Purane 25 courses: **Staff & Activity** -> "Import old website courses".
Contact form ke messages bhi usi page par. Fee chhupani ho to `src/site/data.ts` mein `SHOW_FEES = false`.

## Class Schedule
Islamic courses: hafta-war schedule; Subject classes: ek ek class. Teacher attendance, lesson, homework aur actual minutes bharta hai.
Month filter, report, Excel aur PDF (print) usi page par. Yeh purane "Online Classes" se alag record hai.

## Expenses aur Trial form
Expenses page par manual kharche. Trial form mein student aur parent/guardian ki maloomat alag hain.

Website design `src/site/` mein hai. Slider aur page text `src/site/content.ts` se badlein. Apni bari photos (1920px chori) `public/site/hero/` mein `class.jpg`, `quran.jpg`, `study.jpg`, `code.jpg` naam se rakhein. Naye packages ke liye `npm install` chalayen.

## Update: student-wise schedule, progress report, naya website design

### Deploy ke baad zaroor karein
1. Website (frontend) aur `campus95-api` (server folder) dono dobara deploy karein.
2. Admin > Staff & Activity mein **Add / update website courses** dabayein. Is se naye courses (AP Exam),
   nayi tasveerein, nayi description aur fee (Islamic $60, Subjects $120) lag jati hain.
   Note: jin courses ke naam website wali list se milte hain, un ki purani description badal jati hai.
3. LMS invoice ki fee bhi isi ke mutabiq rakhein.

### Lesson report wala masla
"Attendance" page par likha hua lesson aur duration ab student ki monthly report mein bhi aata hai.
1-on-1 class mein teacher ko sirf usi class ka student dikhta hai.

### Class Schedule
Student ka naam kholne par sirf usi student ka calendar aur progress sheet. Classes 1 din, kai din ya
poore mahine ki lagayi ja sakti hain.

### Website badalne ki jagah
- Likha hua text: `src/site/content.ts`
- Fee: `src/site/data.ts` mein `PLANS`
- Tasveerein: `public/site/img/` aur `public/site/courses/`
