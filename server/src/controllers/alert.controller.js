const prisma = require("../config/database");

function getUtcToday() {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

function sameDate(first, second) {
  return first.toISOString().slice(0, 10) === second.toISOString().slice(0, 10);
}

async function getOverdueAlerts(req, res, next) {
  try {
    const today = getUtcToday();

    const subscriptionScope =
      req.user.role === "BILLING_ADMIN"
        ? {}
        : {
            OR: [
              { ownerId: req.user.id },
              {
                collaborators: {
                  some: { userId: req.user.id },
                },
              },
            ],
          };

    const invoices = await prisma.invoice.findMany({
      where: {
        status: "ISSUED",
        dueDate: { lt: today },
        subscription: subscriptionScope,
      },
      include: {
        subscription: {
          select: {
            id: true,
            customerName: true,
            billingEmail: true,
            planName: true,
            owner: {
              select: { id: true, name: true },
            },
          },
        },
        dismissals: {
          select: {
            dismissedDueDate: true,
          },
        },
      },
      orderBy: { dueDate: "asc" },
    });

    // A dismissal applies only to the due date that was overdue when dismissed.
    const alerts = invoices
      .filter(
        (invoice) =>
          !invoice.dismissals.some((dismissal) =>
            sameDate(dismissal.dismissedDueDate, invoice.dueDate),
          ),
      )
      .map((invoice) => ({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.amount.toString(),
        dueDate: invoice.dueDate,
        daysOverdue: Math.floor(
          (today.getTime() - invoice.dueDate.getTime()) / 86400000,
        ),
        customerName: invoice.subscription.customerName,
        billingEmail: invoice.subscription.billingEmail,
        planName: invoice.subscription.planName,
        owner: invoice.subscription.owner,
      }));

    return res.status(200).json({
      success: true,
      count: alerts.length,
      alerts,
    });
  } catch (error) {
    next(error);
  }
}

async function dismissOverdueAlert(req, res, next) {
  try {
    const { id } = req.params;
    const today = getUtcToday();

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        dueDate: true,
      },
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    if (invoice.status !== "ISSUED" || invoice.dueDate >= today) {
      return res.status(400).json({
        success: false,
        message: "Only currently overdue issued invoices can be dismissed.",
      });
    }

    try {
      await prisma.alertDismissal.create({
        data: {
          invoiceId: invoice.id,
          dismissedDueDate: invoice.dueDate,
          dismissedById: req.user.id,
        },
      });
    } catch (error) {
      if (error.code !== "P2002") {
        throw error;
      }
      // Already dismissed for this due date; treat as successful.
    }

    return res.status(200).json({
      success: true,
      message: "Overdue alert dismissed.",
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getOverdueAlerts,
  dismissOverdueAlert,
};
