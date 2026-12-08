import dotenv from "dotenv";
import path from "path";
import { connectDB, disconnectDB } from "../src/config/prisma";
import { BootstrapService } from "../src/services/BootstrapService";

dotenv.config({ path: path.join(__dirname, "../.env") });
dotenv.config();

async function main() {
  await connectDB();
  const { tenantId } = await BootstrapService.ensureDefaults();
  console.log(`[Prisma Seed] Default tenant, stock locations, metal rates, expense heads, and admin user ready (tenantId=${tenantId}).`);
  await disconnectDB();
}

main().catch(async (err) => {
  console.error("[Prisma Seed Error]", err);
  await disconnectDB();
  process.exit(1);
});
