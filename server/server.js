// Campus 95 API. Har hissa app/ folder mein hai; order badalna mana hai
// (security guards routes se pehle lagne zaroori hain).
const ctx = {};
require("./app/01-setup")(ctx);
require("./staff")(ctx);
require("./app/02-auth-guards")(ctx);
require("./app/03-teacher-security")(ctx);
require("./app/04-security-gate")(ctx);
require("./app/05-accounts")(ctx);
require("./app/06-people")(ctx);
require("./app/07-courses")(ctx);
require("./app/08-assignments")(ctx);
require("./app/09-classes-attendance")(ctx);
require("./app/10-exams-manage")(ctx);
require("./app/11-exams-student")(ctx);
require("./app/12-exam-grading")(ctx);
require("./app/13-exam-extensions")(ctx);
require("./app/14-exam-expiry")(ctx);
require("./app/15-exam-reports")(ctx);
require("./app/16-support")(ctx);
require("./app/17-invoices")(ctx);
require("./app/18-salary")(ctx);
require("./app/19-documents")(ctx);
require("./app/20-mount")(ctx);
const { app, PORT } = ctx;

if (!process.env.VERCEL) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;