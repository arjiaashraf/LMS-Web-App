// 1) Accountant sirf payments wale kaam kar sakta hai.
// 2) Admin ke har badlao ka record (activity log).
const ensureSchema = require("./schema");

const ACCOUNTANT_ALLOWED = [
  /^\/admin\/(invoices|payroll|salary-slips|expenses|financial-report|monthly-summary|payment-settings|finance-settings|pending-enrollments|verify-enrollment|whatsapp-share|payment-receipt)(\/|$)/,
  /^\/(students|teachers|admin\/courses|admin\/stats)$/,
  /^\/x\/(me|overdue|finance-graph|receipt)(\/|$)/,
  /^\/(login|logout|public\/|payment-settings$|forgot-password$|reset-password$)/,
];
const SECRET_FIELDS = /password|token|secret|code|proof|photo|thumbnail/i;

module.exports = ({ app, jwt, authQuery }) => {
  app.use("/api", async (req, res, next) => {
    const header = String(req.headers.authorization || "");
    if (!header.startsWith("Bearer ")) return next();

    let claim;
    try {
      claim = jwt.verify(header.slice(7), process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
      return next(); // asal auth guard jawab dega
    }
    if (claim.role !== "admin") return next();

    try {
      await ensureSchema(authQuery);
      const [user] = await authQuery("SELECT name, staff_role FROM users WHERE id = ?", [claim.sub]);
      const path = req.path;

      if (user?.staff_role === "accountant" && !ACCOUNTANT_ALLOWED.some((rule) => rule.test(path))) {
        return res.status(403).json({ message: "Accountant ko sirf payments ki ijazat hai." });
      }

      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        res.on("finish", () => {
          if (res.statusCode >= 400) return;
          const detail = Object.entries(req.body || {})
            .filter(([key]) => !SECRET_FIELDS.test(key))
            .map(([key, value]) => `${key}=${typeof value === "object" ? JSON.stringify(value) : value}`)
            .join(", ");
          authQuery(
            "INSERT INTO activity_log (user_id, user_name, action, detail) VALUES (?, ?, ?, ?)",
            [claim.sub, user?.name || "Admin", `${req.method} ${path}`.slice(0, 200), detail.slice(0, 600)]
          ).catch((error) => console.error("Activity log error:", error.message));
        });
      }
      return next();
    } catch (error) {
      console.error("Staff check error:", error);
      return res.status(500).json({ message: "Authorization check failed." });
    }
  });
};
