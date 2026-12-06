require("dotenv").config();

const bcrypt = require("bcryptjs");
const prisma = require("../src/config/database");

const users = [
  {
    name: "BillFlow Admin",
    email: "admin@billflow.demo",
    password: "Admin@12345",
    role: "BILLING_ADMIN",
  },
  {
    name: "Alex Morgan",
    email: "alex@billflow.demo",
    password: "Alex@12345",
    role: "ACCOUNT_MANAGER",
  },
  {
    name: "Sarah Chen",
    email: "sarah@billflow.demo",
    password: "Sarah@12345",
    role: "ACCOUNT_MANAGER",
  },
];

async function main() {
  for (const item of users) {
    const hashedPassword = await bcrypt.hash(item.password, 12);

    await prisma.user.upsert({
      where: { email: item.email },
      update: {
        name: item.name,
        password: hashedPassword,
        role: item.role,
      },
      create: {
        name: item.name,
        email: item.email,
        password: hashedPassword,
        role: item.role,
      },
    });
  }

  console.log("BillFlow demo users seeded successfully.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
