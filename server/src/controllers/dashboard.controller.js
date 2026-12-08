const prisma = require("../config/database");

function getUtcMonthStart(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function getUtcWeekStart(date) {
  const day = date.getUTCDay();
  const difference = day === 0 ? 6 : day - 1;

  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - difference,
    ),
  );
}

function toCents(value) {
  return Math.round(Number(value || 0) * 100);
}

function fromCents(value) {
  return value / 100;
}

async function getDashboard(req, res, next) {
  try {
    const user = req.user;

    // Billing Admin sees all subscriptions.
    // Account Managers see subscriptions they own or collaborate on.
    const subscriptionScope =
      user.role === "BILLING_ADMIN"
        ? {}
        : {
            OR: [
              { ownerId: user.id },
              {
                collaborators: {
                  some: { userId: user.id },
                },
              },
            ],
          };

    const subscriptions = await prisma.subscription.findMany({
      where: subscriptionScope,
      select: {
        id: true,
        customerName: true,
        billingEmail: true,
        planName: true,
        archivedAt: true,
      },
    });

    const subscriptionIds = subscriptions.map((item) => item.id);

    const invoices =
      subscriptionIds.length > 0
        ? await prisma.invoice.findMany({
            where: {
              subscriptionId: { in: subscriptionIds },
            },
            include: {
              subscription: {
                select: {
                  customerName: true,
                  planName: true,
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : [];

    const invoiceIds = invoices.map((invoice) => invoice.id);

    const now = new Date();
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    const monthStart = getUtcMonthStart(now);
    const nextMonthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );

    // Start of the current week and the seven preceding weeks.
    const currentWeekStart = getUtcWeekStart(now);
    const eightWeeksStart = new Date(currentWeekStart);
    eightWeeksStart.setUTCDate(eightWeeksStart.getUTCDate() - 49);

    let issuedEvents = [];
    let paidEvents = [];

    if (invoiceIds.length > 0) {
      [issuedEvents, paidEvents] = await Promise.all([
        prisma.invoiceHistory.findMany({
          where: {
            invoiceId: { in: invoiceIds },
            eventType: "STATUS_CHANGED",
            newStatus: "ISSUED",
            createdAt: {
              gte: monthStart,
              lt: nextMonthStart,
            },
          },
          select: { id: true },
        }),

        prisma.invoiceHistory.findMany({
          where: {
            invoiceId: { in: invoiceIds },
            eventType: "STATUS_CHANGED",
            newStatus: "PAID",
            createdAt: { gte: eightWeeksStart },
          },
          include: {
            invoice: {
              select: { amount: true },
            },
          },
        }),
      ]);
    }

    const issuedInvoices = invoices.filter(
      (invoice) => invoice.status === "ISSUED",
    );

    const overdueInvoices = issuedInvoices.filter(
      (invoice) => invoice.dueDate < today,
    );

    const revenueCollectedThisMonth = fromCents(
      paidEvents
        .filter(
          (event) =>
            event.createdAt >= monthStart && event.createdAt < nextMonthStart,
        )
        .reduce((total, event) => total + toCents(event.invoice.amount), 0),
    );

    const receivables = fromCents(
      issuedInvoices.reduce(
        (total, invoice) => total + toCents(invoice.amount),
        0,
      ),
    );

    const overdueAmount = fromCents(
      overdueInvoices.reduce(
        (total, invoice) => total + toCents(invoice.amount),
        0,
      ),
    );

    // Invoice status breakdown.
    const statusBreakdown = ["DRAFT", "ISSUED", "PAID", "VOID"].map(
      (status) => ({
        status,
        count: invoices.filter((invoice) => invoice.status === status).length,
      }),
    );

    // Invoice and collected revenue breakdown by subscription plan.
    const planMap = new Map();

    for (const invoice of invoices) {
      const planName = invoice.subscription.planName;

      if (!planMap.has(planName)) {
        planMap.set(planName, {
          planName,
          invoiceCount: 0,
          totalAmount: 0,
          collectedAmount: 0,
        });
      }

      const plan = planMap.get(planName);
      plan.invoiceCount += 1;
      plan.totalAmount += toCents(invoice.amount);

      if (invoice.status === "PAID") {
        plan.collectedAmount += toCents(invoice.amount);
      }
    }

    for (const plan of planMap.values()) {
      plan.totalAmount = fromCents(plan.totalAmount);
      plan.collectedAmount = fromCents(plan.collectedAmount);
    }

    const planBreakdown = Array.from(planMap.values()).sort(
      (a, b) => b.totalAmount - a.totalAmount,
    );

    // Weekly collected revenue for the last eight weeks.
    const weeklyRevenue = [];

    for (let i = 0; i < 8; i += 1) {
      const weekStart = new Date(eightWeeksStart);
      weekStart.setUTCDate(weekStart.getUTCDate() + i * 7);

      const weekEnd = new Date(weekStart);
      weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);

      const amount = fromCents(
        paidEvents
          .filter(
            (event) =>
              event.createdAt >= weekStart && event.createdAt < weekEnd,
          )
          .reduce((total, event) => total + toCents(event.invoice.amount), 0),
      );

      weeklyRevenue.push({
        weekStart: weekStart.toISOString().slice(0, 10),
        revenue: amount,
      });
    }

    const recentInvoices = invoices.slice(0, 5).map((invoice) => ({
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      customerName: invoice.subscription.customerName,
      planName: invoice.subscription.planName,
      amount: fromCents(toCents(invoice.amount)),
      status: invoice.status,
      dueDate: invoice.dueDate,
      createdAt: invoice.createdAt,
    }));

    return res.status(200).json({
      success: true,
      data: {
        metrics: {
          totalSubscriptions: subscriptions.length,
          activeSubscriptions: subscriptions.filter(
            (subscription) => !subscription.archivedAt,
          ).length,
          invoicesIssuedThisMonth: issuedEvents.length,
          revenueCollectedThisMonth,
          receivables,
          overdueInvoices: overdueInvoices.length,
          overdueAmount,
        },
        statusBreakdown,
        planBreakdown,
        weeklyRevenue,
        recentInvoices,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { getDashboard };
