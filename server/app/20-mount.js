module.exports = (ctx) => {
const { app, authQuery, authenticateToken, authorizeRoles, buildInvoicePdfBuffer, buildSalarySlipPdfBuffer, formatSalaryMonthLabel, notify, processExpiredExams, runAutoLockCheck, whatsappRoutes } = ctx;

require("../features").register(app, ctx);

require("../jobs").register(app, {
  mailTransport: ctx.mailTransport,
  authQuery,
  authenticateToken,
  processExpiredExams,
  runAutoLockCheck,
});

notify.register(app, {
  authQuery,
  buildInvoicePdfBuffer,
  buildSalarySlipPdfBuffer,
  formatSalaryMonthLabel,
});

app.use("/api/whatsapp", (req, res, next) => {
  if (req.path === "/webhook") {
    return whatsappRoutes(req, res, next);
  }
  return authenticateToken(req, res, () => {
    authorizeRoles("admin")(req, res, () => whatsappRoutes(req, res, next));
  });
});

// START SERVER
const PORT = process.env.PORT || 5000;
};
