import bcrypt from "bcryptjs";
import { prisma, DbClient } from "../config/prisma";

const DEFAULT_TENANT_CODE = process.env.DEFAULT_TENANT_CODE || "default-tenant";
const DEFAULT_TENANT_NAME = process.env.DEFAULT_TENANT_NAME || "Ankit Jewellers";

const DEFAULT_LOCATIONS = [
  { locationId: "MAIN_VAULT", name: "HQ Vault", type: "Warehouse", city: "Indore", isDefault: true },
  { locationId: "SHOWROOM_01", name: "Main Showroom", type: "Showroom", city: "Indore", isDefault: false },
  { locationId: "GODOWN_01", name: "Central Godown", type: "Godown", city: "Indore", isDefault: false },
];

const DEFAULT_METAL_RATES = [
  { metal: "Gold 24K", purity: 99.9, rate: 7250, unit: "per g", change: 0, updated: "Just now", locked: false },
  { metal: "Gold 22K", purity: 91.6, rate: 6680, unit: "per g", change: 0, updated: "Just now", locked: false },
  { metal: "Gold 18K", purity: 75.0, rate: 5460, unit: "per g", change: 0, updated: "Just now", locked: false },
  { metal: "Silver 999", purity: 99.9, rate: 85, unit: "per g", change: 0, updated: "Just now", locked: false },
];

const DEFAULT_EXPENSE_HEADS = [
  { code: "EXP-ACC-001", name: "Refining & Assaying Charges", group: "EXPENSES (DIRECT)" },
  { code: "EXP-ACC-002", name: "Hallmarking Charges (BIS)", group: "EXPENSES (DIRECT)" },
  { code: "EXP-ACC-003", name: "Melting Loss & Touch Expenses", group: "EXPENSES (DIRECT)" },
  { code: "EXP-ACC-004", name: "Karigar Labour & Making Fees", group: "EXPENSES (DIRECT)" },
  { code: "EXP-ACC-005", name: "Diamond & Gemstone Certification", group: "EXPENSES (DIRECT)" },
  { code: "EXP-ACC-006", name: "Inward Freight & Courier Charges", group: "EXPENSES (DIRECT)" },
  { code: "EXP-ACC-007", name: "Showroom / Office Rent", group: "EXPENSES (INDIRECT)" },
  { code: "EXP-ACC-008", name: "Electricity & Power Utility Bills", group: "EXPENSES (INDIRECT)" },
  { code: "EXP-ACC-009", name: "Staff Salaries & Performance Bonus", group: "EXPENSES (INDIRECT)" },
  { code: "EXP-ACC-010", name: "Office Refreshment & Tea Expenses", group: "EXPENSES (INDIRECT)" },
  { code: "EXP-ACC-011", name: "Software, Cloud & Tech Licenses", group: "EXPENSES (INDIRECT)" },
  { code: "EXP-ACC-012", name: "Security & Guard Charges", group: "EXPENSES (INDIRECT)" },
  { code: "EXP-ACC-013", name: "Stationery & Packaging Materials", group: "EXPENSES (INDIRECT)" },
];

export class BootstrapService {
  private static cachedDefaultTenantId: string | null = null;

  public static async getOrCreateDefaultTenant(db: DbClient = prisma) {
    let tenant = await db.tenant.findUnique({ where: { code: DEFAULT_TENANT_CODE } });
    if (!tenant) {
      tenant = await db.tenant.create({
        data: {
          code: DEFAULT_TENANT_CODE,
          name: DEFAULT_TENANT_NAME,
          fy: "FY 2026-27",
        },
      });
    }
    this.cachedDefaultTenantId = tenant.id;
    return tenant;
  }

  public static async getDefaultTenantId(db: DbClient = prisma): Promise<string> {
    if (this.cachedDefaultTenantId) return this.cachedDefaultTenantId;
    const t = await this.getOrCreateDefaultTenant(db);
    return t.id;
  }

  public static async resolveTenantId(tenantCodeOrId?: string | null, db: DbClient = prisma): Promise<string> {
    if (!tenantCodeOrId || tenantCodeOrId === "default-tenant") {
      return this.getDefaultTenantId(db);
    }
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(tenantCodeOrId)) {
      const existing = await db.tenant.findUnique({ where: { id: tenantCodeOrId }, select: { id: true } });
      if (existing) return existing.id;
    }
    const byCode = await db.tenant.findUnique({ where: { code: tenantCodeOrId }, select: { id: true } });
    if (byCode) return byCode.id;
    return this.getDefaultTenantId(db);
  }

  public static async ensureDefaults(db: DbClient = prisma): Promise<{ tenantId: string }> {
    const tenant = await this.getOrCreateDefaultTenant(db);

    for (const loc of DEFAULT_LOCATIONS) {
      await db.stockLocation.upsert({
        where: { tenantId_locationId: { tenantId: tenant.id, locationId: loc.locationId } },
        update: {},
        create: {
          tenantId: tenant.id,
          locationId: loc.locationId,
          name: loc.name,
          type: loc.type,
          city: loc.city,
          isDefault: loc.isDefault,
        },
      });
    }

    for (const rate of DEFAULT_METAL_RATES) {
      await db.metalRate.upsert({
        where: { tenantId_metal: { tenantId: tenant.id, metal: rate.metal } },
        update: {},
        create: {
          tenantId: tenant.id,
          metal: rate.metal,
          purity: rate.purity,
          rate: rate.rate,
          unit: rate.unit,
          change: rate.change,
          updated: rate.updated,
          locked: rate.locked,
        },
      });
    }

    for (const exp of DEFAULT_EXPENSE_HEADS) {
      await db.expenseHead.upsert({
        where: { tenantId_code: { tenantId: tenant.id, code: exp.code } },
        update: {},
        create: {
          tenantId: tenant.id,
          code: exp.code,
          name: exp.name,
          group: exp.group,
        },
      });
    }

    // Seed initial admin user only when configured via environment variables and no admin exists yet
    const seedUsername = (process.env.SEED_ADMIN_USERNAME || "").trim();
    const seedPassword = process.env.SEED_ADMIN_PASSWORD || "";
    if (seedUsername && seedPassword) {
      const existingAdmin = await db.user.findUnique({
        where: { tenantId_username: { tenantId: tenant.id, username: seedUsername.toLowerCase() } },
      });
      if (!existingAdmin) {
        const passwordHash = await bcrypt.hash(seedPassword, 10);
        await db.user.create({
          data: {
            tenantId: tenant.id,
            username: seedUsername.toLowerCase(),
            passwordHash,
            name: "Admin Owner",
            role: "ADMIN",
            isActive: true,
          },
        });
      }
    }

    return { tenantId: tenant.id };
  }
}
