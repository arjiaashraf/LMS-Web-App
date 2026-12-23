module.exports = (ctx) => {
const { mailTransport } = ctx;

function buildInvoicePdfBuffer({
  studentName,
  studentCode = "—",
  country = "—",
  invoiceNumber,
  invoiceDate,
  courseTitle,
  totalDue,
  previousBalance = 0,
  discount = 0,
  currency = "USD",
  dueDate,
  status = "Unpaid",
  receiptNumber,
  rejectionReason,
}) {
  return new Promise((resolve, reject) => {
    (async () => {
      try {
        const pdfkitModule = await import("pdfkit");
        const PDFDocument = pdfkitModule.default || pdfkitModule;

        const doc = new PDFDocument({ size: "A4", margin: 42 });
        const chunks = [];
        doc.on("data", (c) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        const navy = "#0b2545";
        const orange = "#f97316";
        const border = "#d1d5db";
        const muted = "#4b5563";
        const textDark = "#111827";
        const pageWidth = doc.page.width - 84; // margin 42 left + right
        const left = 42;

        const numTotal = Number(totalDue || 0);
        const numPrev = Number(previousBalance || 0);
        const numDisc = Number(discount || 0);
        const fmtMoney = (v) => `${currency} ${Number(v || 0).toFixed(2)}`;
        const fmtDate = (d) => {
          if (!d) return "—";
          const dt = new Date(d);
          if (Number.isNaN(dt.getTime())) return String(d);
          return dt.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
        };

        // Top Header: CAMPUS 95 (left) + FEE INVOICE (right)
        let y = 42;
        doc.fillColor(navy).font("Helvetica-Bold").fontSize(18).text("CAMPUS 95", left, y);
        doc.fillColor(orange).font("Helvetica").fontSize(9).text("Success Ahead", left, y + 20);

        doc
          .fillColor(navy)
          .font("Helvetica-Bold")
          .fontSize(18)
          .text("FEE INVOICE", left, y + 4, { width: pageWidth, align: "right" });

        y += 38;
        doc.moveTo(left, y).lineTo(left + pageWidth, y).lineWidth(1.5).strokeColor(orange).stroke();

        // Invoice Meta
        y += 16;
        const metaRows = [
          ["Invoice Number:", invoiceNumber || "—"],
          ["Invoice Date:", fmtDate(invoiceDate || new Date())],
          ["Due Date:", dueDate ? String(dueDate) : "—"],
        ];
        doc.fontSize(10);
        for (const [label, val] of metaRows) {
          doc.fillColor(textDark).font("Helvetica-Bold").text(label, left, y, { continued: false });
          doc.fillColor(textDark).font("Helvetica").text(val, left + 125, y);
          y += 17;
        }
        if (receiptNumber) {
          doc.fillColor(textDark).font("Helvetica-Bold").text("Receipt Number:", left, y);
          doc.fillColor(textDark).font("Helvetica").text(String(receiptNumber), left + 125, y);
          y += 17;
        }

        // Student Information Card
        y += 8;
        const cardHeight = 86;
        doc.roundedRect(left, y, pageWidth, cardHeight, 4).lineWidth(1).strokeColor(border).stroke();
        doc.rect(left, y, pageWidth, 24).fill(navy);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10).text("Student Information", left + 12, y + 7);

        let sy = y + 32;
        const studentRows = [
          ["Student:", studentName || "Student"],
          ["Student ID:", studentCode || "—"],
          ["Country:", country || "—"],
        ];
        for (const [label, val] of studentRows) {
          doc.fillColor(muted).font("Helvetica-Bold").fontSize(9.5).text(label, left + 12, sy);
          doc.fillColor(textDark).font("Helvetica").fontSize(9.5).text(String(val), left + 115, sy);
          sy += 16;
        }

        // Description / Amount Table
        y += cardHeight + 18;
        const colAmtW = 140;
        const colDescW = pageWidth - colAmtW;

        doc.rect(left, y, pageWidth, 24).fill(navy);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10).text("Description", left + 12, y + 7);
        doc
          .fillColor("#ffffff")
          .font("Helvetica-Bold")
          .fontSize(10)
          .text("Amount", left + colDescW, y + 7, { width: colAmtW - 12, align: "right" });
        y += 24;

        const lineItems = [
          [courseTitle || "Course Fee", fmtMoney(numTotal - numPrev + numDisc)],
          ["Previous Balance", fmtMoney(numPrev)],
          ["Discount", fmtMoney(numDisc)],
        ];
        for (const [desc, amt] of lineItems) {
          doc.rect(left, y, colDescW, 24).lineWidth(0.7).strokeColor(border).stroke();
          doc.rect(left + colDescW, y, colAmtW, 24).lineWidth(0.7).strokeColor(border).stroke();
          doc.fillColor(textDark).font("Helvetica").fontSize(9.5).text(desc, left + 12, y + 7, { width: colDescW - 20 });
          doc
            .fillColor(textDark)
            .font("Helvetica")
            .fontSize(9.5)
            .text(amt, left + colDescW, y + 7, { width: colAmtW - 12, align: "right" });
          y += 24;
        }

        // Total Due Row
        doc.rect(left, y, pageWidth, 28).fill(navy);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10.5).text("Total Due", left + 12, y + 8);
        doc
          .fillColor("#ffffff")
          .font("Helvetica-Bold")
          .fontSize(10.5)
          .text(fmtMoney(numTotal), left + colDescW, y + 8, {
            width: colAmtW - 12,
            align: "right",
          });
        y += 44;

        // Payment Status Box
        const normalizedStatus = String(status || "Unpaid").toUpperCase();
        const badgeColor =
          normalizedStatus === "PAID" || normalizedStatus === "APPROVED"
            ? "#16a34a"
            : normalizedStatus === "REJECTED"
            ? "#dc2626"
            : orange;

        doc.roundedRect(left, y, pageWidth, 38, 4).lineWidth(1).strokeColor(border).stroke();
        doc.fillColor(textDark).font("Helvetica-Bold").fontSize(10).text("Payment Status:", left + 185, y + 14);
        doc.roundedRect(left + 282, y + 10, 82, 18, 3).fill(badgeColor);
        doc
          .fillColor("#ffffff")
          .font("Helvetica-Bold")
          .fontSize(8.5)
          .text(normalizedStatus, left + 282, y + 15, { width: 82, align: "center" });
        y += 56;

        if (rejectionReason) {
          doc.fillColor("#b91c1c").font("Helvetica-Bold").fontSize(9.5).text(`Reason: ${rejectionReason}`, left, y);
          y += 20;
        }

        // Payment Methods & Footer
        doc
          .fillColor(textDark)
          .font("Helvetica-Bold")
          .fontSize(8.5)
          .text("Payment Methods: ", left, y, { continued: true })
          .font("Helvetica")
          .fillColor(muted)
          .text("Remitly / TapTap Send / Bank Transfer", { align: "center" });

        y += 18;
        doc.moveTo(left, y).lineTo(left + pageWidth, y).lineWidth(1).strokeColor(orange).stroke();
        y += 14;

        doc
          .fillColor(muted)
          .font("Helvetica")
          .fontSize(8.5)
          .text("Thank you for choosing Campus 95.", left, y, { width: pageWidth, align: "center" });
        doc
          .fillColor(muted)
          .font("Helvetica")
          .fontSize(8.5)
          .text("Please submit your payment proof through your student portal.", left, y + 13, {
            width: pageWidth,
            align: "center",
          });

        doc.end();
      } catch (err) {
        reject(err);
      }
    })();
  });
}
async function sendInvoiceEmail({
  to,
  studentName,
  invoiceNumber,
  courseTitle,
  totalDue,
  currency = "USD",
  dueDate,
  status = "Unpaid",
  receiptNumber = null,
  rejectionReason = null,
}) {
  if (!to || !process.env.SMTP_USER) return;

  const fromAddress = process.env.EMAIL_FROM || process.env.SMTP_USER;
  let subject = `Invoice ${invoiceNumber} - Campus 95`;
  let html = "";

  if (status === "Paid") {
    subject = `Payment Approved - Receipt ${receiptNumber || invoiceNumber} | Campus 95`;
    html = `
      <h3>Assalam-o-Alaikum ${studentName || "Student"},</h3>
      <p>Your payment has been <b>verified and approved</b>.</p>
      <ul>
        <li><b>Invoice #:</b> ${invoiceNumber}</li>
        ${receiptNumber ? `<li><b>Receipt #:</b> ${receiptNumber}</li>` : ""}
        <li><b>Course(s):</b> ${courseTitle}</li>
        <li><b>Amount Paid:</b> ${currency} ${Number(totalDue).toFixed(2)}</li>
      </ul>
      <p>Your LMS access is active. JazakAllah!</p>
    `;
  } else if (status === "Rejected") {
    subject = `Payment Rejected - Invoice ${invoiceNumber} | Campus 95`;
    html = `
      <h3>Assalam-o-Alaikum ${studentName || "Student"},</h3>
      <p>Your payment proof for the following invoice could not be verified:</p>
      <ul>
        <li><b>Invoice #:</b> ${invoiceNumber}</li>
        <li><b>Course(s):</b> ${courseTitle}</li>
        <li><b>Amount Due:</b> ${currency} ${Number(totalDue).toFixed(2)}</li>
        ${rejectionReason ? `<li><b>Reason:</b> ${rejectionReason}</li>` : ""}
      </ul>
      <p>Please log in to your student portal and re-upload a valid payment receipt.</p>
    `;
  } else {
    subject = `New Invoice ${invoiceNumber} - Campus 95`;
    html = `
      <h3>Assalam-o-Alaikum ${studentName || "Student"},</h3>
      <p>Your new invoice has been generated:</p>
      <ul>
        <li><b>Invoice #:</b> ${invoiceNumber}</li>
        <li><b>Course(s):</b> ${courseTitle}</li>
        <li><b>Total Due:</b> ${currency} ${Number(totalDue).toFixed(2)}</li>
        <li><b>Due Date:</b> ${dueDate}</li>
      </ul>
      <p>Please log in to your student portal to upload your payment proof.</p>
    `;
  }

  const pdfBuffer = await buildInvoicePdfBuffer({
    studentName,
    invoiceNumber,
    courseTitle,
    totalDue,
    currency,
    dueDate,
    status,
    receiptNumber,
    rejectionReason,
  });

  const fileName =
    status === "Paid" && receiptNumber
      ? `${receiptNumber}.pdf`
      : `${invoiceNumber}.pdf`;

  await mailTransport.sendMail({
    from: `"Campus 95" <${fromAddress}>`,
    to,
    subject,
    html,
    attachments: [
      {
        filename: fileName,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
  });
}

Object.assign(ctx, { buildInvoicePdfBuffer, sendInvoiceEmail });
};
