import { Account } from "./account.mjs";

for (const email of process.env.TOUR_ADMINS.split(","))
  await new Account(email, process.env.TOUR_ADMIN_PASSWORD).create();
