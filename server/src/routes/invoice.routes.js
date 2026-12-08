const express = require("express");

const { authenticate } = require("../middleware/auth");
const { authorize } = require("../middleware/authorize");

const {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  issueInvoice,
  markInvoicePaid,
  voidInvoice,
  createCreditNote,
  addInvoiceNote,
} = require("../controllers/invoice.controller");
const router = express.Router();

router.use(authenticate);

router.get("/", getInvoices);
router.post("/", createInvoice);

router.get("/:id", getInvoiceById);
router.patch("/:id", updateInvoice);
router.post("/:id/notes", addInvoiceNote);

// Billing Admin only.
router.patch("/:id/issue", authorize("BILLING_ADMIN"), issueInvoice);
router.patch("/:id/pay", authorize("BILLING_ADMIN"), markInvoicePaid);
// Billing Admin only.
router.patch("/:id/void", authorize("BILLING_ADMIN"), voidInvoice);
router.post("/:id/credit-notes", authorize("BILLING_ADMIN"), createCreditNote);
module.exports = router;
