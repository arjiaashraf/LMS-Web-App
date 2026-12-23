# WhatsApp setup

## Abhi, baghair kisi setup ke
Admin > Payments mein invoice, salary slip ya payroll ke sath **WhatsApp** button hai.
Click karne par us student / teacher ki chat khulti hai, message aur PDF link likha hota hai,
aur PDF download ho jati hai. Admin ko **Send** dabana hota hai (file lagani ho to attach karein).

Number country code ke sath save karein (`+447700900123`). Pakistan ke `03xx` numbers khud theek ho jate hain.

## Automatic send (PDF file ke sath)
WhatsApp Business Cloud API (Meta) chahiye.

1. Meta Business mein do templates banayein aur approve karwayein. Dono mein
   Header = **Document**, Body mein 4 variables:
   - `{{1}}` naam, `{{2}}` invoice / slip number, `{{3}}` amount, `{{4}}` due date (invoice) ya month (salary)
2. Backend (Vercel project campus95-api) ke environment variables:

```
WHATSAPP_ACCESS_TOKEN=...
WHATSAPP_PHONE_NUMBER_ID=...
WHATSAPP_INVOICE_TEMPLATE=<approved invoice template name>
WHATSAPP_SALARY_TEMPLATE=<approved salary template name>
WHATSAPP_TEMPLATE_LANG=en_US
PUBLIC_API_URL=https://campus95-api.vercel.app
```

Ye set hote hi invoice / salary slip generate karne par message khud chala jata hai.
Result **WhatsApp Logs** page par dikhta hai.

PDF link 7 din chalta hai. Jis ke paas link ho wo PDF dekh sakta hai.

## Abhi local par (host hone se pehle)
Student ke phone par localhost ka link nahi khulta, is liye message mein link nahi jata.
PDF download hoti hai, usay chat mein attach karein. Host hone ke baad PUBLIC_API_URL set karein.

---
# Scheduled jobs, reminders aur backup

## Environment variables (backend)
```
CRON_SECRET=<kam az kam 16 random characters>
REMINDERS_ENABLED=false          # true = WhatsApp reminders (API chahiye)
REMINDER_EMAILS_ENABLED=false    # true = fee aur class reminder email
WHATSAPP_FEE_REMINDER_TEMPLATE=
WHATSAPP_CLASS_REMINDER_TEMPLATE=
WHATSAPP_APP_SECRET=             # Meta App Secret. Is ke baghair webhook qubool nahi hota
```

Templates (sirf Body, 4 variables):
- Fee: naam, invoice number, amount, due date
- Class: naam, course, class ka time, meeting link

Fee reminder ke din **Payments > Finance settings** ke `reminder_days_before` (default 7,3,1) se aate hain.

## Host par scheduled job
Har 5-10 minute par ye URL call karwayein, header `Authorization: Bearer <CRON_SECRET>`:
```
GET https://<api-domain>/api/public/cron/all
```
Ye exam auto-submit, fee lock, aur reminders chalata hai.
Apne server (Vercel ke ilawa) par ye khud chalte hain.

## Database backup
```
cd server
npm run backup
```
File `server/backups/` mein banti hai. Is mein sab data hota hai, ise mehfooz rakhein aur kisi ko na bhejein.

## Passwords badalna (agar project share hua ho)
1. TiDB Cloud: database user ka naya password, phir `DB_PASSWORD`.
2. Email: naya app password, phir `SMTP_PASS`.
3. `JWT_SECRET`: nayi lambi random value (sab users dobara login karenge).
4. Ye values hosting ke environment variables mein bhi badlein.
