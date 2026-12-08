const { randomUUID } = require("crypto");
const prisma = require("../config/database");

function utcDate(year, month, day) {
  return new Date(Date.UTC(year, month, day));
}

function getMonthlyPeriod(today) {
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();

  return {
    periodStart: utcDate(year, month, 1),
    periodEnd: utcDate(year, month + 1, 0),
  };
}

// Calculate an anniversary while handling dates such as February 29.
function anniversaryForYear(startDate, year) {
  const month = startDate.getUTCMonth();
  const originalDay = startDate.getUTCDate();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return utcDate(year, month, Math.min(originalDay, lastDay));
}

function getAnnualPeriod(startDate, today) {
  const startYear = startDate.getUTCFullYear();
  let billingYear = today.getUTCFullYear() - startYear;

  let periodStart = anniversaryForYear(startDate, startYear + billingYear);

  if (periodStart > today) {
    billingYear -= 1;
    periodStart = anniversaryForYear(startDate, startYear + billingYear);
  }

  const nextAnniversary = anniversaryForYear(
    startDate,
    startYear + billingYear + 1,
  );

  const periodEnd = utcDate(
    nextAnniversary.getUTCFullYear(),
    nextAnniversary.getUTCMonth(),
    nextAnniversary.getUTCDate() - 1,
  );

  return { periodStart, periodEnd };
}

function escapeCsv(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

async function generateBulkInvoices(req, res, next) {
  try {
    const now = new Date();
    const today = utcDate(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    );

    const subscriptions = await prisma.subscription.findMany({
      where: {
        archivedAt: null,
        startDate: { lte: today },
      },
      include: {
        owner: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    // Include future-starting subscriptions so they appear in the report as skipped.
    const futureSubscriptions = await prisma.subscription.findMany({
      where: {
        archivedAt: null,
        startDate: { gt: today },
      },
      include: {
        owner: {
          select: { id: true, name: true },
        },
      },
    });

    const results = [];

    for (const subscription of [...subscriptions, ...futureSubscriptions]) {
      if (subscription.startDate > today) {
        results.push({
          subscriptionId: subscription.id,
          customerName: subscription.customerName,
          status: "skipped",
          reason: "Subscription has not started yet.",
        });
        continue;
      }

      try {
        const period =
          subscription.billingCycle === "MONTHLY"
            ? getMonthlyPeriod(today)
            : getAnnualPeriod(subscription.startDate, today);

        const existingInvoice = await prisma.invoice.findFirst({
          where: {
            subscriptionId: subscription.id,
            periodStart: period.periodStart,
            periodEnd: period.periodEnd,
          },
          select: { id: true, invoiceNumber: true },
        });

        if (existingInvoice) {
          results.push({
            subscriptionId: subscription.id,
            customerName: subscription.customerName,
            status: "skipped",
            reason: `Invoice ${existingInvoice.invoiceNumber} already exists for this period.`,
          });
          continue;
        }

        const invoice = await prisma.invoice.create({
          data: {
            invoiceNumber: `INV-${now.getUTCFullYear()}-${randomUUID()
              .slice(0, 8)
              .toUpperCase()}`,
            periodStart: period.periodStart,
            periodEnd: period.periodEnd,
            amount: subscription.price,
            dueDate: period.periodEnd,
            status: "DRAFT",
            subscriptionId: subscription.id,
            createdById: req.user.id,
            history: {
              create: {
                eventType: "CREATED",
                description: "Invoice created through bulk generation.",
                actorId: req.user.id,
              },
            },
          },
        });

        results.push({
          subscriptionId: subscription.id,
          customerName: subscription.customerName,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          status: "generated",
        });
      } catch (error) {
        // A concurrent request may have created the same period's invoice.
        if (error.code === "P2002") {
          results.push({
            subscriptionId: subscription.id,
            customerName: subscription.customerName,
            status: "skipped",
            reason: "An invoice for this billing period already exists.",
          });
        } else {
          results.push({
            subscriptionId: subscription.id,
            customerName: subscription.customerName,
            status: "failed",
            reason: error.message || "Invoice generation failed.",
          });
        }
      }
    }

    const summary = {
      total: results.length,
      generated: results.filter((item) => item.status === "generated").length,
      skipped: results.filter((item) => item.status === "skipped").length,
      failed: results.filter((item) => item.status === "failed").length,
    };

    return res.status(200).json({
      success: true,
      message: "Bulk invoice generation completed.",
      summary,
      results,
    });
  } catch (error) {
    next(error);
  }
}

async function exportReceivables(req, res, next) {
  try {
    const invoices = await prisma.invoice.findMany({
      where: {
        status: "ISSUED",
      },
      include: {
        subscription: {
          include: {
            owner: {
              select: { name: true },
            },
          },
        },
      },
      orderBy: { dueDate: "asc" },
    });

    const headers = [
      "Invoice Number",
      "Customer Name",
      "Billing Email",
      "Plan",
      "Billing Cycle",
      "Owner",
      "Amount",
      "Due Date",
      "Status",
    ];

    const rows = invoices.map((invoice) => [
      invoice.invoiceNumber,
      invoice.subscription.customerName,
      invoice.subscription.billingEmail,
      invoice.subscription.planName,
      invoice.subscription.billingCycle,
      invoice.subscription.owner.name,
      invoice.amount.toString(),
      invoice.dueDate.toISOString().slice(0, 10),
      invoice.status,
    ]);

    const csv = [
      headers.map(escapeCsv).join(","),
      ...rows.map((row) => row.map(escapeCsv).join(",")),
    ].join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="billflow-receivables.csv"',
    );

    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generateBulkInvoices,
  exportReceivables,
};
