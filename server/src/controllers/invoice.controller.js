const { z } = require("zod");
const { randomUUID } = require("crypto");
const prisma = require("../config/database");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.");

const moneySchema = z
  .union([z.string(), z.number()])
  .transform(String)
  .refine(
    (value) => /^\d{1,10}(\.\d{1,2})?$/.test(value) && Number(value) > 0,
    "Amount must be a positive number with at most two decimal places.",
  );

const createInvoiceSchema = z.object({
  subscriptionId: z.string().uuid(),
  periodStart: dateSchema,
  periodEnd: dateSchema,
  amount: moneySchema,
  dueDate: dateSchema,
});

const updateInvoiceSchema = z
  .object({
    amount: moneySchema.optional(),
    dueDate: dateSchema.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "Provide at least one field to update.",
  );
const voidInvoiceSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const creditNoteSchema = z.object({
  amount: moneySchema,
  reason: z.string().trim().min(3).max(500),
});
const invoiceNoteSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

const dateOnly = (value) => new Date(`${value}T00:00:00.000Z`);

const invoiceInclude = {
  subscription: {
    include: {
      owner: { select: { id: true, name: true, email: true } },
      collaborators: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  },
  createdBy: { select: { id: true, name: true, email: true } },
  creditNotes: {
    include: {
      createdBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  },
};

function visibleSubscriptionWhere(user) {
  if (user.role === "BILLING_ADMIN") return {};

  return {
    OR: [
      { ownerId: user.id },
      { collaborators: { some: { userId: user.id } } },
    ],
  };
}

async function findVisibleInvoice(invoiceId, user) {
  return prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      subscription: visibleSubscriptionWhere(user),
    },
    include: invoiceInclude,
  });
}

function canManageSubscription(subscription, user) {
  return (
    user.role === "BILLING_ADMIN" ||
    subscription.ownerId === user.id ||
    subscription.collaborators.some((item) => item.userId === user.id)
  );
}

function isValidDateRange(start, end) {
  return start.getTime() <= end.getTime();
}

// POST /api/invoices
async function createInvoice(req, res, next) {
  try {
    const parsed = createInvoiceSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const data = parsed.data;
    const periodStart = dateOnly(data.periodStart);
    const periodEnd = dateOnly(data.periodEnd);
    const dueDate = dateOnly(data.dueDate);

    if (!isValidDateRange(periodStart, periodEnd)) {
      return res.status(400).json({
        success: false,
        message: "Period end must be on or after period start.",
      });
    }

    const subscription = await prisma.subscription.findFirst({
      where: {
        id: data.subscriptionId,
        ...visibleSubscriptionWhere(req.user),
      },
      include: { collaborators: true },
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found or you do not have access.",
      });
    }

    if (subscription.archivedAt) {
      return res.status(400).json({
        success: false,
        message: "Cannot create an invoice for an archived subscription.",
      });
    }

    if (!canManageSubscription(subscription, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You cannot create invoices for this subscription.",
      });
    }

    const invoiceNumber = `INV-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;

    const invoice = await prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          invoiceNumber,
          periodStart,
          periodEnd,
          amount: data.amount,
          dueDate,
          subscriptionId: subscription.id,
          createdById: req.user.id,
        },
        include: invoiceInclude,
      });

      await tx.invoiceHistory.create({
        data: {
          invoiceId: created.id,
          actorId: req.user.id,
          eventType: "CREATED",
          description: `Invoice ${created.invoiceNumber} was created as a draft.`,
          metadata: {
            amount: data.amount,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            dueDate: data.dueDate,
          },
        },
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Draft invoice created successfully.",
      data: invoice,
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message:
          "An invoice already exists for this subscription and billing period.",
      });
    }
    next(error);
  }
}

// GET /api/invoices
async function getInvoices(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10),
    );
    const skip = (page - 1) * limit;

    const allowedSortFields = ["dueDate", "amount", "status", "createdAt"];
    const sortBy = allowedSortFields.includes(req.query.sortBy)
      ? req.query.sortBy
      : "dueDate";
    const sortOrder = req.query.sortOrder === "desc" ? "desc" : "asc";

    const subscriptionConditions = [
      { subscription: visibleSubscriptionWhere(req.user) },
    ];

    if (req.query.ownerId && req.user.role === "BILLING_ADMIN") {
      subscriptionConditions.push({
        subscription: { ownerId: req.query.ownerId },
      });
    }

    if (req.query.search?.trim()) {
      const search = req.query.search.trim();

      subscriptionConditions.push({
        subscription: {
          OR: [
            { customerName: { contains: search, mode: "insensitive" } },
            { billingEmail: { contains: search, mode: "insensitive" } },
          ],
        },
      });
    }

    const where = { AND: subscriptionConditions };

    if (req.query.status) {
      if (!["DRAFT", "ISSUED", "PAID", "VOID"].includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice status filter.",
        });
      }

      where.status = req.query.status;
    }

    if (req.query.overdue === "true") {
      where.status = "ISSUED";
      where.dueDate = {
        lt: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`),
      };
    }

    const [invoices, total] = await prisma.$transaction([
      prisma.invoice.findMany({
        where,
        include: invoiceInclude,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    return res.json({
      success: true,
      data: invoices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/invoices/:id
async function getInvoiceById(req, res, next) {
  try {
    const invoice = await findVisibleInvoice(req.params.id, req.user);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found or you do not have access.",
      });
    }

    const [history, notes] = await Promise.all([
      prisma.invoiceHistory.findMany({
        where: { invoiceId: invoice.id },
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.invoiceNote.findMany({
        where: { invoiceId: invoice.id },
        include: {
          author: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return res.json({
      success: true,
      data: { ...invoice, history, notes },
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/invoices/:id

async function updateInvoice(req, res, next) {
  try {
    const parsed = updateInvoiceSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const invoice = await findVisibleInvoice(req.params.id, req.user);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found or you do not have access.",
      });
    }

    if (!canManageSubscription(invoice.subscription, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You cannot edit this invoice.",
      });
    }

    if (invoice.status === "PAID" || invoice.status === "VOID") {
      return res.status(400).json({
        success: false,
        message: "Paid or void invoices cannot be edited.",
      });
    }

    if (invoice.status !== "DRAFT" && parsed.data.amount !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Invoice amount is locked after the invoice is issued.",
      });
    }

    const updateData = {};

    if (parsed.data.amount !== undefined) {
      updateData.amount = parsed.data.amount;
    }

    if (parsed.data.dueDate !== undefined) {
      updateData.dueDate = dateOnly(parsed.data.dueDate);
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.invoice.update({
          where: { id: invoice.id },
          data: updateData,
        });

        if (parsed.data.dueDate !== undefined) {
          await tx.invoiceHistory.create({
            data: {
              invoiceId: invoice.id,
              actorId: req.user.id,
              eventType: "DUE_DATE_CHANGED",
              description: `Due date changed to ${parsed.data.dueDate}.`,
              metadata: {
                oldDueDate: invoice.dueDate.toISOString().slice(0, 10),
                newDueDate: parsed.data.dueDate,
              },
            },
          });
        }
      },
      {
        maxWait: 10000,
        timeout: 15000,
      },
    );

    const updated = await findVisibleInvoice(invoice.id, req.user);

    return res.json({
      success: true,
      message: "Invoice updated successfully.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/invoices/:id/issue
async function issueInvoice(req, res, next) {
  try {
    const invoice = await findVisibleInvoice(req.params.id, req.user);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found or you do not have access.",
      });
    }

    if (req.user.role !== "BILLING_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only Billing Admins can issue invoices.",
      });
    }

    if (invoice.status !== "DRAFT") {
      return res.status(400).json({
        success: false,
        message: `Only draft invoices can be issued. Current status: ${invoice.status}.`,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.invoice.update({
        where: { id: invoice.id },
        data: { status: "ISSUED" },
        include: invoiceInclude,
      });

      await tx.invoiceHistory.create({
        data: {
          invoiceId: invoice.id,
          actorId: req.user.id,
          eventType: "STATUS_CHANGED",
          oldStatus: "DRAFT",
          newStatus: "ISSUED",
          description: "Invoice issued.",
        },
      });

      return result;
    });

    return res.json({
      success: true,
      message: "Invoice issued successfully.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/invoices/:id/pay
async function markInvoicePaid(req, res, next) {
  try {
    const invoice = await findVisibleInvoice(req.params.id, req.user);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found or you do not have access.",
      });
    }

    if (req.user.role !== "BILLING_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only Billing Admins can mark invoices as paid.",
      });
    }

    if (invoice.status !== "ISSUED") {
      return res.status(400).json({
        success: false,
        message: `Only issued invoices can be marked as paid. Current status: ${invoice.status}.`,
      });
    }

    // Keep the transaction small: update status and record history.
    await prisma.$transaction(
      async (tx) => {
        await tx.invoice.update({
          where: { id: invoice.id },
          data: { status: "PAID" },
        });

        await tx.invoiceHistory.create({
          data: {
            invoiceId: invoice.id,
            actorId: req.user.id,
            eventType: "STATUS_CHANGED",
            oldStatus: "ISSUED",
            newStatus: "PAID",
            description: "Invoice marked as paid.",
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 15000,
      },
    );

    // Fetch related data after the transaction commits.
    const updated = await findVisibleInvoice(invoice.id, req.user);

    return res.json({
      success: true,
      message: "Invoice marked as paid.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/invoices/:id/void
async function voidInvoice(req, res, next) {
  try {
    const parsed = voidInvoiceSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const invoice = await findVisibleInvoice(req.params.id, req.user);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found or you do not have access.",
      });
    }

    if (req.user.role !== "BILLING_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only Billing Admins can void invoices.",
      });
    }

    if (!["DRAFT", "ISSUED"].includes(invoice.status)) {
      return res.status(400).json({
        success: false,
        message: "Only draft or issued invoices can be voided.",
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: "VOID",
          voidReason: parsed.data.reason,
        },
        include: invoiceInclude,
      });

      await tx.invoiceHistory.create({
        data: {
          invoiceId: invoice.id,
          actorId: req.user.id,
          eventType: "STATUS_CHANGED",
          oldStatus: invoice.status,
          newStatus: "VOID",
          description: `Invoice voided. Reason: ${parsed.data.reason}`,
          metadata: { reason: parsed.data.reason },
        },
      });

      return result;
    });

    return res.json({
      success: true,
      message: "Invoice voided successfully.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/invoices/:id/credit-notes
async function createCreditNote(req, res, next) {
  try {
    const parsed = creditNoteSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const invoice = await findVisibleInvoice(req.params.id, req.user);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found or you do not have access.",
      });
    }

    if (req.user.role !== "BILLING_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only Billing Admins can create credit notes.",
      });
    }

    if (invoice.status !== "PAID") {
      return res.status(400).json({
        success: false,
        message: "Credit notes can only be created for paid invoices.",
      });
    }

    // Work in integer cents to avoid floating-point money calculations.
    const toCents = (value) => {
      const [whole, fraction = ""] = value.toString().split(".");
      return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    };

    const alreadyCredited = invoice.creditNotes.reduce(
      (total, note) => total + toCents(note.amount),
      0,
    );

    const requestedAmount = toCents(parsed.data.amount);
    const remainingAmount = toCents(invoice.amount) - alreadyCredited;

    if (requestedAmount > remainingAmount) {
      return res.status(400).json({
        success: false,
        message:
          "Credit note amount cannot exceed the remaining invoice amount.",
      });
    }

    const creditNote = await prisma.$transaction(async (tx) => {
      const created = await tx.creditNote.create({
        data: {
          invoiceId: invoice.id,
          createdById: req.user.id,
          amount: parsed.data.amount,
          reason: parsed.data.reason,
        },
        include: {
          createdBy: {
            select: { id: true, name: true },
          },
        },
      });

      await tx.invoiceHistory.create({
        data: {
          invoiceId: invoice.id,
          actorId: req.user.id,
          eventType: "CREDIT_NOTE_CREATED",
          description: `Credit note created for ${parsed.data.amount}. Reason: ${parsed.data.reason}`,
          metadata: {
            amount: parsed.data.amount,
            reason: parsed.data.reason,
          },
        },
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Credit note created successfully.",
      data: creditNote,
    });
  } catch (error) {
    next(error);
  }
}
// POST /api/invoices/:id/notes
async function addInvoiceNote(req, res, next) {
  try {
    const parsed = invoiceNoteSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const invoice = await findVisibleInvoice(req.params.id, req.user);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found or you do not have access.",
      });
    }

    const note = await prisma.$transaction(async (tx) => {
      const created = await tx.invoiceNote.create({
        data: {
          invoiceId: invoice.id,
          authorId: req.user.id,
          content: parsed.data.content,
        },
        include: {
          author: {
            select: { id: true, name: true },
          },
        },
      });

      await tx.invoiceHistory.create({
        data: {
          invoiceId: invoice.id,
          actorId: req.user.id,
          eventType: "NOTE_ADDED",
          description: "An internal note was added to the invoice.",
          metadata: {
            noteId: created.id,
            content: created.content,
          },
        },
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Invoice note added successfully.",
      data: note,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  issueInvoice,
  markInvoicePaid,
  voidInvoice,
  createCreditNote,
  addInvoiceNote,
};
