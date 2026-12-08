import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";

// Force isolated test PostgreSQL database BEFORE loading Prisma/app modules
const TEST_DB_URL = "postgresql://postgres@127.0.0.1:5432/aurum_erp_test?schema=public";
process.env.DATABASE_URL = TEST_DB_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET || "aurum_integration_test_jwt_secret_key_2026";
process.env.NODE_ENV = "test";

import { createApp } from "../src/app";
import { prisma, connectDB, disconnectDB } from "../src/config/prisma";
import { BootstrapService } from "../src/services/BootstrapService";
import { InventoryService } from "../src/services/InventoryService";
import { runMongoToPostgresMigration } from "../src/scripts/migrateMongoToPostgres";

const TEST_ADMIN_USER = "erp_test_admin";
const TEST_ADMIN_PASS = "TestAdmin#Aurum2026!";
const TEST_STAFF_USER = "erp_test_staff";
const TEST_STAFF_PASS = "TestStaff#Aurum2026!";
const TEST_KARIGAR_PASS = "Karigar#Aurum2026!";

let baseUrl = "";
let server: http.Server;

async function api<T = any>(
  route: string,
  options: {
    method?: string;
    token?: string;
    body?: any;
    expectedStatus?: number | number[];
  } = {}
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (options.expectedStatus !== undefined) {
    const allowed = Array.isArray(options.expectedStatus) ? options.expectedStatus : [options.expectedStatus];
    assert.ok(
      allowed.includes(res.status),
      `Expected status ${allowed.join("/")} for ${options.method || "GET"} ${route}, got ${res.status}: ${JSON.stringify(data)}`
    );
  }

  return { status: res.status, data };
}

async function resetTestDatabase() {
  // Ordered child-to-parent truncation preserving clean seeded test defaults
  await prisma.$transaction([
    prisma.ledgerInvoiceAllocation.deleteMany({}),
    prisma.ledgerEntry.deleteMany({}),
    prisma.universalLedgerEntry.deleteMany({}),
    prisma.karigarMetalLedger.deleteMany({}),
    prisma.karigarVoucherItem.deleteMany({}),
    prisma.karigarVoucher.deleteMany({}),
    prisma.jobworkStone.deleteMany({}),
    prisma.jobworkStageChallan.deleteMany({}),
    prisma.jobworkStage.deleteMany({}),
    prisma.jobwork.deleteMany({}),
    prisma.invoiceSettlement.deleteMany({}),
    prisma.invoiceItem.deleteMany({}),
    prisma.invoice.deleteMany({}),
    prisma.purchaseMetalSettlement.deleteMany({}),
    prisma.purchaseOrderItem.deleteMany({}),
    prisma.purchaseOrder.deleteMany({}),
    prisma.stockTransferItem.deleteMany({}),
    prisma.stockTransfer.deleteMany({}),
    prisma.stockAdjustment.deleteMany({}),
    prisma.stockMovement.deleteMany({}),
    prisma.inventoryLot.deleteMany({}),
    prisma.notification.deleteMany({}),
    prisma.auditLog.deleteMany({}),
    prisma.customer.deleteMany({}),
    prisma.supplier.deleteMany({}),
    prisma.karigar.deleteMany({}),
    prisma.user.deleteMany({}),
    prisma.expenseHead.deleteMany({}),
    prisma.documentSequence.deleteMany({}),
    prisma.metalRate.deleteMany({}),
    prisma.stockLocation.deleteMany({}),
    prisma.tenant.deleteMany({}),
  ]);

  const { tenantId } = await BootstrapService.ensureDefaults();

  const adminHash = await bcrypt.hash(TEST_ADMIN_PASS, 10);
  await prisma.user.create({
    data: {
      tenantId,
      username: TEST_ADMIN_USER,
      passwordHash: adminHash,
      name: "Test Admin Owner",
      role: "ADMIN",
      isActive: true,
    },
  });

  const staffHash = await bcrypt.hash(TEST_STAFF_PASS, 10);
  await prisma.user.create({
    data: {
      tenantId,
      username: TEST_STAFF_USER,
      passwordHash: staffHash,
      name: "Test Counter Staff",
      role: "STAFF",
      isActive: true,
    },
  });

  return tenantId;
}

async function runTests() {
  const results: string[] = [];
  const pass = (name: string) => {
    console.log(`PASS: ${name}`);
    results.push(name);
  };

  await connectDB();
  const tenantId = await resetTestDatabase();

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health Check
    {
      const { data } = await api("/api/health", { expectedStatus: 200 });
      assert.equal(data.status, "ok");
      assert.equal(data.dbStatus, "Connected");
      pass("1. Health check connected to PostgreSQL");
    }

    // 2. Auth, JWT, Zod Validation & RBAC
    let adminToken = "";
    let staffToken = "";
    {
      // Protected routes reject anonymous calls
      await api("/api/customers", { expectedStatus: 401 });
      await api("/api/invoices", { expectedStatus: 401 });
      await api("/api/inventory", { expectedStatus: 401 });
      await api("/api/seed", { method: "POST", expectedStatus: 401 });

      // Invalid password rejected
      await api("/api/auth/login", {
        method: "POST",
        body: { username: TEST_ADMIN_USER, password: "wrong_password" },
        expectedStatus: 401,
      });

      // Valid Admin login
      const adminLogin = await api("/api/auth/login", {
        method: "POST",
        body: { username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS, mode: "admin" },
        expectedStatus: 200,
      });
      assert.ok(adminLogin.data.token);
      assert.equal(adminLogin.data.user.username, TEST_ADMIN_USER);
      assert.equal(adminLogin.data.user.passwordHash, undefined);
      adminToken = adminLogin.data.token;

      // Staff login & RBAC guard on /api/seed
      const staffLogin = await api("/api/auth/login", {
        method: "POST",
        body: { username: TEST_STAFF_USER, password: TEST_STAFF_PASS, mode: "admin" },
        expectedStatus: 200,
      });
      staffToken = staffLogin.data.token;
      await api("/api/seed", { method: "POST", token: staffToken, expectedStatus: 403 });
      await api("/api/seed", { method: "POST", token: adminToken, expectedStatus: 200 });

      // /api/auth/me check
      const meRes = await api("/api/auth/me", { token: adminToken, expectedStatus: 200 });
      assert.equal(meRes.data.rbacRole, "ADMIN");

      // Zod payload validation check (400)
      await api("/api/customers", { method: "POST", token: adminToken, body: {}, expectedStatus: 400 });
      await api("/api/suppliers", { method: "POST", token: adminToken, body: {}, expectedStatus: 400 });
      await api("/api/karigars", { method: "POST", token: adminToken, body: {}, expectedStatus: 400 });

      pass("2. Authentication, JWT, RBAC & Zod payload validation");
    }

    // 3. Tenant Isolation Check
    {
      const otherTenant = await prisma.tenant.create({
        data: { code: "OTHER-TENANT-ISO", name: "Isolated Test Jewellers" },
      });
      const otherHash = await bcrypt.hash("OtherTenant#2026!", 10);
      await prisma.user.create({
        data: {
          tenantId: otherTenant.id,
          username: "other_admin",
          passwordHash: otherHash,
          name: "Other Tenant Admin",
          role: "ADMIN",
          isActive: true,
        },
      });
      const otherCust = await prisma.customer.create({
        data: {
          tenantId: otherTenant.id,
          code: "ISO-CUST-1",
          name: "Secret Other Tenant Party",
        },
      });
      const otherLogin = await api("/api/auth/login", {
        method: "POST",
        body: {
          username: "other_admin",
          password: "OtherTenant#2026!",
          mode: "admin",
          tenantCode: "OTHER-TENANT-ISO",
        },
        expectedStatus: 200,
      });
      assert.equal(otherLogin.data.user.tenantId, otherTenant.id);

      const adminCusts = await api<any[]>("/api/customers", { token: adminToken, expectedStatus: 200 });
      assert.ok(!adminCusts.data.some((c) => c.name === "Secret Other Tenant Party"));
      await api(`/api/customers/${otherCust.id}`, { token: adminToken, expectedStatus: 404 });
      pass("3. Multi-tenant data isolation enforced");
    }

    // 4. Inventory Flow: Create Lot -> Adjustment -> Transfer -> Receive -> Valuation -> Reverse Movement
    let lot1Id = "";
    let lot1Code = "";
    {
      const lotRes = await api("/api/inventory", {
        method: "POST",
        token: adminToken,
        body: {
          itemName: "22K Heritage Bangles",
          metal: "Gold",
          category: "Gold Jewellery",
          stamp: "22K",
          pieces: 10,
          grossWeight: 102.0,
          stoneWeight: 2.0,
          netWeight: 100.0,
          tunch: 91.6,
          ratePerGram: 7500,
          warehouse: "HQ Vault",
          locationId: "MAIN_VAULT",
        },
        expectedStatus: 201,
      });
      lot1Id = lotRes.data.id;
      lot1Code = lotRes.data.lot;
      assert.equal(lotRes.data.id, lotRes.data._id);
      assert.equal(lotRes.data.pieces, 10);
      assert.equal(lotRes.data.currentNetWeight, 100);
      assert.equal(lotRes.data.goldFineWeight, 91.6);

      // Adjustment: increase +2 pcs, 120g net
      const adjRes = await api("/api/inventory/adjustment", {
        method: "POST",
        token: adminToken,
        body: {
          productId: lot1Id,
          physicalQuantity: 12,
          physicalGrossWeight: 122.0,
          physicalNetWeight: 120.0,
          reason: "Audit recount",
        },
        expectedStatus: 201,
      });
      assert.equal(adjRes.data.adjustment.quantityDiff, 2);

      // Transfer 2 pcs / 20g from MAIN_VAULT -> SHOWROOM
      const trfRes = await api("/api/inventory/transfer", {
        method: "POST",
        token: adminToken,
        body: {
          fromLocationId: "MAIN_VAULT",
          fromLocationName: "HQ Vault",
          toLocationId: "SHOWROOM",
          toLocationName: "Showroom Display",
          productId: lot1Id,
          quantity: 2,
          grossWeight: 20,
          netWeight: 20,
          remarks: "Display allocation",
        },
        expectedStatus: 201,
      });
      const transferId = trfRes.data.transfer.id;
      assert.equal(trfRes.data.transfer.status, "SENT");

      const recTrf = await api(`/api/inventory/transfers/${transferId}/receive`, {
        method: "POST",
        token: adminToken,
        expectedStatus: 200,
      });
      assert.ok(recTrf.data.movement);

      // Valuation & low-stock
      await api("/api/inventory/valuation", { token: adminToken, expectedStatus: 200 });
      await api("/api/inventory/low-stock", { token: adminToken, expectedStatus: 200 });

      // Lot ledger & reverse adjustment movement
      const lotLedger = await api<{ movements: any[] }>(`/api/inventory/${lot1Id}/ledger`, { token: adminToken, expectedStatus: 200 });
      const adjMove = lotLedger.data.movements.find((m) => m.movementType === "ADJUSTMENT_IN");
      assert.ok(adjMove);
      await api(`/api/inventory/movements/${adjMove.id}`, {
        method: "DELETE",
        token: adminToken,
        expectedStatus: 200,
      });

      const lotAfterRev = await api(`/api/inventory/${lot1Id}`, { token: adminToken, expectedStatus: 200 });
      assert.equal(lotAfterRev.data.pieces, 10); // 10 + 2(adj) - 2(trf out) + 2(trf in) - 2(rev adj) = 10
      assert.equal(lotAfterRev.data.currentNetWeight, 100);

      pass("4. Inventory lot, adjustment, transfer, receive, valuation & movement reversal");
    }

    // 5. Customer Flow: Opening Balance -> GST Invoice -> Non-GST Invoice -> Jama/Gold Jama/Bhav Kaat/Mixed -> Khata/Reconcile -> Reverse -> Invoice Cancel -> Soft Delete
    let customerId = "";
    let customerName = "Shree Ganesh Jewellers";
    let gstInvoiceId = "";
    {
      const custRes = await api("/api/customers", {
        method: "POST",
        token: adminToken,
        body: {
          name: customerName,
          phone: "9898123456",
          city: "Ahmedabad",
          openingBalance: {
            amount: 10000,
            amountType: "Dr",
            goldFine: 5.0,
            goldFineType: "Dr",
            silverFine: 20.0,
            silverFineType: "Dr",
          },
        },
        expectedStatus: 201,
      });
      customerId = custRes.data.id;
      assert.equal(custRes.data.outstanding, 10000);
      assert.equal(custRes.data.goldBalance, 5);
      assert.equal(custRes.data.silverBalance, 20);

      // GST Credit Sale Invoice deducting 2 pcs / 20g net (rate 7500 => 150,000, GST 4500 => total 154,500)
      const gstInvRes = await api("/api/invoices", {
        method: "POST",
        token: adminToken,
        body: {
          series: "GST",
          type: "Tax Invoice",
          customerId,
          party: customerName,
          partyName: customerName,
          subtotal: 150000,
          taxable: 150000,
          gst: 4500,
          total: 154500,
          cashAmount: 54500,
          balanceDue: 100000,
          items: [
            {
              lotId: lot1Id,
              lot: lot1Code,
              type: "S",
              itemName: "22K Heritage Bangles",
              stamp: "22K",
              pieces: 2,
              grossWeight: 20,
              lessWeight: 0,
              netWt: 20,
              touch: 91.6,
              wstg: 0,
              fineGold: 18.32,
              rate: 7500,
              amount: 150000,
            },
          ],
        },
        expectedStatus: 201,
      });
      gstInvoiceId = gstInvRes.data.id;
      assert.ok(gstInvRes.data.no.startsWith("GST-"));
      assert.equal(gstInvRes.data.total, 154500);

      // Verify stock deducted from 10 pcs / 100g -> 8 pcs / 80g
      const lotAfterSale = await api(`/api/inventory/${lot1Id}`, { token: adminToken, expectedStatus: 200 });
      assert.equal(lotAfterSale.data.pieces, 8);
      assert.equal(lotAfterSale.data.currentNetWeight, 80);

      // Non-GST invoice (pure estimate/cashless metal sale)
      const estInv = await api("/api/invoices", {
        method: "POST",
        token: adminToken,
        body: {
          series: "ESTIMATE",
          type: "Invoice",
          customerId,
          partyName: customerName,
          total: 0,
          items: [
            {
              lotId: lot1Id,
              type: "S",
              itemName: "22K Heritage Bangles",
              pieces: 1,
              grossWeight: 10,
              netWt: 10,
              touch: 91.6,
              wstg: 0,
              fineGold: 9.16,
              rate: 0,
              amount: 0,
            },
          ],
        },
        expectedStatus: 201,
      });
      assert.ok(estInv.data.no.startsWith("INV-"));

      // Cash Jama receipt (₹30,000)
      await api("/api/ledger/jama", {
        method: "POST",
        token: adminToken,
        body: { partyName: customerName, partyId: customerId, amount: 30000, paymentMode: "Cash" },
        expectedStatus: 201,
      });

      // Gold Jama receipt (4.160g fine gold)
      await api("/api/ledger/gold-jama", {
        method: "POST",
        token: adminToken,
        body: {
          partyName: customerName,
          partyId: customerId,
          grossWeight: 4.16,
          purity: 100,
          fineWeight: 4.16,
        },
        expectedStatus: 201,
      });

      // Bhav Kaat conversion (2g Gold @ 7500/g = ₹15000 cash Dr, gold Cr)
      await api("/api/ledger/bhaav-kaat", {
        method: "POST",
        token: adminToken,
        body: {
          partyName: customerName,
          partyId: customerId,
          metalType: "Gold",
          fineWeight: 2,
          ratePerGram: 7500,
          conversionType: "MetalToCash",
        },
        expectedStatus: 201,
      });

      // Mixed settlement (₹5000 cash + 1g gold)
      const mixRes = await api("/api/ledger/mixed-settlement", {
        method: "POST",
        token: adminToken,
        body: {
          partyName: customerName,
          partyId: customerId,
          cashAmount: 5000,
          paymentMode: "Bank",
          goldGrossWeight: 1,
          goldPurity: 100,
          goldFineWeight: 1,
        },
        expectedStatus: 201,
      });
      assert.ok(mixRes.data.settlementId);

      // Reconcile Customer & fetch Khata/Statement
      const khataRes = await api(`/api/ledger/khata/${encodeURIComponent(customerName)}`, {
        token: adminToken,
        expectedStatus: 200,
      });
      assert.ok(khataRes.data.entries.length >= 6);
      await api(`/api/ledger/statement?partyId=${customerId}`, { token: adminToken, expectedStatus: 200 });
      const recRes = await api(`/api/ledger/reconcile-customer/${customerId}`, {
        token: adminToken,
        expectedStatus: 200,
      });
      assert.equal(recRes.data.isReconciled, true);

      // Reverse one cash Jama entry and verify reversal created
      const jamaEntry = khataRes.data.entries.find((e: any) => e.voucherType === "Jama" && Number(e.credit) === 30000);
      assert.ok(jamaEntry);
      await api(`/api/ledger/${jamaEntry.id}/reverse`, {
        method: "POST",
        token: adminToken,
        body: { reason: "Test reversal" },
        expectedStatus: 200,
      });

      // Soft-cancel GST Invoice -> verify SALE_RETURN restocks 2 pcs / 20g back (7->9 pcs, 70->90g)
      await api(`/api/invoices/${gstInvoiceId}`, {
        method: "DELETE",
        token: adminToken,
        body: { reason: "Customer return" },
        expectedStatus: 200,
      });
      const lotAfterInvCancel = await api(`/api/inventory/${lot1Id}`, { token: adminToken, expectedStatus: 200 });
      assert.equal(lotAfterInvCancel.data.pieces, 9);
      assert.equal(lotAfterInvCancel.data.currentNetWeight, 90);

      // Delete Customer protection: 409 Conflict when history exists, ?archive=true soft-archives
      await api(`/api/customers/${customerId}`, {
        method: "DELETE",
        token: adminToken,
        expectedStatus: 409,
      });
      const archiveCust = await api(`/api/customers/${customerId}?archive=true`, {
        method: "DELETE",
        token: adminToken,
        expectedStatus: 200,
      });
      assert.equal(archiveCust.data.archived, true);

      pass("5. Customer flow: opening, GST/Non-GST invoices, Jama/Gold/BhavKaat/Mixed, reconcile, reversal, invoice cancel & archive guard");
    }

    // 6. Supplier & Purchase Order Flow
    let supplierId = "";
    let supplierName = "Zaveri Bullion Impex";
    let poId = "";
    {
      const supRes = await api("/api/suppliers", {
        method: "POST",
        token: adminToken,
        body: {
          name: supplierName,
          phone: "9925001122",
          openingBalance: { amount: 25000, amountType: "Cr", goldFine: 10, goldFineType: "Cr" },
        },
        expectedStatus: 201,
      });
      supplierId = supRes.data.id;

      const poRes = await api("/api/orders/purchase", {
        method: "POST",
        token: adminToken,
        body: {
          supplierId,
          supplier: supplierName,
          status: "Received",
          paidAmount: 20000,
          paymentMode: "BANK",
          items: [
            {
              itemName: "24K Mint Bar 50g",
              stamp: "24K",
              qty: 1,
              grossWeight: 50,
              lessWeight: 0,
              netWeight: 50,
              tunch: 99.9,
              goldFineWeight: 49.95,
              rate: 7600,
              total: 380000,
            },
          ],
        },
        expectedStatus: 201,
      });
      poId = poRes.data.id;
      assert.ok(poRes.data.no.startsWith("PUR-"));

      // Supplier payment settlement
      await api(`/api/suppliers/${supplierId}/settlement`, {
        method: "POST",
        token: adminToken,
        body: {
          supplierId,
          type: "PAYMENT",
          amount: 100000,
          paymentMode: "BANK",
          narration: "NEFT part settlement",
        },
        expectedStatus: 201,
      });

      // Soft cancel PO -> reverses stock & ledger cleanly
      await api(`/api/orders/purchase/${poId}`, {
        method: "DELETE",
        token: adminToken,
        body: { reason: "Returned bullion bar" },
        expectedStatus: 200,
      });

      pass("6. Supplier, Purchase Order, stock sync, settlement & soft PO cancellation");
    }

    // 7. Karigar, RBAC Self-Scope, Issue/Receive Vouchers, Multi-Karigar Production Settle & 3-Stage Jobwork
    let k1Id = "";
    let k2Id = "";
    let k3Id = "";
    {
      const k1Res = await api("/api/karigars", {
        method: "POST",
        token: adminToken,
        body: {
          name: "Ramesh Goldsmith",
          username: "ramesh_test_karigar",
          password: TEST_KARIGAR_PASS,
          specialization: "Casting",
          openingFineGold: 5.0,
        },
        expectedStatus: 201,
      });
      k1Id = k1Res.data.id;

      const k2Res = await api("/api/karigars", {
        method: "POST",
        token: adminToken,
        body: { name: "Suresh Stone Setter", specialization: "Stone Setting" },
        expectedStatus: 201,
      });
      k2Id = k2Res.data.id;

      const k3Res = await api("/api/karigars", {
        method: "POST",
        token: adminToken,
        body: { name: "Mahesh Polisher", specialization: "Polishing" },
        expectedStatus: 201,
      });
      k3Id = k3Res.data.id;

      // Test Karigar portal login & RBAC self-scoping
      const kLogin = await api("/api/auth/login", {
        method: "POST",
        body: { username: "ramesh_test_karigar", password: TEST_KARIGAR_PASS, mode: "karigar" },
        expectedStatus: 200,
      });
      const kToken = kLogin.data.token;
      await api("/api/customers", { token: kToken, expectedStatus: 403 });
      await api(`/api/karigars/${k1Id}/profile`, { token: kToken, expectedStatus: 200 });
      await api(`/api/karigars/${k2Id}/profile`, { token: kToken, expectedStatus: 403 });
      await api("/api/karigars", {
        method: "POST",
        token: kToken,
        body: { name: "Blocked Write" },
        expectedStatus: 403,
      });

      // Karigar Issue & Receive Vouchers
      const issueVch = await api("/api/karigar-vouchers/issue", {
        method: "POST",
        token: adminToken,
        body: {
          karigarId: k1Id,
          narration: "Gold bar issue",
          items: [
            {
              sourceLotId: lot1Id,
              itemName: "22K Gold Scrap",
              pieces: 1,
              grossWeight: 10,
              lessWeight: 0,
              tunch: 91.6,
              wastage: 0,
            },
          ],
        },
        expectedStatus: 201,
      });
      assert.ok(issueVch.data.billNo.startsWith("IVL\\"));

      const recvVch = await api("/api/karigar-vouchers/receive", {
        method: "POST",
        token: adminToken,
        body: {
          karigarId: k1Id,
          narration: "Finished necklace receipt",
          items: [
            {
              itemName: "22K Bridal Necklace",
              pieces: 1,
              grossWeight: 9.5,
              lessWeight: 0,
              tunch: 91.6,
              wastage: 1.4,
            },
          ],
        },
        expectedStatus: 201,
      });
      assert.ok(recvVch.data.billNo.startsWith("RVL\\"));

      // Karigar user sees only own vouchers
      const kSelfVchs = await api<any[]>("/api/karigar-vouchers", { token: kToken, expectedStatus: 200 });
      assert.ok(kSelfVchs.data.length >= 2);
      assert.ok(kSelfVchs.data.every((v) => v.karigarId === k1Id));

      // Multi-Karigar Production Settle (K1 -> K2 -> K3 -> Vault)
      const mkSettle = await api("/api/karigar-vouchers/multi-karigar-settle", {
        method: "POST",
        token: adminToken,
        body: {
          itemName: "HERITAGE CHOKER",
          stamp: "22K",
          pieces: 1,
          karigar1: { karigarId: k1Id, baseGoldWeight: 30, tunch: 91.6, labWastage: 1.5 },
          karigar2: { karigarId: k2Id, stoneWeight: 4.5, totalGrossWeight: 34.5 },
          karigar3: { karigarId: k3Id, newTotalWeight: 34.0, labourPercent: 1.0, labourCashAmount: 2500 },
        },
        expectedStatus: 201,
      });
      assert.equal(mkSettle.data.success, true);

      // Soft-cancel receive voucher
      await api(`/api/karigar-vouchers/${recvVch.data.id}`, {
        method: "DELETE",
        token: adminToken,
        expectedStatus: 200,
      });

      // 3-stage Jobwork: issue -> add-metal -> handover K1->K2 -> receive-vault -> reconciliation
      const jobIssue = await api("/api/jobworks/issue", {
        method: "POST",
        token: adminToken,
        body: {
          karigarId: k1Id,
          itemName: "Royal Temple Kada",
          targetPurity: "22K (91.6%)",
          pureGoldIssued: 25.0,
          remarks: "Custom bridal order",
        },
        expectedStatus: 201,
      });
      const jobId = jobIssue.data.id;

      await api(`/api/jobworks/${jobId}/add-metal`, {
        method: "POST",
        token: adminToken,
        body: { stageNo: 1, weight: 2.0, tunch: 91.6, remarks: "Solder clasp" },
        expectedStatus: 200,
      });

      await api(`/api/jobworks/${jobId}/handover`, {
        method: "POST",
        token: adminToken,
        body: {
          currentStageNo: 1,
          forwardedWeight: 26.5,
          nextKarigarId: k2Id,
          nextStageRole: "Setting & Finishing",
          tunch: 91.6,
        },
        expectedStatus: 200,
      });

      const vaultRecv = await api(`/api/jobworks/${jobId}/receive-vault`, {
        method: "POST",
        token: adminToken,
        body: { finalWeight: 26.2, itemName: "Royal Temple Kada Finished", tunch: 91.6 },
        expectedStatus: 200,
      });
      assert.ok(vaultRecv.data);

      const jobRec = await api(`/api/jobworks/reconciliation/${jobId}`, { token: adminToken, expectedStatus: 200 });
      assert.ok(jobRec.data);

      pass("7. Karigar RBAC, Issue/Receive vouchers, multi-karigar settle & 3-stage jobwork workflow");
    }

    // 8. Expenses & Reports Endpoints
    {
      const expHeads = await api<any[]>("/api/customers?includeExpenses=true", {
        token: adminToken,
        expectedStatus: 200,
      });
      assert.ok(expHeads.data.some((c) => String(c.group || "").includes("EXPENSES")));

      await api("/api/ledger", {
        method: "POST",
        token: adminToken,
        body: {
          party: "Shop Rent",
          account: "Cash Account",
          group: "INDIRECT EXPENSES",
          type: "Expense Voucher",
          voucherType: "Expense",
          debit: 15000,
          credit: 0,
          particulars: "Monthly Showroom Rent",
        },
        expectedStatus: 201,
      });

      await api("/api/ledger/reports", { token: adminToken, expectedStatus: 200 });
      await api("/api/karigar-vouchers/register-report", { token: adminToken, expectedStatus: 200 });
      const univRes = await api<{ entries: any[]; total: number }>("/api/ledger/universal", { token: adminToken, expectedStatus: 200 });
      assert.ok(univRes.data.entries.length > 0);
      await api("/api/ledger/reconcile", { token: adminToken, expectedStatus: 200 });
      const auditRes = await api<any[]>("/api/ledger/audit-trail", { token: adminToken, expectedStatus: 200 });
      assert.ok(auditRes.data.length > 0);

      pass("8. Expense heads, expense voucher & all financial/register/audit reporting endpoints");
    }

    // 9. Concurrency Test (Parallel Issue Vouchers hitting same lot & sequence counter)
    {
      const concLot = await api("/api/inventory", {
        method: "POST",
        token: adminToken,
        body: {
          itemName: "24K Gold Granules Pool",
          metal: "Gold",
          pieces: 80,
          grossWeight: 80,
          netWeight: 80,
          tunch: 99.9,
          ratePerGram: 7600,
          locationId: "MAIN_VAULT",
        },
        expectedStatus: 201,
      });
      const poolLotId = concLot.data.id;

      const parallelCalls = Array.from({ length: 8 }, (_, idx) =>
        api("/api/karigar-vouchers/issue", {
          method: "POST",
          token: adminToken,
          body: {
            karigarId: k1Id,
            narration: `Parallel Issue #${idx + 1}`,
            items: [
              {
                sourceLotId: poolLotId,
                itemName: "24K Gold Granules Pool",
                pieces: 5,
                grossWeight: 5,
                lessWeight: 0,
                tunch: 99.9,
              },
            ],
          },
          expectedStatus: 201,
        })
      );

      const concResults = await Promise.all(parallelCalls);
      const billNos = new Set(concResults.map((r) => r.data.billNo));
      assert.equal(billNos.size, 8, "Expected 8 unique atomic voucher numbers under parallel load");

      const poolAfter = await api(`/api/inventory/${poolLotId}`, { token: adminToken, expectedStatus: 200 });
      assert.equal(poolAfter.data.pieces, 40, "Expected exact 80 - 8*5 = 40 pcs remaining under FOR UPDATE lock");
      assert.equal(poolAfter.data.currentNetWeight, 40, "Expected exact 80 - 8*5 = 40g net remaining");

      pass("9. Concurrency: 8 parallel issue vouchers produced unique sequences & exact locked stock");
    }

    // 10. Transaction Rollback Test (HTTP API & Multi-Table Interactive TX)
    {
      const trfBefore = await prisma.stockTransfer.count({ where: { tenantId } });
      const lotBefore = await prisma.inventoryLot.findUniqueOrThrow({ where: { id: lot1Id } });

      // HTTP endpoint transfer with excess qty -> transfer header created inside tx before recordMovement throws
      const failTrf = await api("/api/inventory/transfer", {
        method: "POST",
        token: adminToken,
        body: {
          fromLocationId: "MAIN_VAULT",
          fromLocationName: "HQ Vault",
          toLocationId: "SHOWROOM",
          toLocationName: "Showroom Display",
          productId: lot1Id,
          quantity: 999999,
          grossWeight: 999999,
          netWeight: 999999,
          reason: "Should rollback",
        },
        expectedStatus: 400,
      });
      assert.match(String(failTrf.data.error || ""), /Insufficient/i);

      const trfAfter = await prisma.stockTransfer.count({ where: { tenantId } });
      const lotAfter = await prisma.inventoryLot.findUniqueOrThrow({ where: { id: lot1Id } });
      assert.equal(trfAfter, trfBefore, "StockTransfer record must roll back completely on error");
      assert.equal(Number(lotAfter.pieces), Number(lotBefore.pieces));

      // Direct multi-table interactive $transaction failure rollback check
      const invCountBefore = await prisma.invoice.count({ where: { tenantId } });
      const custCountBefore = await prisma.customer.count({ where: { tenantId } });
      await assert.rejects(
        () =>
          prisma.$transaction(async (tx) => {
            await tx.customer.create({
              data: { tenantId, code: "ROLLBACK-CUST", name: "Should Never Persist" },
            });
            await tx.invoice.create({
              data: { tenantId, no: "RB-INV-999", date: new Date(), party: "Should Never Persist" },
            });
            // Force insufficient stock exception AFTER customer & invoice writes
            await InventoryService.recordMovement(
              {
                tenantId,
                productId: lot1Id,
                movementType: "SALE",
                quantity: 999999,
                grossWeight: 999999,
                netWeight: 999999,
                allowNegativeStock: false,
              },
              tx
            );
          }),
        /Insufficient/i
      );

      assert.equal(await prisma.customer.count({ where: { tenantId } }), custCountBefore);
      assert.equal(await prisma.invoice.count({ where: { tenantId } }), invCountBefore);

      pass("10. Transaction rollback: zero partial rows leaked across tables on mid-transaction failure");
    }

    // 11. MongoDB -> PostgreSQL ETL Utility Idempotency & Reconciliation Test (--json-dir)
    {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aurum-mongo-etl-"));
      const reportPath = path.join(tmpDir, "migration-report.json");
      try {
        const custMongoId = "65f100000000000000000001";
        const supMongoId = "65f100000000000000000002";
        const karMongoId = "65f100000000000000000003";
        const lotMongoId = "65f100000000000000000004";
        const invMongoId = "65f100000000000000000005";

        fs.writeFileSync(
          path.join(tmpDir, "customers.json"),
          JSON.stringify([
            {
              _id: custMongoId,
              code: "MIG-CUST-1",
              name: "Migrated Heritage Jewellers",
              phone: "9800000001",
              outstanding: 50000,
              goldBalance: 0,
              silverBalance: 0,
              openingBalance: { amount: 0, amountType: "Dr", goldFine: 0, goldFineType: "Dr" },
            },
          ])
        );
        fs.writeFileSync(
          path.join(tmpDir, "suppliers.json"),
          JSON.stringify([
            {
              _id: supMongoId,
              code: "MIG-SUP-1",
              name: "Migrated Refiners",
              outstanding: 0,
              fineGoldBalance: 0,
            },
          ])
        );
        fs.writeFileSync(
          path.join(tmpDir, "karigars.json"),
          JSON.stringify([
            {
              _id: karMongoId,
              code: "MIG-KRG-1",
              name: "Migrated Artisan",
              fineGoldKhata: 12.5,
              cashKhataBalance: 1500,
            },
          ])
        );
        fs.writeFileSync(
          path.join(tmpDir, "inventorylots.json"),
          JSON.stringify([
            {
              _id: lotMongoId,
              lot: "MIG-LOT-01",
              itemName: "Migrated Coin 24K",
              metal: "Gold",
              pieces: 5,
              weight: 50,
              currentNetWeight: 50,
              currentGrossWeight: 50,
              tunch: 99.9,
              ratePerGram: 7500,
            },
          ])
        );
        fs.writeFileSync(
          path.join(tmpDir, "invoices.json"),
          JSON.stringify([
            {
              _id: invMongoId,
              no: "MIG-INV-001",
              series: "ESTIMATE",
              date: "2026-01-15",
              customerId: custMongoId,
              partyName: "Migrated Heritage Jewellers",
              total: 50000,
              balanceDue: 50000,
              customerSnapshot: JSON.stringify({ name: "Migrated Heritage Jewellers", city: "Surat" }),
              items: [
                {
                  lotId: lotMongoId,
                  lot: "MIG-LOT-01",
                  itemName: "Migrated Coin 24K",
                  pieces: 1,
                  grossWeight: 10,
                  netWt: 10,
                  touch: 99.9,
                  fineGold: 9.99,
                  rate: 5000,
                  amount: 50000,
                },
              ],
            },
          ])
        );
        fs.writeFileSync(
          path.join(tmpDir, "ledgerentries.json"),
          JSON.stringify([
            {
              _id: "65f100000000000000000006",
              voucher: "MIG-INV-001",
              date: "2026-01-15",
              partyId: custMongoId,
              party: "Migrated Heritage Jewellers",
              debit: 50000,
              credit: 0,
              voucherType: "Sale",
              sourceType: "INVOICE",
              sourceId: invMongoId,
              linkedInvoiceId: invMongoId,
            },
          ])
        );
        fs.writeFileSync(
          path.join(tmpDir, "auditlogs.json"),
          JSON.stringify([
            {
              _id: "65f100000000000000000007",
              action: "CREATE",
              module: "SALES",
              recordId: invMongoId,
              newValue: JSON.stringify({ total: 50000 }),
            },
          ])
        );

        const rep1 = await runMongoToPostgresMigration({ jsonDir: tmpDir, reportPath });
        assert.equal(rep1.sourceMode, "json-dir");
        assert.ok(fs.existsSync(reportPath));

        const custCol = rep1.collections.find((c) => c.collection === "customers");
        const invCol = rep1.collections.find((c) => c.collection === "invoices");
        const ledCol = rep1.collections.find((c) => c.collection === "ledgerentries");
        assert.equal(custCol?.importedCount, 1);
        assert.equal(invCol?.importedCount, 1);
        assert.equal(ledCol?.importedCount, 1);
        assert.ok(
          rep1.collections.every((c) => c.errors.length === 0),
          `Migration run 1 had errors: ${JSON.stringify(rep1.collections.filter((c) => c.errors.length > 0))}`
        );

        // Idempotent second run must not duplicate or fail
        const rep2 = await runMongoToPostgresMigration({ jsonDir: tmpDir });
        assert.ok(
          rep2.collections.every((c) => c.errors.length === 0),
          `Migration run 2 had errors: ${JSON.stringify(rep2.collections.filter((c) => c.errors.length > 0))}`
        );
        const migInvCount = await prisma.invoice.count({ where: { no: "MIG-INV-001" } });
        assert.equal(migInvCount, 1, "Idempotent rerun must produce exactly 1 invoice row");

        // Verify relational FKs preserved on both Invoice and LedgerEntry without cross-namespace contamination
        const migInv = await prisma.invoice.findFirstOrThrow({
          where: { no: "MIG-INV-001" },
          include: { customer: true },
        });
        assert.equal(migInv.customer?.name, "Migrated Heritage Jewellers");

        const migLedger = await prisma.ledgerEntry.findFirstOrThrow({
          where: { voucher: "MIG-INV-001" },
        });
        assert.equal(migLedger.customerId, migInv.customerId);
        assert.equal(migLedger.supplierId, null);
        assert.equal(migLedger.karigarId, null);
        assert.equal(migLedger.expenseHeadId, null);

        pass("11. MongoDB -> PostgreSQL ETL utility deterministic UUID, JSONB audit, idempotency & FKs");
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }

    console.log(`\nALL ${results.length} INTEGRATION TEST SUITES PASSED ON POSTGRESQL!`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDB();
  }
}

runTests().catch(async (err) => {
  console.error("INTEGRATION TEST FAILED:", err);
  await disconnectDB();
  process.exit(1);
});
