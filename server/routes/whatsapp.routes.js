const express = require("express");
const crypto = require("crypto");
const mysql = require("mysql2");
const router = express.Router();

const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "lms_database",
  waitForConnections: true,
  connectionLimit: 3,
  timezone: "+05:00",
  // TiDB Cloud SSL ke baghair connection nahi leta
  ...(process.env.DB_SSL === "true" ||
  String(process.env.DB_HOST || "").includes("tidbcloud.com")
    ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } }
    : {}),
});

db.on("connection", (connection) => {
  connection.query("SET time_zone = '+05:00'");
});

const query = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.query(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });

function normalizePhone(phone) {
  return String(phone || "").replace(/[^\d]/g, "");
}

// Meta Webhook Verification (GET)
router.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Meta Webhook Statuses & Replies (POST)
router.post("/webhook", async (req, res) => {
  // Sirf Meta ke signed requests qubool hain
  const secret = process.env.WHATSAPP_APP_SECRET;
  const given = Buffer.from(String(req.headers["x-hub-signature-256"] || ""));
  const expected = Buffer.from(
    `sha256=${crypto.createHmac("sha256", secret || "").update(req.rawBody || "").digest("hex")}`
  );
  if (!secret || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.sendStatus(401);
  }

  try {
    const entries = req.body?.entry || [];

    for (const entry of entries) {
      for (const change of entry?.changes || []) {
        const value = change?.value || {};

        for (const st of value?.statuses || []) {
          const wamid = st.id;
          const status = ["sent", "delivered", "read", "failed"].includes(st.status)
            ? st.status
            : "sent";
          const errMsg = st.errors?.[0]?.message || st.errors?.[0]?.title || null;

          if (wamid) {
            await query(
              `UPDATE whatsapp_logs
               SET status = ?, error_message = COALESCE(?, error_message)
               WHERE wamid = ?`,
              [status, errMsg, wamid]
            );
          }
        }

        for (const msg of value?.messages || []) {
          console.log("[WA REPLY]", {
            from: msg.from,
            type: msg.type,
            text: msg.text?.body || null,
          });
        }
      }
    }
  } catch (err) {
    console.error("WA webhook error:", err.message);
  }

  return res.sendStatus(200);
});

// Stats for Admin Dashboard
router.get("/stats", async (req, res) => {
  try {
    const rows = await query(`
      SELECT
        COUNT(*) AS total,
        SUM(status = 'queued') AS queued,
        SUM(status = 'sent') AS sent,
        SUM(status = 'delivered') AS delivered,
        SUM(status = 'read') AS read_count,
        SUM(status = 'failed') AS failed,
        SUM(DATE(created_at) = CURDATE()) AS today_count
      FROM whatsapp_logs
    `);
    const r = rows[0] || {};
    res.json({
      total: Number(r.total || 0),
      queued: Number(r.queued || 0),
      sent: Number(r.sent || 0),
      delivered: Number(r.delivered || 0),
      read: Number(r.read_count || 0),
      failed: Number(r.failed || 0),
      today: Number(r.today_count || 0),
    });
  } catch (err) {
    console.error("WA stats error:", err);
    res.status(500).json({ message: "Failed to load WhatsApp stats." });
  }
});

// Logs list for Admin Dashboard
router.get("/logs", async (req, res) => {
  try {
    const status = String(req.query.status || "").trim();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));

    let sql = `
      SELECT
        w.id,
        w.student_id,
        u.name AS student_name,
        w.phone,
        w.event_type,
        w.template_name,
        w.message_preview,
        w.wamid,
        w.status,
        w.error_message,
        w.created_at,
        w.updated_at
      FROM whatsapp_logs w
      LEFT JOIN users u ON u.id = w.student_id
    `;
    const params = [];

    if (["queued", "sent", "delivered", "read", "failed"].includes(status)) {
      sql += " WHERE w.status = ?";
      params.push(status);
    }

    sql += " ORDER BY w.id DESC LIMIT ?";
    params.push(limit);

    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error("WA logs error:", err);
    res.status(500).json({ message: "Failed to load WhatsApp logs." });
  }
});

// Send Template Message + Log in DB
router.post("/send-test", async (req, res) => {
  const { to, student_id = null, event_type = "TEST", templateName, bodyParameters = [] } = req.body || {};
  const cleanPhone = normalizePhone(to);

  if (!cleanPhone) {
    return res.status(400).json({ message: "Phone number required." });
  }

  const tpl = templateName || process.env.WHATSAPP_DEFAULT_TEMPLATE || "fee_invoice_alert";
  const lang = process.env.WHATSAPP_TEMPLATE_LANG || "en_US";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN;
  const version = process.env.WHATSAPP_API_VERSION || "v21.0";

  const preview = `Template: ${tpl} | Params: ${(bodyParameters || []).join(", ")}`;

  const logInsert = await query(
    `INSERT INTO whatsapp_logs
      (student_id, phone, event_type, template_name, message_preview, status)
     VALUES (?, ?, ?, ?, ?, 'queued')`,
    [student_id || null, cleanPhone, event_type, tpl, preview]
  );
  const logId = logInsert.insertId;

  if (!phoneNumberId || !accessToken) {
    return res.status(200).json({
      ok: false,
      skipped: true,
      logId,
      message: "Logged as queued. Add WhatsApp API keys in .env to send live.",
    });
  }

  try {
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: cleanPhone,
        type: "template",
        template: {
          name: tpl,
          language: { code: lang },
          ...(bodyParameters.length > 0
            ? {
                components: [
                  {
                    type: "body",
                    parameters: bodyParameters.map((text) => ({ type: "text", text: String(text) })),
                  },
                ],
              }
            : {}),
        },
      }),
    });

    const data = await response.json();
    const wamid = data?.messages?.[0]?.id || null;

    if (!response.ok) {
      const errMsg = data?.error?.message || "WhatsApp API error";
      await query(
        `UPDATE whatsapp_logs SET status = 'failed', error_message = ? WHERE id = ?`,
        [errMsg, logId]
      );
      return res.status(500).json({ ok: false, logId, error: data });
    }

    await query(
      `UPDATE whatsapp_logs SET status = 'sent', wamid = ? WHERE id = ?`,
      [wamid, logId]
    );

    return res.json({ ok: true, logId, wamid, data });
  } catch (err) {
    await query(
      `UPDATE whatsapp_logs SET status = 'failed', error_message = ? WHERE id = ?`,
      [err.message, logId]
    );
    return res.status(500).json({ ok: false, logId, message: err.message });
  }
});

module.exports = router;