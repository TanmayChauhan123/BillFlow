const express = require("express");

const { authenticate } = require("../middleware/auth");
const { authorize } = require("../middleware/authorize");

const {
  getAccountManagers,
  getSubscriptions,
  getSubscriptionById,
  createSubscription,
  updateSubscription,
  archiveSubscription,
  restoreSubscription,
  updateCollaborators,
} = require("../controllers/subscription.controller");

const router = express.Router();

// All subscription routes require authentication.
router.use(authenticate);

router.get("/", getSubscriptions);
router.post("/", createSubscription);
router.get("/account-managers", authorize("BILLING_ADMIN"), getAccountManagers);

router.get("/:id", getSubscriptionById);
router.patch("/:id", updateSubscription);

// Billing Admin only.
router.patch("/:id/archive", authorize("BILLING_ADMIN"), archiveSubscription);

router.patch("/:id/restore", authorize("BILLING_ADMIN"), restoreSubscription);

router.put(
  "/:id/collaborators",
  authorize("BILLING_ADMIN"),
  updateCollaborators,
);

module.exports = router;
