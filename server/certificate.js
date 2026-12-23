// Campus 95 certificate (Quran / Islamic Studies courses).
// Positions background picture (1600 x 1131) ke pixels mein hain.
const assets = require("./certAssets");

const PAGE = [842, 595.2];
const S = PAGE[0] / 1600;
const BLUE = "#12598a";
const PHOTO = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const ISLAMIC = /qur['\u2019]?an|tajwee?d|tajwid|hifz|hifdh|naz[ie]?ra|qa['\u2019]?ida|tafs[ie]e?r|islam|had[ie]e?th|fiqh|see?rah|deeniyat/i;

const isEligible = (course) => ISLAMIC.test(`${course?.title || ""} ${course?.category || ""}`);
const isPhoto = (value) => typeof value === "string" && value.length < 900000 && PHOTO.test(value);

function centred(doc, value, cx, cy, size, color, font, maxWidth) {
  doc.font(font).fontSize(size * S);
  while (size > 14 && doc.widthOfString(value) > maxWidth * S) doc.fontSize(--size * S);
  doc.fillColor(color).text(value, cx * S - doc.widthOfString(value) / 2, cy * S, { lineBreak: false, baseline: "middle" });
}

function draw(doc, data) {
  doc.image(assets.background, 0, 0, { width: PAGE[0], height: PAGE[1] });
  doc.registerFont("Script", assets.scriptFont);

  centred(doc, `REG NO - ${data.regNo}`, 1317, 206, 24, BLUE, "Helvetica-Bold", 260);
  if (isPhoto(data.photo)) {
    try {
      const box = [249 * S, 248 * S];
      doc.save().rect(1193 * S, 230 * S, ...box).clip()
        .image(Buffer.from(data.photo.split(",")[1], "base64"), 1193 * S, 230 * S, { cover: box, align: "center", valign: "center" });
      doc.restore();
    } catch (error) {
      doc.restore();
      console.error("Certificate photo error:", error.message);
    }
  }
  centred(doc, data.name, 760, 500, 112, "#2b5c86", "Script", 790);
  centred(doc, String(data.course).toUpperCase(), 797, 646, 46, BLUE, "Helvetica-Bold", 1200);

  const [his, him] = data.gender === "female" ? ["her", "her"] : ["his", "him"];
  [
    `in recognition of ${his} dedication and commitment to learning the correct recitation of the Holy`,
    "Quran with Tajweed.",
    `May Allah accept ${his} efforts, increase ${him} in knowledge, and grant ${him} the ability to recite and`,
    "understand the Holy Quran with excellence. Ameen.",
  ].map((line, i) => (/tajwee?d|tajwid/i.test(data.course) ? line : line
    .replace("learning the correct recitation of the Holy", "the study of")
    .replace("Quran with Tajweed.", `${data.course}.`)
    .replace("to recite and", "to understand and")
    .replace("understand the Holy Quran with excellence.", "practise what has been learnt with excellence.")))
    .forEach((line, i) => centred(doc, line, 797, 705 + i * 36.5, 27, "#111111", "Helvetica", 1320));

  centred(doc, String(data.date).slice(0, 10).split("-").reverse().join("-"), 1130, 940, 31, BLUE, "Helvetica-Bold", 320);
}

module.exports = { draw, isEligible, isPhoto, PAGE };
