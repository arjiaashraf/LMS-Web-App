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
1. Teacher login karke **Timetable** page par apne free slots dalta hai (Pakistan time).
   Jab tak slot nahi, teacher trial ki list mein nahi aata.
2. Student home page par form bharta hai (apne time mein).
3. Admin **Trial Students** mein record kholta hai, free teacher aur Zoom/Meet link deta hai, Save karta hai.
   Student ko email jata hai; WhatsApp button se message bhi bhej sakte hain.
4. Student agree ho: usi record mein fee aur due date dal kar "Account aur invoice banayein".
   Student login page par "Forgot Password" se password banata hai.
5. Agree na ho: status "Join nahi kiya", wajah aur follow-up date dalein. Record delete nahi hota.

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
