// Database ka backup:  npm run backup
// File server/backups/ mein banti hai (.sql.gz). Ise kisi mehfooz jagah rakhein.
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const mysql = require("mysql2/promise");

(async () => {
  const useSsl = process.env.DB_SSL === "true" ||
    String(process.env.DB_HOST || "").includes("tidbcloud.com");
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "app_db",
    dateStrings: true,
    ...(useSsl ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } } : {}),
  });

  const out = ["SET FOREIGN_KEY_CHECKS=0;"];
  const [tables] = await db.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
  for (const row of tables) {
    const table = Object.values(row)[0];
    const [[create]] = await db.query("SHOW CREATE TABLE ??", [table]);
    out.push(`DROP TABLE IF EXISTS ${mysql.escapeId(table)};`, `${create["Create Table"]};`);
    const [rows] = await db.query({ sql: "SELECT * FROM ??", values: [table], typeCast(field, next) {
      // JSON ko text hi rakhein
      return field.type === "JSON" ? field.string("utf8") : next();
    } });
    for (const record of rows) {
      const columns = Object.keys(record).map((c) => mysql.escapeId(c)).join(", ");
      const values = Object.values(record).map((v) => mysql.escape(v)).join(", ");
      out.push(`INSERT INTO ${mysql.escapeId(table)} (${columns}) VALUES (${values});`);
    }
    console.log(`${table}: ${rows.length} rows`);
  }
  out.push("SET FOREIGN_KEY_CHECKS=1;");
  await db.end();

  const directory = path.join(__dirname, "..", "backups");
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, `campus95-${new Date().toISOString().replace(/[:.]/g, "-")}.sql.gz`);
  fs.writeFileSync(file, zlib.gzipSync(out.join("\n")));
  console.log(`Backup ready: ${file}`);
})().catch((error) => {
  console.error("Backup failed:", error.message);
  process.exit(1);
});
