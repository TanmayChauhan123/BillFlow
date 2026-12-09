const { z } = require("zod");
const prisma = require("../config/database");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format.");

const createSubscriptionSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  billingEmail: z.string().trim().email().max(255),
  planName: z.string().trim().min(2).max(100),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]),
  price: z.coerce.number().positive().max(9999999999.99),
  startDate: dateSchema,
  ownerId: z.string().uuid().optional(),
});

const updateSubscriptionSchema = createSubscriptionSchema
  .omit({ ownerId: true })
  .partial()
  .extend({
    ownerId: z.string().uuid().optional(),
  });

const subscriptionInclude = {
  owner: {
    select: { id: true, name: true, email: true },
  },
  collaborators: {
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
    },
  },
  _count: {
    select: { invoices: true },
  },
};

function dateOnly(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function visibleSubscriptionWhere(user) {
  if (user.role === "BILLING_ADMIN") return {};

  return {
    OR: [
      { ownerId: user.id },
      { collaborators: { some: { userId: user.id } } },
    ],
  };
}

async function findVisibleSubscription(id, user) {
  return prisma.subscription.findFirst({
    where: {
      id,
      ...visibleSubscriptionWhere(user),
    },
    include: subscriptionInclude,
  });
}

function canEditSubscription(subscription, user) {
  return (
    user.role === "BILLING_ADMIN" ||
    subscription.ownerId === user.id ||
    subscription.collaborators.some(
      (collaborator) => collaborator.userId === user.id,
    )
  );
}

// GET /api/subscriptions
// GET /api/subscriptions/account-managers
async function getAccountManagers(req, res, next) {
  try {
    const accountManagers = await prisma.user.findMany({
      where: {
        role: "ACCOUNT_MANAGER",
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return res.json({
      success: true,
      data: accountManagers,
    });
  } catch (error) {
    next(error);
  }
}
async function getSubscriptions(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10),
    );

    const search = String(req.query.search || "").trim();
    const status = String(req.query.archived || "false").toLowerCase();

    const where = {
      ...visibleSubscriptionWhere(req.user),
    };

    if (status === "true") {
      where.archivedAt = { not: null };
    } else if (status !== "all") {
      where.archivedAt = null;
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { customerName: { contains: search, mode: "insensitive" } },
            { billingEmail: { contains: search, mode: "insensitive" } },
            { planName: { contains: search, mode: "insensitive" } },
          ],
        },
      ];
    }

    if (req.user.role === "BILLING_ADMIN" && req.query.ownerId) {
      where.ownerId = String(req.query.ownerId);
    }

    const [subscriptions, total] = await prisma.$transaction([
      prisma.subscription.findMany({
        where,
        include: subscriptionInclude,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.subscription.count({ where }),
    ]);

    return res.json({
      success: true,
      data: subscriptions,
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

// GET /api/subscriptions/:id
async function getSubscriptionById(req, res, next) {
  try {
    const subscription = await findVisibleSubscription(req.params.id, req.user);

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found or you do not have access.",
      });
    }

    const invoices = await prisma.invoice.findMany({
      where: { subscriptionId: subscription.id },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({
      success: true,
      data: { ...subscription, invoices },
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/subscriptions
async function createSubscription(req, res, next) {
  try {
    const parsed = createSubscriptionSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const data = parsed.data;

    // Account Managers can only create subscriptions under their own account.
    const ownerId =
      req.user.role === "BILLING_ADMIN"
        ? data.ownerId || req.user.id
        : req.user.id;

    const owner = await prisma.user.findFirst({
      where: {
        id: ownerId,
        role: "ACCOUNT_MANAGER",
      },
      select: { id: true },
    });

    if (!owner) {
      return res.status(400).json({
        success: false,
        message: "The selected owner must be an Account Manager.",
      });
    }

    const subscription = await prisma.subscription.create({
      data: {
        customerName: data.customerName,
        billingEmail: data.billingEmail.toLowerCase(),
        planName: data.planName,
        billingCycle: data.billingCycle,
        price: data.price.toFixed(2),
        startDate: dateOnly(data.startDate),
        ownerId,
      },
      include: subscriptionInclude,
    });

    return res.status(201).json({
      success: true,
      message: "Subscription created successfully.",
      data: subscription,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/subscriptions/:id
async function updateSubscription(req, res, next) {
  try {
    const parsed = updateSubscriptionSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const subscription = await findVisibleSubscription(req.params.id, req.user);

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found or you do not have access.",
      });
    }

    if (!canEditSubscription(subscription, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You cannot edit this subscription.",
      });
    }

    if (subscription.archivedAt) {
      return res.status(400).json({
        success: false,
        message: "Archived subscriptions cannot be edited. Restore it first.",
      });
    }

    const data = parsed.data;

    if (data.ownerId && req.user.role !== "BILLING_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only Billing Admins can change the subscription owner.",
      });
    }

    if (data.ownerId) {
      const newOwner = await prisma.user.findFirst({
        where: { id: data.ownerId, role: "ACCOUNT_MANAGER" },
        select: { id: true },
      });

      if (!newOwner) {
        return res.status(400).json({
          success: false,
          message: "The selected owner must be an Account Manager.",
        });
      }
    }

    const updateData = { ...data };

    if (updateData.price !== undefined) {
      updateData.price = updateData.price.toFixed(2);
    }

    if (updateData.startDate) {
      updateData.startDate = dateOnly(updateData.startDate);
    }

    if (updateData.billingEmail) {
      updateData.billingEmail = updateData.billingEmail.toLowerCase();
    }

    const updated = await prisma.subscription.update({
      where: { id: subscription.id },
      data: updateData,
      include: subscriptionInclude,
    });

    return res.json({
      success: true,
      message: "Subscription updated successfully.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/subscriptions/:id/archive
async function archiveSubscription(req, res, next) {
  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: req.params.id },
      select: { id: true, archivedAt: true },
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found.",
      });
    }

    if (subscription.archivedAt) {
      return res.status(400).json({
        success: false,
        message: "This subscription is already archived.",
      });
    }

    const updated = await prisma.subscription.update({
      where: { id: subscription.id },
      data: { archivedAt: new Date() },
    });

    return res.json({
      success: true,
      message: "Subscription archived successfully.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/subscriptions/:id/restore
async function restoreSubscription(req, res, next) {
  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: req.params.id },
      select: { id: true, archivedAt: true },
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found.",
      });
    }

    if (!subscription.archivedAt) {
      return res.status(400).json({
        success: false,
        message: "This subscription is not archived.",
      });
    }

    const updated = await prisma.subscription.update({
      where: { id: subscription.id },
      data: { archivedAt: null },
    });

    return res.json({
      success: true,
      message: "Subscription restored successfully.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/subscriptions/:id/collaborators
// Billing Admin replaces the collaborator list for a subscription.
async function updateCollaborators(req, res, next) {
  try {
    const schema = z.object({
      userIds: z.array(z.string().uuid()).max(50),
    });

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const subscription = await prisma.subscription.findUnique({
      where: { id: req.params.id },
      select: { id: true, ownerId: true },
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found.",
      });
    }

    const userIds = [...new Set(parsed.data.userIds)];

    if (userIds.includes(subscription.ownerId)) {
      return res.status(400).json({
        success: false,
        message: "The subscription owner cannot also be a collaborator.",
      });
    }

    const validUsers = await prisma.user.findMany({
      where: {
        id: { in: userIds },
        role: "ACCOUNT_MANAGER",
      },
      select: { id: true },
    });

    if (validUsers.length !== userIds.length) {
      return res.status(400).json({
        success: false,
        message: "Every collaborator must be a valid Account Manager.",
      });
    }

    await prisma.$transaction([
      prisma.subscriptionCollaborator.deleteMany({
        where: { subscriptionId: subscription.id },
      }),
      ...(userIds.length
        ? [
            prisma.subscriptionCollaborator.createMany({
              data: userIds.map((userId) => ({
                subscriptionId: subscription.id,
                userId,
              })),
            }),
          ]
        : []),
    ]);

    const updated = await prisma.subscription.findUnique({
      where: { id: subscription.id },
      include: subscriptionInclude,
    });

    return res.json({
      success: true,
      message: "Collaborators updated successfully.",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAccountManagers,
  getSubscriptions,
  getSubscriptionById,
  createSubscription,
  updateSubscription,
  archiveSubscription,
  restoreSubscription,
  updateCollaborators,
};
