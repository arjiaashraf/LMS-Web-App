module.exports = (ctx) => {

require('dotenv').config();
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');

const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const whatsappRoutes = require("../routes/whatsapp.routes");
const notify = require("../notify");
const app = express();
// Trailing slash aur capital letters wale URL alag maane jayen,
// warna security checks bypass ho sakte hain.
app.set("strict routing", true);
app.set("case sensitive routing", true);
const cron = require("node-cron");
app.use(express.json({
  limit: '50mb',
  // WhatsApp webhook signature check ke liye asli body chahiye
  verify: (req, res, buf) => {
    if (req.url.startsWith('/api/whatsapp/webhook')) req.rawBody = buf;
  },
}));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);


app.use(
  cors({
    origin: [
      "https://lms-web-app-phi.vercel.app",
      "http://localhost:5173",
      "http://localhost:3000"
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
  })
);

const allowedOrigins = (
  process.env.FRONTEND_URL ||
  "http://localhost:5173,http://localhost:5174,https://lms-web-app-phi.vercel.app"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    const cleanOrigin = origin ? origin.replace(/\/+$/, "") : "";
    if (
      !cleanOrigin ||
      allowedOrigins.includes(cleanOrigin) ||
      /^https:\/\/lms-web-app.*\.vercel\.app$/.test(cleanOrigin)
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

// Limit repeated authentication requests.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    message: "Too many login attempts. Try again later.",
  },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    message: "Too many verification requests. Try again later.",
  },
});

app.use("/api/login", loginLimiter);
app.use("/api/register", otpLimiter);
app.use("/api/auth/resend-otp", otpLimiter);
app.use("/api/auth/verify-email", otpLimiter);
app.use("/api/forgot-password", otpLimiter);
app.use("/api/reset-password", otpLimiter);


// PAYMENT RECEIPT UPLOAD CONFIGURATION

const receiptDirectory = process.env.VERCEL
  ? path.join("/tmp", "campus95", "receipts")
  : path.join(__dirname, "..", "uploads", "receipts");

fs.mkdirSync(receiptDirectory, {
  recursive: true,
});


const receiptStorage = multer.memoryStorage();

const receiptUpload = multer({
  storage: receiptStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG and PDF receipts are allowed.'));
    }

    cb(null, true);
  }
});

const useSsl =
  process.env.DB_SSL === "true" ||
  String(process.env.DB_HOST || "").includes("tidbcloud.com");

const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "app_db",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Saare waqt Pakistan time mein. DATE columns seedhi 'YYYY-MM-DD' string.
  timezone: "+05:00",
  dateStrings: ["DATE"],
  ...(useSsl
    ? {
        ssl: {
          minVersion: "TLSv1.2",
          rejectUnauthorized: true,
        },
      }
    : {}),
});

// TiDB Cloud default UTC par hota hai; NOW() ko Pakistan time par rakhein,
// warna exam 5 ghante late khulta hai.
db.on("connection", (connection) => {
  connection.query("SET time_zone = '+05:00'");
});

db.getConnection((err, connection) => {
  if (err) {
    console.error("Database connection failed:", {
      code: err.code,
      message: err.message,
    });
    return;
  }

  console.log("Database connection successful");
  connection.release();
});
/* ========== CAMPUS 95 AUTH HELPERS ========== */

const EMAIL_OTP_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

const mailTransport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 465),
  secure: Number(process.env.SMTP_PORT || 465) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const authQuery = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.query(
      { sql, values: params, timeout: 10000 },
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });

const normalizeEmail = (email) =>
  String(email || '').trim().toLowerCase();

const makeOtp = () =>
  crypto.randomInt(100000, 1000000).toString();

const createLoginToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '2h', algorithm: 'HS256' }
  );
};

Object.assign(ctx, { EMAIL_OTP_MINUTES, MAX_OTP_ATTEMPTS, app, authQuery, bcrypt, createLoginToken, crypto, db, fs, jwt, mailTransport, makeOtp, normalizeEmail, notify, path, receiptDirectory, receiptUpload, whatsappRoutes });
};
