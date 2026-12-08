import crypto from "crypto";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
dotenv.config();

import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma";
import { BootstrapService } from "../services/BootstrapService";
import { SequenceService } from "../services/SequenceService";
import {
  isUuid,
  toDec,
  decNum,
  roundCash,
  roundMetal,
  roundPurity,
  parseSafeDate,
  formatIsoDate,
  calcFineWeight,
} from "../utils/decimal";

interface CollectionReport {
  collection: string;
  sourceCount: number;
  importedCount: number;
  skippedCount: number;
  errors: string[];
}

export interface MigrationReport {
  startedAt: string;
  finishedAt: string;
  dryRun: boolean;
  sourceMode: "mongodb" | "json-dir";
  tenantId: string;
  collections: CollectionReport[];
  reconciliation: {
    customersChecked: number;
    customerBalanceMismatches: Array<{ code: string; name: string; cashDiff: number; goldDiff: number }>;
    suppliersChecked: number;
    karigarsChecked: number;
    inventoryLotsChecked: number;
  };
  idMapCount: number;
}

/**
 * Deterministic RFC4122-compliant v4-shaped UUID derived from (namespace, mongoId)
 * Makes every migration run 100% idempotent and restartable.
 */
export function deterministicUuid(namespace: string, legacyId: string): string {
  const clean = String(legacyId || "").trim();
  if (isUuid(clean)) return clean.toLowerCase();
  const hash = crypto.createHash("sha256").update(`${namespace}:${clean}`).digest("hex");
  const part1 = hash.slice(0, 8);
  const part2 = hash.slice(8, 12);
  const part3 = "4" + hash.slice(13, 16);
  const variantNibble = ["8", "9", "a", "b"][parseInt(hash[16], 16) % 4];
  const part4 = variantNibble + hash.slice(17, 20);
  const part5 = hash.slice(20, 32);
  return `${part1}-${part2}-${part3}-${part4}-${part5}`;
}

function parseJsonSafe(val: any): any {
  if (val === null || val === undefined || val === "") return Prisma.JsonNull;
  if (typeof val === "object") return val;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return { raw: val };
    }
  }
  return { raw: String(val) };
}

function resolveMappedUuid(
  idMap: Map<string, string>,
  namespace: string,
  rawId?: any
): string | null {
  if (!rawId) return null;
  const s = String(rawId).trim();
  if (!s) return null;
  return idMap.get(`${namespace}:${s}`) || idMap.get(`${namespace}:${s.toLowerCase()}`) || null;
}

async function loadSourceCollections(mongoUri?: string, jsonDir?: string): Promise<Record<string, any[]>> {
  const names = [
    "stocklocations",
    "metalrates",
    "customers",
    "suppliers",
    "karigars",
    "inventorylots",
    "stockmovements",
    "stockadjustments",
    "stocktransfers",
    "purchaseorders",
    "invoices",
    "jobworks",
    "karigarvouchers",
    "karigarmetalledgers",
    "ledgerentries",
    "universalledgerentries",
    "auditlogs",
    "notifications",
  ];

  const data: Record<string, any[]> = {};

  if (jsonDir) {
    for (const col of names) {
      const candidates = [
        path.join(jsonDir, `${col}.json`),
        path.join(jsonDir, `${col}s.json`),
      ];
      let loaded: any[] = [];
      for (const filePath of candidates) {
        if (fs.existsSync(filePath)) {
          const raw = fs.readFileSync(filePath, "utf-8").trim();
          if (!raw) break;
          if (raw.startsWith("[")) {
            loaded = JSON.parse(raw);
          } else {
            // Support NDJSON mongoexport format
            loaded = raw
              .split(/\r?\n/)
              .filter(Boolean)
              .map((line) => JSON.parse(line));
          }
          break;
        }
      }
      data[col] = loaded;
    }
    return data;
  }

  if (!mongoUri) {
    throw new Error("Either MONGODB_URI (--mongo-uri) or --json-dir must be specified.");
  }

  // Dynamic import keeps zero compile-time dependency after Mongoose is uninstalled in Phase 10
  const dynamicImport = new Function("specifier", "return import(specifier)");
  let mongooseMod: any;
  try {
    mongooseMod = (await dynamicImport("mongoose")).default;
  } catch {
    throw new Error(
      "mongoose/mongodb driver is not installed. Pass --json-dir=<export-folder> to migrate exported JSON collections."
    );
  }

  const conn = await mongooseMod.createConnection(mongoUri).asPromise();
  try {
    const db = conn.db;
    const existingCols = await db.listCollections().toArray();
    const existingSet = new Set(existingCols.map((c: any) => c.name.toLowerCase()));

    for (const col of names) {
      const matchedName = Array.from(existingSet).find((n: any) => n === col) as string | undefined;
      if (!matchedName) {
        data[col] = [];
        continue;
      }
      const docs = await db.collection(matchedName).find({}).toArray();
      data[col] = docs || [];
    }
  } finally {
    await conn.close();
  }

  return data;
}

export async function runMongoToPostgresMigration(options: {
  mongoUri?: string;
  jsonDir?: string;
  dryRun?: boolean;
  reportPath?: string;
}): Promise<MigrationReport> {
  const startedAt = new Date().toISOString();
  const dryRun = Boolean(options.dryRun);
  const sourceMode = options.jsonDir ? "json-dir" : "mongodb";

  const collectionsData = await loadSourceCollections(options.mongoUri, options.jsonDir);
  const { tenantId } = await BootstrapService.ensureDefaults();

  const idMap = new Map<string, string>();
  const reports: CollectionReport[] = [];

  const registerId = (ns: string, oldId: any): string => {
    const raw = String(oldId || "").trim();
    const uuid = deterministicUuid(ns, raw || crypto.randomUUID());
    if (raw) {
      idMap.set(`${ns}:${raw}`, uuid);
      idMap.set(raw, uuid);
    }
    return uuid;
  };

  // Pre-register IDs for parent collections so cross-references resolve accurately
  for (const c of collectionsData.customers) {
    const isExp = String(c.group || "").toUpperCase().includes("EXPENSES");
    registerId(isExp ? "expense_heads" : "customers", c._id);
  }
  for (const s of collectionsData.suppliers) registerId("suppliers", s._id);
  for (const k of collectionsData.karigars) registerId("karigars", k._id);
  for (const l of collectionsData.stocklocations) registerId("stock_locations", l._id || l.locationId);
  for (const lot of collectionsData.inventorylots) registerId("inventory_lots", lot._id);
  for (const po of collectionsData.purchaseorders) registerId("purchase_orders", po._id);
  for (const inv of collectionsData.invoices) registerId("invoices", inv._id);
  for (const job of collectionsData.jobworks) registerId("jobworks", job._id);
  for (const vch of collectionsData.karigarvouchers) registerId("karigar_vouchers", vch._id);

  // 1. StockLocations
  {
    const rep: CollectionReport = { collection: "stocklocations", sourceCount: collectionsData.stocklocations.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const loc of collectionsData.stocklocations) {
      try {
        const locationId = String(loc.locationId || loc.code || loc._id).trim().toUpperCase();
        if (!dryRun) {
          await prisma.stockLocation.upsert({
            where: { tenantId_locationId: { tenantId, locationId } },
            update: { name: String(loc.name || locationId), type: String(loc.type || "Warehouse") },
            create: {
              id: registerId("stock_locations", loc._id || locationId),
              tenantId,
              locationId,
              name: String(loc.name || locationId),
              type: String(loc.type || "Main Store"),
              address: String(loc.address || ""),
              city: String(loc.city || "Jaipur"),
              contactPerson: String(loc.contactPerson || "Rakesh Mehta"),
              phone: String(loc.phone || ""),
              isDefault: Boolean(loc.isDefault),
              isActive: loc.isActive !== false,
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${loc._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 2. MetalRates
  {
    const rep: CollectionReport = { collection: "metalrates", sourceCount: collectionsData.metalrates.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const mr of collectionsData.metalrates) {
      try {
        const metal = String(mr.metal || "").trim();
        if (!metal) { rep.skippedCount++; continue; }
        if (!dryRun) {
          await prisma.metalRate.upsert({
            where: { tenantId_metal: { tenantId, metal } },
            update: { rate: roundCash(mr.rate || 0), purity: roundPurity(mr.purity || 99.9), locked: Boolean(mr.locked) },
            create: {
              id: registerId("metal_rates", mr._id || metal),
              tenantId,
              metal,
              purity: roundPurity(mr.purity || 99.9),
              rate: roundCash(mr.rate || 0),
              unit: String(mr.unit || "per g"),
              change: toDec(mr.change || 0),
              updated: String(mr.updated || "Migrated"),
              locked: Boolean(mr.locked),
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${mr._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 3. Customers & ExpenseHeads
  {
    const rep: CollectionReport = { collection: "customers", sourceCount: collectionsData.customers.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const c of collectionsData.customers) {
      try {
        const isExp = String(c.group || "").toUpperCase().includes("EXPENSES");
        if (isExp) {
          const id = deterministicUuid("expense_heads", String(c._id));
          const code = String(c.code || `EXP-${id.slice(0, 6).toUpperCase()}`);
          if (!dryRun) {
            await prisma.expenseHead.upsert({
              where: { tenantId_name: { tenantId, name: String(c.name).trim() } },
              update: { group: String(c.group || "EXPENSES (DIRECT)") },
              create: {
                id,
                tenantId,
                code,
                name: String(c.name).trim(),
                group: String(c.group || "EXPENSES (DIRECT)"),
                openingCash: roundCash(c.openingBalance?.amount || 0),
                openingCashType: String(c.openingBalance?.amountType || "Dr"),
              },
            });
          }
          rep.importedCount++;
          continue;
        }

        const id = deterministicUuid("customers", String(c._id));
        const code = String(c.code || `C-${id.slice(0, 6).toUpperCase()}`);
        if (!dryRun) {
          await prisma.customer.upsert({
            where: { id },
            update: {
              outstanding: roundCash(c.outstanding || 0),
              goldBalance: roundMetal(c.goldBalance || 0),
              silverBalance: roundMetal(c.silverBalance || 0),
            },
            create: {
              id,
              tenantId,
              code,
              acNo: String(c.acNo || ""),
              name: String(c.name || "Unknown Customer"),
              shopName: String(c.shopName || ""),
              type: String(c.type || "Customer"),
              group: String(c.group || "CUSTOMER"),
              city: String(c.city || ""),
              state: String(c.state || ""),
              pincode: String(c.pincode || ""),
              address: String(c.address || ""),
              phone: String(c.phone || ""),
              mobile: String(c.mobile || ""),
              whatsapp: String(c.whatsapp || ""),
              email: String(c.email || ""),
              contactPerson: String(c.contactPerson || ""),
              gstin: String(c.gstin || ""),
              pan: String(c.pan || ""),
              status: String(c.status || "Active"),
              credit: roundCash(c.credit || 0),
              creditLimit: roundCash(c.creditLimit ?? 500000),
              paymentTerms: Number(c.paymentTerms || 30),
              outstanding: roundCash(c.outstanding || 0),
              openingBalanceType: String(c.openingBalanceType || "Receivable"),
              goldBalance: roundMetal(c.goldBalance || 0),
              silverBalance: roundMetal(c.silverBalance || 0),
              openingGoldFine: roundMetal(c.openingBalance?.goldFine || 0),
              openingGoldFineType: String(c.openingBalance?.goldFineType || "Dr"),
              openingSilverFine: roundMetal(c.openingBalance?.silverFine || 0),
              openingSilverFineType: String(c.openingBalance?.silverFineType || "Dr"),
              openingAmount: roundCash(c.openingBalance?.amount || 0),
              openingAmountType: String(c.openingBalance?.amountType || "Dr"),
              openingBalDate: c.openingBalance?.balDate ? parseSafeDate(c.openingBalance.balDate).date : null,
              openingProfitPercent: roundPurity(c.openingBalance?.profitPercent || 0),
              totalSales: roundCash(c.totalSales || 0),
              totalPurchases: roundCash(c.totalPurchases || 0),
              totalJama: roundCash(c.totalJama || 0),
              totalDiya: roundCash(c.totalDiya || 0),
              totalGoldReceived: roundMetal(c.totalGoldReceived || 0),
              totalGoldIssued: roundMetal(c.totalGoldIssued || 0),
              totalSilverReceived: roundMetal(c.totalSilverReceived || 0),
              totalSilverIssued: roundMetal(c.totalSilverIssued || 0),
              advanceBalance: roundCash(c.advanceBalance || 0),
              avatarUrl: String(c.avatarUrl || ""),
              notes: String(c.notes || ""),
              createdBy: String(c.createdBy || "Migration"),
              updatedBy: String(c.updatedBy || "Migration"),
              createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${c._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 4. Suppliers
  {
    const rep: CollectionReport = { collection: "suppliers", sourceCount: collectionsData.suppliers.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const s of collectionsData.suppliers) {
      try {
        const id = deterministicUuid("suppliers", String(s._id));
        const code = String(s.code || `SUP-${id.slice(0, 6).toUpperCase()}`);
        if (!dryRun) {
          await prisma.supplier.upsert({
            where: { id },
            update: { outstanding: roundCash(s.outstanding || 0), fineGoldBalance: roundMetal(s.fineGoldBalance || 0) },
            create: {
              id,
              tenantId,
              code,
              acNo: String(s.acNo || ""),
              name: String(s.name || "Supplier"),
              firmName: String(s.firmName || ""),
              type: String(s.type || "Bullion Dealer"),
              group: String(s.group || "SUPPLIER"),
              city: String(s.city || ""),
              state: String(s.state || ""),
              pincode: String(s.pincode || ""),
              address: String(s.address || ""),
              phone: String(s.phone || ""),
              mobile: String(s.mobile || ""),
              whatsapp: String(s.whatsapp || ""),
              email: String(s.email || ""),
              contactPerson: String(s.contactPerson || ""),
              gstin: String(s.gstin || ""),
              pan: String(s.pan || ""),
              status: String(s.status || "Active"),
              outstanding: roundCash(s.outstanding || 0),
              openingCash: roundCash(s.openingCash || 0),
              openingCashType: String(s.openingCashType || "Dr"),
              fineGoldBalance: roundMetal(s.fineGoldBalance || 0),
              openingGold: roundMetal(s.openingGold || 0),
              openingGoldType: String(s.openingGoldType || "Dr"),
              silverFineBalance: roundMetal(s.silverFineBalance || 0),
              silverFineOpening: roundMetal(s.silverFineOpening || 0),
              silverFineType: String(s.silverFineType || "Dr"),
              balDate: s.balDate ? parseSafeDate(s.balDate).date : null,
              profitPercent: roundPurity(s.profitPercent || 0),
              bankDetails: String(s.bankDetails || ""),
              remarks: String(s.remarks || ""),
              createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${s._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 5. Karigars (+ bcrypt hashed portal Users)
  {
    const rep: CollectionReport = { collection: "karigars", sourceCount: collectionsData.karigars.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const k of collectionsData.karigars) {
      try {
        const id = deterministicUuid("karigars", String(k._id));
        const code = String(k.code || `KRG-${id.slice(0, 5).toUpperCase()}`);
        const parentSupplierId = resolveMappedUuid(idMap, "suppliers", k.parentSupplierId);
        if (!dryRun) {
          await prisma.karigar.upsert({
            where: { id },
            update: {
              fineGoldKhata: roundMetal(k.fineGoldKhata ?? k.fineGoldBalance ?? 0),
              goldIssued: roundMetal(k.goldIssued || 0),
              goldReturned: roundMetal(k.goldReturned || 0),
            },
            create: {
              id,
              tenantId,
              code,
              name: String(k.name || "Karigar"),
              username: String(k.username || "").toLowerCase(),
              phone: String(k.phone || ""),
              specialization: String(k.specialization || "General Ornaments"),
              status: String(k.status || "Active"),
              goldIssued: roundMetal(k.goldIssued || 0),
              goldReturned: roundMetal(k.goldReturned || 0),
              jobCount: Number(k.jobCount || 0),
              jobMaterialBalance: roundMetal(k.jobMaterialBalance || 0),
              fineGoldKhata: roundMetal(k.fineGoldKhata ?? k.fineGoldBalance ?? 0),
              silverFineKhata: roundMetal(k.silverFineKhata ?? k.silverFineBalance ?? 0),
              diamondKhataCarats: roundMetal(k.diamondKhataCarats ?? k.diamondBalance ?? 0),
              diamondKhataPcs: Number(k.diamondKhataPcs ?? k.diamondPcs ?? 0),
              cashKhataBalance: roundCash(k.cashKhataBalance ?? k.cashBalance ?? 0),
              openingFineGold: roundMetal(k.openingFineGold || 0),
              openingCash: roundCash(k.openingCash || 0),
              balDate: k.balDate ? parseSafeDate(k.balDate).date : null,
              castingRatePerGm: roundCash(k.labourRates?.castingRatePerGm ?? 2.0),
              settingRatePerPc: roundCash(k.labourRates?.settingRatePerPc ?? 15.0),
              polishingRatePerGm: roundCash(k.labourRates?.polishingRatePerGm ?? 1.0),
              isSubSupplier: Boolean(k.isSubSupplier),
              parentSupplierId,
              parentSupplierName: String(k.parentSupplierName || ""),
              createdAt: k.createdAt ? new Date(k.createdAt) : new Date(),
            },
          });

          if (k.username && k.password) {
            const uname = String(k.username).trim().toLowerCase();
            const hash = await bcrypt.hash(String(k.password), 10);
            await prisma.user.upsert({
              where: { tenantId_username: { tenantId, username: uname } },
              update: {},
              create: {
                tenantId,
                username: uname,
                passwordHash: hash,
                name: String(k.name || uname),
                role: "KARIGAR",
                karigarId: id,
                isActive: true,
              },
            });
          }
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${k._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 6. InventoryLots
  {
    const rep: CollectionReport = { collection: "inventorylots", sourceCount: collectionsData.inventorylots.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const lot of collectionsData.inventorylots) {
      try {
        const id = deterministicUuid("inventory_lots", String(lot._id));
        const lotCode = String(lot.lot || `LOT-${id.slice(0, 8)}`);
        const stockLocationId = resolveMappedUuid(idMap, "stock_locations", lot.locationId);
        const supplierId = resolveMappedUuid(idMap, "suppliers", lot.supplierId);
        if (!dryRun) {
          await prisma.inventoryLot.upsert({
            where: { id },
            update: {
              pieces: Number(lot.pieces || 0),
              currentGrossWeight: roundMetal(lot.currentGrossWeight ?? lot.grossWeight ?? 0),
              currentNetWeight: roundMetal(lot.currentNetWeight ?? lot.weight ?? 0),
              currentStockValue: roundCash(lot.currentStockValue || 0),
            },
            create: {
              id,
              tenantId,
              lot: lotCode,
              sku: String(lot.sku || lotCode),
              barcode: String(lot.barcode || lotCode),
              itemName: String(lot.itemName || lotCode),
              productCode: String(lot.productCode || ""),
              category: String(lot.category || "Gold Jewellery"),
              subCategory: String(lot.subCategory || "Necklace"),
              brand: String(lot.brand || "Ankit Jewellers"),
              collectionName: String(lot.collectionName || "Bridal 2026"),
              designNumber: String(lot.designNumber || ""),
              hsnSac: String(lot.hsnSac || "7113"),
              gstRate: roundPurity(lot.gstRate ?? 3.0),
              unit: String(lot.unit || "Pcs"),
              productType: String(lot.productType || "Finished Product"),
              metal: String(lot.metal || "Gold"),
              purity: String(lot.purity || "916 (22K)"),
              stamp: String(lot.stamp || "22K"),
              tunch: roundPurity(lot.tunch ?? 91.6),
              wstg: roundPurity(lot.wstg || 0),
              goldFineWeight: roundMetal(lot.goldFineWeight || 0),
              silverFineWeight: roundMetal(lot.silverFineWeight || 0),
              grossWeight: roundMetal(lot.grossWeight || 0),
              weight: roundMetal(lot.weight || 0),
              lessWeight: roundMetal(lot.lessWeight || 0),
              stoneWeight: roundMetal(lot.stoneWeight || 0),
              stoneType: String(lot.stoneType || ""),
              stoneQuantity: Number(lot.stoneQuantity || 0),
              makingCharge: roundCash(lot.makingCharge || 0),
              makingChargeType: String(lot.makingChargeType || "Per Gram"),
              ratePerGram: roundCash(lot.ratePerGram || 0),
              labourRate: roundCash(lot.labourRate || 0),
              labourOn: String(lot.labourOn || "Wt"),
              otherCharges: roundCash(lot.otherCharges || 0),
              openingQuantity: Number(lot.openingQuantity || 0),
              openingGrossWeight: roundMetal(lot.openingGrossWeight || 0),
              openingNetWeight: roundMetal(lot.openingNetWeight || 0),
              openingValue: roundCash(lot.openingValue || 0),
              pieces: Number(lot.pieces || 0),
              currentGrossWeight: roundMetal(lot.currentGrossWeight ?? lot.grossWeight ?? 0),
              currentNetWeight: roundMetal(lot.currentNetWeight ?? lot.weight ?? 0),
              currentStockValue: roundCash(lot.currentStockValue || 0),
              reservedQuantity: Number(lot.reservedQuantity || 0),
              availableQuantity: Number(lot.availableQuantity ?? lot.pieces ?? 0),
              minimumStock: roundMetal(lot.minimumStock ?? 1),
              maximumStock: roundMetal(lot.maximumStock ?? 100),
              reorderLevel: Number(lot.reorderLevel ?? 5),
              reorderQuantity: Number(lot.reorderQuantity ?? 10),
              warehouse: String(lot.warehouse || ""),
              locationId: String(lot.locationId || "MAIN_VAULT"),
              stockLocationId,
              supplier: String(lot.supplier || ""),
              supplierId,
              batchNumber: String(lot.batchNumber || ""),
              status: String(lot.status || "In Stock"),
              remark: String(lot.remark || ""),
              lastSaleDate: lot.lastSaleDate ? new Date(lot.lastSaleDate) : null,
              lastPurchaseDate: lot.lastPurchaseDate ? new Date(lot.lastPurchaseDate) : null,
              createdAt: lot.createdAt ? new Date(lot.createdAt) : new Date(),
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${lot._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 7. StockMovements, Adjustments, Transfers
  {
    const rep: CollectionReport = { collection: "stockmovements", sourceCount: collectionsData.stockmovements.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const m of collectionsData.stockmovements) {
      try {
        const lotId = resolveMappedUuid(idMap, "inventory_lots", m.productId);
        if (!lotId) { rep.skippedCount++; continue; }
        const id = deterministicUuid("stock_movements", String(m._id));
        const movementId = String(m.movementId || `MV-${id.slice(0, 8)}`);
        if (!dryRun) {
          await prisma.stockMovement.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              movementId,
              lotId,
              productName: String(m.productName || ""),
              sku: String(m.sku || ""),
              barcode: String(m.barcode || ""),
              movementType: String(m.movementType || "OPENING"),
              referenceType: String(m.referenceType || "MANUAL"),
              referenceId: String(m.referenceId || ""),
              date: m.date ? parseSafeDate(m.date).date : new Date(),
              quantityIn: Number(m.quantityIn || 0),
              quantityOut: Number(m.quantityOut || 0),
              grossWeightIn: roundMetal(m.grossWeightIn || 0),
              grossWeightOut: roundMetal(m.grossWeightOut || 0),
              netWeightIn: roundMetal(m.netWeightIn || 0),
              netWeightOut: roundMetal(m.netWeightOut || 0),
              stoneWeightIn: roundMetal(m.stoneWeightIn || 0),
              stoneWeightOut: roundMetal(m.stoneWeightOut || 0),
              tunch: m.tunch !== undefined ? roundPurity(m.tunch) : null,
              goldFineWeight: m.goldFineWeight !== undefined ? roundMetal(m.goldFineWeight) : null,
              rate: roundCash(m.rate || 0),
              unitCost: roundCash(m.unitCost || 0),
              totalValue: roundCash(m.totalValue || 0),
              locationId: String(m.locationId || ""),
              locationName: String(m.locationName || ""),
              batchId: String(m.batchId || ""),
              userId: String(m.userId || ""),
              userName: String(m.userName || "Migration"),
              remarks: String(m.remarks || ""),
              createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${m._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 7b. StockAdjustments & StockTransfers
  {
    const repAdj: CollectionReport = { collection: "stockadjustments", sourceCount: collectionsData.stockadjustments.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const a of collectionsData.stockadjustments) {
      try {
        const lotId = resolveMappedUuid(idMap, "inventory_lots", a.productId);
        if (!lotId) { repAdj.skippedCount++; continue; }
        const id = deterministicUuid("stock_adjustments", String(a._id));
        if (!dryRun) {
          await prisma.stockAdjustment.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              adjustmentNumber: String(a.adjustmentNumber || `ADJ-${id.slice(0, 8)}`),
              date: a.date ? parseSafeDate(a.date).date : new Date(),
              lotId,
              productName: String(a.productName || ""),
              sku: String(a.sku || ""),
              barcode: String(a.barcode || ""),
              locationId: String(a.locationId || ""),
              locationName: String(a.locationName || ""),
              adjustmentType: String(a.adjustmentType || "CORRECTION"),
              systemQuantity: Number(a.systemQuantity || 0),
              physicalQuantity: Number(a.physicalQuantity || 0),
              quantityDiff: Number(a.quantityDiff || 0),
              systemGrossWeight: roundMetal(a.systemGrossWeight || 0),
              physicalGrossWeight: roundMetal(a.physicalGrossWeight || 0),
              grossWeightDiff: roundMetal(a.grossWeightDiff || 0),
              systemNetWeight: roundMetal(a.systemNetWeight || 0),
              physicalNetWeight: roundMetal(a.physicalNetWeight || 0),
              netWeightDiff: roundMetal(a.netWeightDiff || 0),
              unitCost: roundCash(a.unitCost || 0),
              totalValueDiff: roundCash(a.totalValueDiff || 0),
              reason: String(a.reason || "Physical Count Correction"),
              remarks: String(a.remarks || ""),
              createdBy: String(a.createdBy || "Migration"),
              status: String(a.status || "CONFIRMED"),
            },
          });
        }
        repAdj.importedCount++;
      } catch (e: any) {
        repAdj.errors.push(`${a._id}: ${e.message}`);
      }
    }
    reports.push(repAdj);

    const repTrf: CollectionReport = { collection: "stocktransfers", sourceCount: collectionsData.stocktransfers.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const t of collectionsData.stocktransfers) {
      try {
        const id = deterministicUuid("stock_transfers", String(t._id));
        const trfItems: any[] = [];
        for (const it of Array.isArray(t.items) ? t.items : []) {
          const lotId = resolveMappedUuid(idMap, "inventory_lots", it.productId);
          if (lotId) {
            trfItems.push({
              lotId,
              productName: String(it.productName || ""),
              sku: String(it.sku || ""),
              barcode: String(it.barcode || ""),
              quantity: Number(it.quantity || 1),
              grossWeight: roundMetal(it.grossWeight || 0),
              netWeight: roundMetal(it.netWeight || 0),
              unitCost: roundCash(it.unitCost || 0),
              totalValue: roundCash(it.totalValue || 0),
            });
          }
        }
        if (!dryRun) {
          await prisma.stockTransfer.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              transferNumber: String(t.transferNumber || `TRF-${id.slice(0, 8)}`),
              date: t.date ? parseSafeDate(t.date).date : new Date(),
              fromLocationId: String(t.fromLocationId || ""),
              fromLocationName: String(t.fromLocationName || ""),
              toLocationId: String(t.toLocationId || ""),
              toLocationName: String(t.toLocationName || ""),
              totalQuantity: Number(t.totalQuantity || 0),
              totalGrossWeight: roundMetal(t.totalGrossWeight || 0),
              totalNetWeight: roundMetal(t.totalNetWeight || 0),
              totalValue: roundCash(t.totalValue || 0),
              status: String(t.status || "DRAFT"),
              createdBy: String(t.createdBy || "Migration"),
              approvedBy: String(t.approvedBy || ""),
              remarks: String(t.remarks || ""),
              items: { create: trfItems },
            },
          });
        }
        repTrf.importedCount++;
      } catch (e: any) {
        repTrf.errors.push(`${t._id}: ${e.message}`);
      }
    }
    reports.push(repTrf);
  }

  // 8. PurchaseOrders (+ Items + Settlements)
  {
    const rep: CollectionReport = { collection: "purchaseorders", sourceCount: collectionsData.purchaseorders.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const po of collectionsData.purchaseorders) {
      try {
        const id = deterministicUuid("purchase_orders", String(po._id));
        const supplierId = resolveMappedUuid(idMap, "suppliers", po.supplierId);
        if (!dryRun) {
          await prisma.purchaseOrder.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              no: String(po.no || `PUR-${id.slice(0, 6)}`),
              series: String(po.series || "PURCHASE M"),
              date: parseSafeDate(po.date).date,
              billNo: String(po.billNo || ""),
              supplierId,
              supplier: String(po.supplier || "Supplier"),
              partyDetails: parseJsonSafe(po.partyDetails),
              narration: String(po.narration || ""),
              isFinalVoucher: po.isFinalVoucher !== false,
              itemName: String(po.itemName || "Inward Bullion Stock"),
              metal: String(po.metal || "Gold"),
              purity: String(po.purity || "916 (22K)"),
              weight: roundMetal(po.weight || 0),
              fineGoldWeight: roundMetal(po.fineGoldWeight || po.weight || 0),
              issuedWeight: roundMetal(po.issuedWeight || 0),
              remainingWeight: roundMetal(po.remainingWeight ?? po.fineGoldWeight ?? 0),
              pieces: Number(po.pieces || 1),
              rate: roundCash(po.rate || 0),
              amount: roundCash(po.amount || 0),
              sundryCharges: parseJsonSafe(po.sundryCharges),
              taxDetails: parseJsonSafe(po.taxDetails),
              previousBalance: roundCash(po.previousBalance || 0),
              closingBalance: roundCash(po.closingBalance || 0),
              paidAmount: roundCash(po.paidAmount ?? po.paymentDetails?.paidAmount ?? 0),
              pendingAmount: roundCash(po.pendingAmount ?? po.amount ?? 0),
              paymentStatus: String(po.paymentStatus || "UNPAID"),
              paymentMode: String(po.paymentMode || po.paymentDetails?.paymentMode || "CASH"),
              paymentAccount: String(po.paymentAccount || po.paymentDetails?.paymentAccount || "CASH"),
              paymentRemarks: String(po.paymentRemarks || po.paymentDetails?.paymentRemarks || ""),
              stage: String(po.stage || "Bullion Inward"),
              status: String(po.status || "Approved"),
              createdBy: String(po.createdBy || "Migration"),
              createdAt: po.createdAt ? new Date(po.createdAt) : new Date(),
              items: {
                create: (Array.isArray(po.items) ? po.items : []).map((it: any, idx: number) => ({
                  lineOrder: idx,
                  itemName: String(it.itemName || "Inward Item"),
                  stamp: String(it.stamp || "22K"),
                  remarks: String(it.remarks || ""),
                  qty: Number(it.qty || 1),
                  unit: String(it.unit || "Gm"),
                  grossWeight: roundMetal(it.grossWeight || 0),
                  lessWeight: roundMetal(it.lessWeight || 0),
                  netWeight: roundMetal(it.netWeight || 0),
                  tunch: roundPurity(it.tunch ?? 91.6),
                  wstg: roundPurity(it.wstg || 0),
                  goldFineWeight: roundMetal(it.goldFineWeight || 0),
                  silverFineWeight: roundMetal(it.silverFineWeight || 0),
                  rate: roundCash(it.rate || 0),
                  labourRate: roundCash(it.labourRate || 0),
                  on: String(it.on || "Wt"),
                  otherCharges: roundCash(it.otherCharges || 0),
                  discountPercent: roundPurity(it.discountPercent || 0),
                  discountAmount: roundCash(it.discountAmount || 0),
                  total: roundCash(it.total || 0),
                })),
              },
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${po._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 9. Invoices (+ Items + Settlements)
  {
    const rep: CollectionReport = { collection: "invoices", sourceCount: collectionsData.invoices.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const inv of collectionsData.invoices) {
      try {
        const id = deterministicUuid("invoices", String(inv._id));
        const customerId = resolveMappedUuid(idMap, "customers", inv.customerId || inv.partyId);
        const settlements: any[] = [];
        const cats: Array<[string, string]> = [
          ["metalReceipts", "METAL_RECEIPT"],
          ["metalPaids", "METAL_PAID"],
          ["goldBhavs", "GOLD_BHAV"],
          ["silvBhavs", "SILVER_BHAV"],
          ["receipts", "RECEIPT"],
          ["payments", "PAYMENT"],
          ["adjustments", "ADJUSTMENT"],
          ["balAdjustments", "BAL_ADJUSTMENT"],
          ["commisions", "COMMISSION"],
        ];
        for (const [k, cat] of cats) {
          for (const r of Array.isArray(inv[k]) ? inv[k] : []) {
            settlements.push({
              settlementCategory: cat,
              metalType: String(r.metalType || "Gold"),
              item: String(r.item || ""),
              grossWeight: roundMetal(r.grossWeight || 0),
              netWeight: roundMetal(r.netWeight || 0),
              touch: roundPurity(r.touch ?? r.tunch ?? 100),
              wstg: roundPurity(r.wstg || 0),
              fineWeight: roundMetal(r.fineWeight ?? r.fine ?? r.fineGold ?? 0),
              fineGold: roundMetal(r.fineGold || 0),
              fineSilver: roundMetal(r.fineSilver || 0),
              rate: roundCash(r.rate || 0),
              amount: roundCash(r.amount ?? r.value ?? 0),
              vno: String(r.vno || ""),
              settlementDate: String(r.date || ""),
              isConvertedFromCash: Boolean(r.isConvertedFromCash),
              remarks: String(r.remarks || ""),
              rawData: r,
            });
          }
        }

        if (!dryRun) {
          await prisma.invoice.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              no: String(inv.no || `INV-${id.slice(0, 6)}`),
              billNo: String(inv.billNo || inv.no || ""),
              series: String(inv.series || "ESTIMATE"),
              type: String(inv.type || "Invoice"),
              date: parseSafeDate(inv.date).date,
              customerId,
              party: String(inv.party || inv.partyName || ""),
              partyName: String(inv.partyName || inv.party || ""),
              contactPerson: String(inv.contactPerson || ""),
              phone: String(inv.phone || ""),
              address: String(inv.address || ""),
              firmName: String(inv.firmName || ""),
              taxable: roundCash(inv.taxable || 0),
              subtotal: roundCash(inv.subtotal || 0),
              discount: roundCash(inv.discount || 0),
              oldGold: roundCash(inv.oldGold || 0),
              roundOff: roundCash(inv.roundOff || 0),
              gst: roundCash(inv.gst || 0),
              total: roundCash(inv.total || 0),
              cashAmount: roundCash(inv.cashAmount || 0),
              onlineAmount: roundCash(inv.onlineAmount || 0),
              onlineType: String(inv.onlineType || ""),
              todayMetalRate: roundCash(inv.todayMetalRate || 0),
              todayMetalType: String(inv.todayMetalType || "Gold"),
              balanceDue: roundCash(inv.balanceDue || 0),
              ewb: String(inv.ewb || "—"),
              status: String(inv.status || "Unpaid"),
              addSundryAmount: roundCash(inv.addSundryAmount || 0),
              lessSundryAmount: roundCash(inv.lessSundryAmount || 0),
              rateDiffSundryAmount: roundCash(inv.rateDiffSundryAmount || 0),
              roundOffSundryAmount: roundCash(inv.roundOffSundryAmount || 0),
              customerSnapshot: parseJsonSafe(inv.customerSnapshot),
              customerBalanceSnapshot: parseJsonSafe(inv.customerBalanceSnapshot),
              narration: String(inv.narration || ""),
              createdBy: String(inv.createdBy || "Migration"),
              createdAt: inv.createdAt ? new Date(inv.createdAt) : new Date(),
              items: {
                create: (Array.isArray(inv.items) ? inv.items : []).map((it: any, idx: number) => ({
                  lotId: resolveMappedUuid(idMap, "inventory_lots", it.lotId),
                  lineOrder: idx,
                  lineType: String(it.type || "S"),
                  lotCode: String(it.lot || it.lotId || ""),
                  itemName: String(it.itemName || it.description || ""),
                  description: String(it.description || it.itemName || ""),
                  stamp: String(it.stamp || "22K"),
                  unit: String(it.unit || "Gm"),
                  pieces: Number(it.pieces ?? it.pc ?? 1),
                  grossWeight: roundMetal(it.grossWeight ?? it.grossWt ?? 0),
                  lessWeight: roundMetal(it.lessWeight ?? 0),
                  netWeight: roundMetal(it.netWt ?? it.netWeight ?? 0),
                  tunch: roundPurity(it.touch ?? it.tunch ?? 91.6),
                  wstg: roundPurity(it.wstg || 0),
                  fineGold: roundMetal(it.fineGold ?? it.fine ?? 0),
                  rate: roundCash(it.rate || 0),
                  labourRate: roundCash(it.labourRate || 0),
                  labourOn: String(it.labourOn || "Wt"),
                  otherCharges: roundCash(it.otherCharges || 0),
                  amount: roundCash(it.amount || 0),
                  remark: String(it.remark || ""),
                  rawData: it,
                })),
              },
              settlements: { create: settlements },
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${inv._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 10. Jobworks + KarigarVouchers + KarigarMetalLedger
  {
    const rep: CollectionReport = { collection: "jobworks", sourceCount: collectionsData.jobworks.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const j of collectionsData.jobworks) {
      try {
        const karigarId = resolveMappedUuid(idMap, "karigars", j.karigarId);
        if (!karigarId) { rep.skippedCount++; continue; }
        const id = deterministicUuid("jobworks", String(j._id));
        if (!dryRun) {
          await prisma.jobwork.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              jobNo: String(j.jobNo || `JOB-${id.slice(0, 6)}`),
              karigarId,
              karigarName: String(j.karigarName || "Karigar"),
              karigar2Id: resolveMappedUuid(idMap, "karigars", j.karigar2Id) || String(j.karigar2Id || ""),
              karigar2Name: String(j.karigar2Name || ""),
              karigar3Id: resolveMappedUuid(idMap, "karigars", j.karigar3Id) || String(j.karigar3Id || ""),
              karigar3Name: String(j.karigar3Name || ""),
              targetPurity: String(j.targetPurity || "22K (91.6%)"),
              itemName: String(j.itemName || "Ornament"),
              fineGoldIssued: roundMetal(j.fineGoldIssued || 0),
              pureGoldIssued: roundMetal(j.pureGoldIssued || j.fineGoldIssued || 0),
              issueDate: parseSafeDate(j.issueDate).date,
              expectedDate: String(j.expectedDate || ""),
              status: String(j.status || "Issued / In Production"),
              currentStage: Number(j.currentStage || 1),
              grossWeight: roundMetal(j.grossWeight || 0),
              lessWeight: roundMetal(j.lessWeight || 0),
              netWeight: roundMetal(j.netWeight || 0),
              touchPurity: roundPurity(j.touchPurity ?? 91.6),
              fineGoldReturned: roundMetal(j.fineGoldReturned || 0),
              wastage: roundMetal(j.wastage || 0),
              returnDate: String(j.returnDate || ""),
              savedLotId: resolveMappedUuid(idMap, "inventory_lots", j.savedLotId),
              sourceLotId: resolveMappedUuid(idMap, "inventory_lots", j.sourceLotId),
              stage1MetalAdded: roundMetal(j.stage1MetalAdded || 0),
              stage1Touch: roundPurity(j.stage1Touch ?? 99.5),
              stage2MetalAdded: roundMetal(j.stage2MetalAdded || 0),
              stage2Touch: roundPurity(j.stage2Touch ?? 91.6),
              stage3MetalAdded: roundMetal(j.stage3MetalAdded || 0),
              stage3Touch: roundPurity(j.stage3Touch ?? 91.6),
              reconciliation: parseJsonSafe(j.reconciliation),
              createdAt: j.createdAt ? new Date(j.createdAt) : new Date(),
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${j._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 11. KarigarVouchers
  {
    const rep: CollectionReport = { collection: "karigarvouchers", sourceCount: collectionsData.karigarvouchers.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const v of collectionsData.karigarvouchers) {
      try {
        const karigarId = resolveMappedUuid(idMap, "karigars", v.karigarId);
        if (!karigarId) { rep.skippedCount++; continue; }
        const id = deterministicUuid("karigar_vouchers", String(v._id));
        if (!dryRun) {
          await prisma.karigarVoucher.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              voucherType: String(v.voucherType || "ISSUE"),
              series: String(v.series || "STK ISSUE M"),
              billNo: String(v.billNo || `KV-${id.slice(0, 6)}`),
              date: parseSafeDate(v.date).date,
              karigarId,
              karigarName: String(v.karigarName || "Karigar"),
              isFinalVoucher: v.isFinalVoucher !== false,
              isPendingStage: Boolean(v.isPendingStage),
              stageStatus: String(v.stageStatus || "NONE"),
              narration: String(v.narration || ""),
              totalGrossWeight: roundMetal(v.totalGrossWeight || 0),
              totalLessWeight: roundMetal(v.totalLessWeight || 0),
              totalNetWeight: roundMetal(v.totalNetWeight || 0),
              totalDiamondWeight: roundMetal(v.totalDiamondWeight || 0),
              totalDiamondPcs: Number(v.totalDiamondPcs || 0),
              totalFineGold: roundMetal(v.totalFineGold || 0),
              totalLabour: roundCash(v.totalLabour || 0),
              totalAmount: roundCash(v.totalAmount || 0),
              lastBalance: roundMetal(v.lastBalance || 0),
              netBalance: roundMetal(v.netBalance || 0),
              createdAt: v.createdAt ? new Date(v.createdAt) : new Date(),
              items: {
                create: (Array.isArray(v.items) ? v.items : []).map((it: any) => ({
                  sourceLotId: resolveMappedUuid(idMap, "inventory_lots", it.sourceLotId),
                  sourceLotCode: String(it.sourceLotId || ""),
                  tagNo: String(it.tagNo || ""),
                  itemName: String(it.itemName || "Item"),
                  category: String(it.category || "Gold Jewellery"),
                  pieces: Number(it.pieces || 0),
                  remarks: String(it.remarks || ""),
                  stamp: String(it.stamp || "22K"),
                  grossWeight: roundMetal(it.grossWeight || 0),
                  lessWeight: roundMetal(it.lessWeight || 0),
                  netWeight: roundMetal(it.netWeight || 0),
                  tunch: roundPurity(it.tunch || 0),
                  wastage: roundPurity(it.wastage || 0),
                  rate: roundCash(it.rate || 0),
                  diamondWeight: roundMetal(it.diamondWeight || 0),
                  labour: roundCash(it.labour || 0),
                  calcOn: String(it.calcOn || "Wt"),
                  fineGold: roundMetal(it.fineGold || 0),
                  total: roundCash(it.total || 0),
                })),
              },
            },
          });
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${v._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 11b. KarigarMetalLedger
  {
    const repKml: CollectionReport = { collection: "karigarmetalledgers", sourceCount: collectionsData.karigarmetalledgers.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const m of collectionsData.karigarmetalledgers) {
      try {
        const karigarId = resolveMappedUuid(idMap, "karigars", m.karigarId);
        if (!karigarId) { repKml.skippedCount++; continue; }
        const id = deterministicUuid("karigar_metal_ledger", String(m._id));
        if (!dryRun) {
          await prisma.karigarMetalLedger.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              karigarId,
              karigarName: String(m.karigarName || "Karigar"),
              jobId: resolveMappedUuid(idMap, "jobworks", m.jobId),
              jobNumber: String(m.jobNumber || ""),
              voucherNo: String(m.voucherNo || `KML-${id.slice(0, 6)}`),
              transactionType: String(m.transactionType || "ADJUSTMENT"),
              direction: String(m.direction || "NONE"),
              metalType: String(m.metalType || "Gold"),
              grossWeight: roundMetal(m.grossWeight || 0),
              fineWeight: roundMetal(m.fineWeight || 0),
              tunch: roundPurity(m.tunch ?? 99.9),
              quantity: roundMetal(m.quantity || 0),
              previousKhataBalance: roundMetal(m.previousKhataBalance || 0),
              khataBalanceAfter: roundMetal(m.khataBalanceAfter || 0),
              previousJobMaterialBalance: roundMetal(m.previousJobMaterialBalance || 0),
              jobMaterialBalanceAfter: roundMetal(m.jobMaterialBalanceAfter || 0),
              description: String(m.description || ""),
              createdBy: String(m.createdBy || "Migration"),
              createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
            },
          });
        }
        repKml.importedCount++;
      } catch (e: any) {
        repKml.errors.push(`${m._id}: ${e.message}`);
      }
    }
    reports.push(repKml);
  }

  // 12. LedgerEntries + LedgerInvoiceAllocations
  {
    const rep: CollectionReport = { collection: "ledgerentries", sourceCount: collectionsData.ledgerentries.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const le of collectionsData.ledgerentries) {
      try {
        const id = deterministicUuid("ledger_entries", String(le._id));
        const customerId = resolveMappedUuid(idMap, "customers", le.partyId);
        const supplierId = resolveMappedUuid(idMap, "suppliers", le.partyId);
        const karigarId = resolveMappedUuid(idMap, "karigars", le.partyId);
        const expenseHeadId = resolveMappedUuid(idMap, "expense_heads", le.partyId);
        const linkedInvoiceId = resolveMappedUuid(idMap, "invoices", le.linkedInvoiceId);

        if (!dryRun) {
          await prisma.ledgerEntry.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              date: parseSafeDate(le.date).date,
              voucher: String(le.voucher || le.voucherNo || ""),
              vno: String(le.vno || le.voucher || ""),
              partyType: supplierId ? "SUPPLIER" : karigarId ? "KARIGAR" : expenseHeadId ? "EXPENSE" : "CUSTOMER",
              customerId,
              supplierId,
              karigarId,
              expenseHeadId,
              partyId: customerId || supplierId || karigarId || expenseHeadId || String(le.partyId || ""),
              party: String(le.party || ""),
              account: String(le.account || ""),
              particulars: String(le.particulars || ""),
              debit: roundCash(le.debit || 0),
              credit: roundCash(le.credit || 0),
              balance: roundCash(le.balance || 0),
              balanceType: String(le.balanceType || "Settled"),
              voucherType: String(le.voucherType || "Journal Voucher"),
              paymentMode: String(le.paymentMode || "Cash"),
              referenceNo: String(le.referenceNo || ""),
              linkedInvoiceId,
              linkedInvoiceNo: String(le.linkedInvoiceNo || ""),
              metalType: String(le.metalType || "Cash"),
              grossWeight: roundMetal(le.grossWeight || 0),
              purity: roundPurity(le.purity ?? 100),
              fineWeight: roundMetal(le.fineWeight || 0),
              ratePerGram: roundCash(le.ratePerGram || 0),
              goldDebit: roundMetal(le.goldDebit || 0),
              goldCredit: roundMetal(le.goldCredit || 0),
              goldBalance: roundMetal(le.goldBalance || 0),
              goldBalanceType: String(le.goldBalanceType || "Gold Settled"),
              silverDebit: roundMetal(le.silverDebit || 0),
              silverCredit: roundMetal(le.silverCredit || 0),
              silverBalance: roundMetal(le.silverBalance || 0),
              silverBalanceType: String(le.silverBalanceType || "Silver Settled"),
              sourceType: String(le.sourceType || ""),
              sourceId: String(le.sourceId || ""),
              settlementId: String(le.settlementId || ""),
              settlementDetails: parseJsonSafe(le.settlementDetails),
              isReversed: Boolean(le.isReversed),
              isCancelled: Boolean(le.isCancelled),
              itemDetails: parseJsonSafe(le.itemDetails),
              notes: String(le.notes || ""),
              auditTrail: parseJsonSafe(le.auditTrail),
              createdBy: String(le.createdBy || "Migration"),
              createdAt: le.createdAt ? new Date(le.createdAt) : new Date(),
            },
          });

          if (Array.isArray(le.allocatedInvoiceIds)) {
            for (const oldInvId of le.allocatedInvoiceIds) {
              const newInvId = resolveMappedUuid(idMap, "invoices", oldInvId);
              if (newInvId) {
                await prisma.ledgerInvoiceAllocation.upsert({
                  where: { ledgerEntryId_invoiceId: { ledgerEntryId: id, invoiceId: newInvId } },
                  update: {},
                  create: { ledgerEntryId: id, invoiceId: newInvId },
                });
              }
            }
          }
        }
        rep.importedCount++;
      } catch (e: any) {
        rep.errors.push(`${le._id}: ${e.message}`);
      }
    }
    reports.push(rep);
  }

  // 13. UniversalLedgerEntries, AuditLogs, Notifications
  {
    const repU: CollectionReport = { collection: "universalledgerentries", sourceCount: collectionsData.universalledgerentries.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const u of collectionsData.universalledgerentries) {
      try {
        const id = deterministicUuid("universal_ledger_entries", String(u._id));
        const txId = String(u.transactionId || `TXN-${id.slice(0, 8)}`);
        if (!dryRun) {
          await prisma.universalLedgerEntry.upsert({
            where: { tenantId_transactionId: { tenantId, transactionId: txId } },
            update: {},
            create: {
              id,
              tenantId,
              transactionId: txId,
              module: String(u.module || "AUDIT"),
              subModule: String(u.subModule || ""),
              transactionType: String(u.transactionType || "MIGRATED"),
              transactionDate: u.transactionDate ? new Date(u.transactionDate) : new Date(),
              dateStr: String(u.dateStr || formatIsoDate(u.transactionDate)),
              referenceType: String(u.referenceType || ""),
              referenceId: String(u.referenceId || ""),
              referenceNumber: String(u.referenceNumber || ""),
              partyType: String(u.partyType || "System"),
              partyId: String(u.partyId || ""),
              partyName: String(u.partyName || ""),
              productId: String(u.productId || ""),
              productName: String(u.productName || ""),
              grossWeight: roundMetal(u.grossWeight || 0),
              netWeight: roundMetal(u.netWeight || 0),
              purity: roundPurity(u.purity || 0),
              fineWeight: roundMetal(u.fineWeight || 0),
              totalAmount: roundCash(u.totalAmount || 0),
              debitAmount: roundCash(u.debitAmount || 0),
              creditAmount: roundCash(u.creditAmount || 0),
              isCancelled: Boolean(u.isCancelled),
              notes: String(u.notes || ""),
              remarks: String(u.remarks || ""),
              performedBy: String(u.performedBy || "Migration"),
            },
          });
        }
        repU.importedCount++;
      } catch (e: any) {
        repU.errors.push(`${u._id}: ${e.message}`);
      }
    }
    reports.push(repU);

    const repA: CollectionReport = { collection: "auditlogs", sourceCount: collectionsData.auditlogs.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const a of collectionsData.auditlogs) {
      try {
        const id = deterministicUuid("audit_logs", String(a._id));
        if (!dryRun) {
          await prisma.auditLog.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              user: String(a.user || "System Admin"),
              role: String(a.role || "Admin"),
              action: String(a.action || "MIGRATED"),
              module: String(a.module || "SYSTEM"),
              recordId: String(a.recordId || ""),
              recordTitle: String(a.recordTitle || ""),
              oldValue: parseJsonSafe(a.oldValue),
              newValue: parseJsonSafe(a.newValue),
              notes: String(a.notes || ""),
              timestamp: a.timestamp ? new Date(a.timestamp) : new Date(),
            },
          });
        }
        repA.importedCount++;
      } catch (e: any) {
        repA.errors.push(`${a._id}: ${e.message}`);
      }
    }
    reports.push(repA);

    const repN: CollectionReport = { collection: "notifications", sourceCount: collectionsData.notifications.length, importedCount: 0, skippedCount: 0, errors: [] };
    for (const n of collectionsData.notifications) {
      try {
        const id = deterministicUuid("notifications", String(n._id));
        if (!dryRun) {
          await prisma.notification.upsert({
            where: { id },
            update: {},
            create: {
              id,
              tenantId,
              title: String(n.title || "Notification"),
              body: String(n.body || n.message || ""),
              tone: String(n.tone || "info"),
              category: String(n.category || "System"),
              priority: String(n.priority || "Normal"),
              isRead: Boolean(n.isRead),
            },
          });
        }
        repN.importedCount++;
      } catch (e: any) {
        repN.errors.push(`${n._id}: ${e.message}`);
      }
    }
    reports.push(repN);
  }

  // Advance sequence floors so new documents never collide with migrated numbers
  if (!dryRun) {
    await SequenceService.bumpSequenceFloor(tenantId, "CUST_CODE", "", Math.max(1000, collectionsData.customers.length));
    await SequenceService.bumpSequenceFloor(tenantId, "SUP_CODE", "", Math.max(5000, collectionsData.suppliers.length + 5000));
    await SequenceService.bumpSequenceFloor(tenantId, "INV", "", collectionsData.invoices.length);
    await SequenceService.bumpSequenceFloor(tenantId, "PUR", "", collectionsData.purchaseorders.length);
    await SequenceService.bumpSequenceFloor(tenantId, "JOB", "", collectionsData.jobworks.length);
  }

  // Balance Reconciliation Check
  const [pgCustomers, pgSuppliers, pgKarigars, pgLots] = await Promise.all([
    prisma.customer.findMany({ where: { tenantId } }),
    prisma.supplier.findMany({ where: { tenantId } }),
    prisma.karigar.findMany({ where: { tenantId } }),
    prisma.inventoryLot.findMany({ where: { tenantId } }),
  ]);

  const customerBalanceMismatches: MigrationReport["reconciliation"]["customerBalanceMismatches"] = [];
  for (const cust of pgCustomers) {
    const entries = await prisma.ledgerEntry.findMany({
      where: {
        tenantId,
        isCancelled: false,
        isReversed: false,
        reversalOfTransactionId: null,
        OR: [{ customerId: cust.id }, { partyId: cust.id }],
      },
    });
    if (entries.length === 0) continue;
    const calcCash = roundCash(entries.reduce((acc, e) => acc.plus(e.debit).minus(e.credit), toDec(0)));
    const calcGold = roundMetal(entries.reduce((acc, e) => acc.plus(e.goldDebit).minus(e.goldCredit), toDec(0)));
    const cashDiff = decNum(calcCash.minus(cust.outstanding));
    const goldDiff = decNum(calcGold.minus(cust.goldBalance));
    if (Math.abs(cashDiff) > 0.01 || Math.abs(goldDiff) > 0.005) {
      customerBalanceMismatches.push({ code: cust.code, name: cust.name, cashDiff, goldDiff });
    }
  }

  const finalReport: MigrationReport = {
    startedAt,
    finishedAt: new Date().toISOString(),
    dryRun,
    sourceMode,
    tenantId,
    collections: reports,
    reconciliation: {
      customersChecked: pgCustomers.length,
      customerBalanceMismatches,
      suppliersChecked: pgSuppliers.length,
      karigarsChecked: pgKarigars.length,
      inventoryLotsChecked: pgLots.length,
    },
    idMapCount: idMap.size,
  };

  if (options.reportPath) {
    fs.writeFileSync(options.reportPath, JSON.stringify({ report: finalReport, idMap: Object.fromEntries(idMap) }, null, 2));
  }

  return finalReport;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const mongoArg = args.find((a) => a.startsWith("--mongo-uri="))?.split("=").slice(1).join("=");
  const jsonArg = args.find((a) => a.startsWith("--json-dir="))?.split("=").slice(1).join("=");
  const reportArg = args.find((a) => a.startsWith("--report="))?.split("=").slice(1).join("=");
  const dryRun = args.includes("--dry-run");

  runMongoToPostgresMigration({
    mongoUri: mongoArg || process.env.MONGODB_URI,
    jsonDir: jsonArg,
    dryRun,
    reportPath: reportArg,
  })
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Migration Error]", err);
      process.exit(1);
    });
}
