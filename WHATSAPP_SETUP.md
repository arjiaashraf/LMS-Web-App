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
