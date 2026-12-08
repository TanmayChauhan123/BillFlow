const express = require("express");
const { authenticate } = require("../middleware/auth");
const { authorize } = require("../middleware/authorize");

const {
  getOverdueAlerts,
  dismissOverdueAlert,
} = require("../controllers/alert.controller");

const router = express.Router();

router.use(authenticate);

router.get("/", getOverdueAlerts);

router.patch("/:id/dismiss", authorize("BILLING_ADMIN"), dismissOverdueAlert);

module.exports = router;
