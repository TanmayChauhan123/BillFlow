const express = require("express");
const { authenticate } = require("../middleware/auth");
const { authorize } = require("../middleware/authorize");

const {
  generateBulkInvoices,
  exportReceivables,
} = require("../controllers/billing.controller");

const router = express.Router();

router.use(authenticate);

router.post("/bulk-generate", authorize("BILLING_ADMIN"), generateBulkInvoices);

router.get(
  "/receivables/export",
  authorize("BILLING_ADMIN"),
  exportReceivables,
);

module.exports = router;
