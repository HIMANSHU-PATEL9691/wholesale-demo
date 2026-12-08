const API_BASE_URL = import.meta.env["VITE_API_URL"] || "http://localhost:5000/api";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const apiCache = new Map<string, CacheEntry<any>>();
const CACHE_TTL_MS = 30000; // 30 seconds fresh TTL

export function clearApiCache() {
  apiCache.clear();
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("aurum_token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return headers;
}

function handleUnauthorizedResponse(endpoint: string) {
  if (typeof window !== "undefined" && !endpoint.startsWith("/auth/login")) {
    localStorage.removeItem("aurum_token");
    localStorage.removeItem("aurum_user");
    if (!window.location.pathname.includes("/login")) {
      window.location.href = "/login";
    }
  }
}

/** DELETE wrapper that THROWS on non-OK responses so callers can catch real errors */
export async function deleteApi(endpoint: string): Promise<any> {
  apiCache.clear(); // invalidate cache on writes
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  let body: any = null;
  try { body = await res.json(); } catch { /* ignore non-json body */ }
  if (!res.ok) {
    if (res.status === 401) handleUnauthorizedResponse(endpoint);
    const msg = body?.error || body?.message || `Server error ${res.status}: ${res.statusText}`;
    throw new Error(msg);
  }
  return body;
}

export async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T | null> {
  const method = (options?.method || "GET").toUpperCase();

  // On write operations, clear cache so data is fresh
  if (method !== "GET") {
    apiCache.clear();
  } else {
    const cached = apiCache.get(endpoint);
    if (cached && options?.cache !== "no-store" && options?.cache !== "no-cache") {
      const isStale = Date.now() - cached.timestamp > CACHE_TTL_MS;
      if (!isStale) {
        return cached.data;
      }
      apiCache.delete(endpoint);
    }
  }

  const mergedHeaders = {
    ...getAuthHeaders(),
    ...(options?.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: mergedHeaders,
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401) handleUnauthorizedResponse(endpoint);
    const msg = data?.error || data?.message || `API error ${res.status}: ${res.statusText}`;
    throw new Error(msg);
  }

  if (method === "GET" && data !== null) {
    apiCache.set(endpoint, { data, timestamp: Date.now() });
  }
  return data;
}

export async function loginApi(payload: { username: string; password: string; mode?: "admin" | "karigar"; tenantCode?: string }) {
  return fetchApi<{ token: string; user: any }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getMeApi() {
  return fetchApi<any>("/auth/me");
}

export async function seedBackendDatabase() {
  return fetchApi<{ message: string }>("/seed", { method: "POST" });
}

export async function clearDatabaseApi() {
  return fetchApi<{ message: string }>("/seed", { method: "DELETE" });
}

// Customers API
export async function getCustomersApi(options?: { includeExpenses?: boolean }) {
  const qs = options?.includeExpenses ? "?includeExpenses=true" : "";
  return fetchApi<any[]>(`/customers${qs}`);
}
export async function createCustomerApi(customer: any) {
  return fetchApi<any>("/customers", {
    method: "POST",
    body: JSON.stringify(customer),
  });
}
export async function updateCustomerApi(id: string, customer: any) {
  return fetchApi<any>(`/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify(customer),
  });
}
export async function deleteCustomerApi(id: string) {
  return fetchApi<any>(`/customers/${id}`, { method: "DELETE" });
}

// Suppliers API
export async function getSuppliersApi() {
  return fetchApi<any[]>("/suppliers");
}
export async function createSupplierApi(supplier: any) {
  return fetchApi<any>("/suppliers", {
    method: "POST",
    body: JSON.stringify(supplier),
  });
}
export async function updateSupplierApi(id: string, supplier: any) {
  return fetchApi<any>(`/suppliers/${id}`, {
    method: "PUT",
    body: JSON.stringify(supplier),
  });
}
export async function deleteSupplierApi(id: string) {
  return fetchApi<any>(`/suppliers/${id}`, { method: "DELETE" });
}
export async function recordSupplierSettlementApi(payload: any) {
  return fetchApi<any>("/suppliers/settlement", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Metal Rates API
export async function getMetalRatesApi() {
  return fetchApi<any[]>("/metal-rates");
}
export async function updateMetalRateApi(rate: any) {
  return fetchApi<any>("/metal-rates", {
    method: "PUT",
    body: JSON.stringify(rate),
  });
}

// Orders API
export async function getPurchaseOrdersApi() {
  return fetchApi<any[]>("/orders/purchase");
}
export async function createPurchaseOrderApi(order: any) {
  return fetchApi<any>("/orders/purchase", {
    method: "POST",
    body: JSON.stringify(order),
  });
}
export async function updatePurchaseOrderApi(id: string, order: any) {
  return fetchApi<any>(`/orders/purchase/${id}`, {
    method: "PUT",
    body: JSON.stringify(order),
  });
}
export async function deletePurchaseOrderApi(id: string) {
  return deleteApi(`/orders/purchase/${id}`);
}

// Invoices API
export async function getInvoicesApi() {
  return fetchApi<any[]>("/invoices");
}
export async function createInvoiceApi(invoice: any) {
  return fetchApi<any>("/invoices", {
    method: "POST",
    body: JSON.stringify(invoice),
  });
}
export async function updateInvoiceApi(id: string, invoice: any) {
  return fetchApi<any>(`/invoices/${id}`, {
    method: "PUT",
    body: JSON.stringify(invoice),
  });
}
export async function deleteInvoiceApi(id: string) {
  return fetchApi<any>(`/invoices/${id}`, { method: "DELETE" });
}

// Notifications API
export async function getNotificationsApi() {
  return fetchApi<any[]>("/notifications");
}
export async function createNotificationApi(notification: any) {
  return fetchApi<any>("/notifications", {
    method: "POST",
    body: JSON.stringify(notification),
  });
}
export async function deleteNotificationApi(id: string) {
  return fetchApi<any>(`/notifications/${id}`, { method: "DELETE" });
}

// Inventory Lots & Accounting Ledger API
export async function getLotsApi(params?: Record<string, string>) {
  const query = params ? "?" + new URLSearchParams(params).toString() : "";
  return fetchApi<any[]>(`/inventory${query}`);
}
export async function getLotByIdApi(id: string) {
  return fetchApi<any>(`/inventory/${id}`);
}
export async function createLotApi(lot: any) {
  return fetchApi<any>("/inventory", {
    method: "POST",
    body: JSON.stringify(lot),
  });
}
export async function updateLotApi(id: string, lot: any) {
  return fetchApi<any>(`/inventory/${id}`, {
    method: "PUT",
    body: JSON.stringify(lot),
  });
}
export async function deleteLotApi(id: string) {
  return fetchApi<any>(`/inventory/${id}`, { method: "DELETE" });
}

export async function getInventoryLedgerApi(params?: Record<string, string>) {
  const query = params ? "?" + new URLSearchParams(params).toString() : "";
  return fetchApi<any[]>(`/inventory/ledger${query}`);
}
export async function deleteStockMovementApi(id: string) {
  return fetchApi<any>(`/inventory/movements/${id}`, { method: "DELETE" });
}
export async function getProductStockLedgerApi(id: string) {
  return fetchApi<any>(`/inventory/${id}/ledger`);
}
export async function createStockAdjustmentApi(adjustment: any) {
  return fetchApi<any>("/inventory/adjustment", {
    method: "POST",
    body: JSON.stringify(adjustment),
  });
}
export async function createStockTransferApi(transfer: any) {
  return fetchApi<any>("/inventory/transfer", {
    method: "POST",
    body: JSON.stringify(transfer),
  });
}
export async function getStockTransfersApi() {
  return fetchApi<any[]>("/inventory/transfers");
}
export async function receiveStockTransferApi(transferId: string) {
  return fetchApi<any>(`/inventory/transfers/${transferId}/receive`, {
    method: "POST",
  });
}
export async function getStockValuationApi() {
  return fetchApi<any>("/inventory/valuation");
}
export async function getLowStockItemsApi() {
  return fetchApi<any[]>("/inventory/low-stock");
}
export async function getDeadStockItemsApi(days = 90) {
  return fetchApi<any[]>(`/inventory/dead-stock?days=${days}`);
}
export async function getLocationsApi() {
  return fetchApi<any[]>("/inventory/locations");
}
export async function createLocationApi(location: any) {
  return fetchApi<any>("/inventory/locations", {
    method: "POST",
    body: JSON.stringify(location),
  });
}
export async function recalculateInventoryApi(productId?: string) {
  return fetchApi<any>("/inventory/recalculate", {
    method: "POST",
    body: JSON.stringify({ productId }),
  });
}
export async function importOpeningStockApi(items: any[]) {
  return fetchApi<any>("/inventory/import", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}
export async function getAuditLogApi() {
  return fetchApi<any[]>("/inventory/audit-log");
}

// Ledger Entries & Khata API
export async function getLedgerEntriesApi(params?: { party?: string; partyId?: string; voucherType?: string }) {
  const query = new URLSearchParams(params as any).toString();
  return fetchApi<any[]>(`/ledger${query ? `?${query}` : ""}`);
}
export async function getCustomerKhataApi(partyName: string, partyId?: string) {
  const query = partyId ? `?partyId=${partyId}` : "";
  return fetchApi<any>(`/ledger/khata/${encodeURIComponent(partyName)}${query}`);
}
export async function createJamaVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/jama", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createDiyaVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/diya", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createGoldJamaVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/gold-jama", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createGoldDiyaVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/gold-diya", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createSilverJamaVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/silver-jama", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createSilverDiyaVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/silver-diya", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createMixedSettlementVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/mixed-settlement", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function reverseLedgerEntryApi(id: string, reason: string, reversedBy = "System Admin") {
  return fetchApi<any>(`/ledger/${id}/reverse`, {
    method: "POST",
    body: JSON.stringify({ reason, reversedBy }),
  });
}
export async function reconcileCustomerApi(customerId: string) {
  return fetchApi<any>(`/ledger/reconcile-customer/${customerId}`);
}
export async function createBhaavKaatVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/bhaav-kaat", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createPaymentSettlementApi(payload: any) {
  return fetchApi<any>("/ledger/payment-settlement", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createGiveGoldItemVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/give-gold-item", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function createTransactionVoucherApi(payload: any) {
  return fetchApi<any>("/ledger/transaction", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function cancelLedgerEntryApi(id: string, reason: string, cancelledBy = "System Admin") {
  return fetchApi<any>(`/ledger/${id}/cancel`, {
    method: "PUT",
    body: JSON.stringify({ cancelledReason: reason, cancelledBy }),
  });
}
export async function deleteLedgerEntryApi(id: string) {
  return deleteApi(`/ledger/${id}`);
}
export async function getCustomerStatementApi(partyName: string, partyId?: string, startDate?: string, endDate?: string) {
  const params = new URLSearchParams({ partyName });
  if (partyId) params.append("partyId", partyId);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  return fetchApi<any>(`/ledger/statement?${params.toString()}`);
}
export async function getCustomerReportsApi() {
  return fetchApi<any>("/ledger/reports");
}
export async function createLedgerEntryApi(entry: any) {
  return fetchApi<any>("/ledger", {
    method: "POST",
    body: JSON.stringify(entry),
  });
}

// Karigars API
export async function getKarigarsApi() {
  return fetchApi<any[]>("/karigars");
}
export async function createKarigarApi(karigar: any) {
  return fetchApi<any>("/karigars", {
    method: "POST",
    body: JSON.stringify(karigar),
  });
}
export async function updateKarigarApi(id: string, karigar: any) {
  return fetchApi<any>(`/karigars/${id}`, {
    method: "PUT",
    body: JSON.stringify(karigar),
  });
}
export async function deleteKarigarApi(id: string) {
  return fetchApi<any>(`/karigars/${id}`, { method: "DELETE" });
}
export async function clearKarigarProfileApi(id: string) {
  return fetchApi<any>(`/karigars/${id}/clear-profile`, { method: "POST" });
}
export async function getKarigarLedgerApi(id: string) {
  return fetchApi<any>(`/karigars/${id}/ledger`);
}
export async function getKarigarProfileApi(id: string) {
  return fetchApi<any>(`/karigars/${id}/profile`);
}
export async function getKarigarWipSummaryApi() {
  return fetchApi<any[]>("/karigars/wip-summary");
}

// Jobwork Orders API
export async function getJobworksApi() {
  return fetchApi<any[]>("/jobworks");
}
export async function createJobworkApi(jobwork: any) {
  return fetchApi<any>("/jobworks", {
    method: "POST",
    body: JSON.stringify(jobwork),
  });
}
export async function updateJobworkApi(id: string, jobwork: any) {
  return fetchApi<any>(`/jobworks/${id}`, {
    method: "PUT",
    body: JSON.stringify(jobwork),
  });
}
export async function deleteJobworkApi(id: string) {
  return fetchApi<any>(`/jobworks/${id}`, { method: "DELETE" });
}
export async function addStageChallanApi(jobworkId: string, challanData: any) {
  return fetchApi<any>(`/jobworks/${jobworkId}/stage-challan`, {
    method: "POST",
    body: JSON.stringify(challanData),
  });
}
export async function settleKarigarLabourApi(settlementData: any) {
  return fetchApi<any>("/jobworks/settle-labour", {
    method: "POST",
    body: JSON.stringify(settlementData),
  });
}
export async function issueMetalFromInventoryApi(payload: any) {
  return fetchApi<any>("/jobworks/issue-from-inventory", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function advanceJobworkStageApi(jobId: string, payload: any) {
  return fetchApi<any>(`/jobworks/${jobId}/advance-stage`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
export async function completeAndRestockJobworkApi(jobId: string, payload: any) {
  return fetchApi<any>(`/jobworks/${jobId}/complete-and-restock`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// REAL-TIME JEWELLERY-KARIGAR MATERIAL ACCOUNTING WORKFLOW APIs
export async function issueJobworkApi(payload: any) {
  return fetchApi<any>("/jobworks/issue", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function addJobworkMetalApi(jobId: string, payload: any) {
  return fetchApi<any>(`/jobworks/${jobId}/add-metal`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function subtractJobworkMetalApi(jobId: string, payload: any) {
  return fetchApi<any>(`/jobworks/${jobId}/subtract-metal`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function handoverJobworkApi(jobId: string, payload: any) {
  return fetchApi<any>(`/jobworks/${jobId}/handover`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function receiveJobworkToVaultApi(jobId: string, payload: any) {
  return fetchApi<any>(`/jobworks/${jobId}/receive-vault`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getJobworkReconciliationApi(jobId: string) {
  return fetchApi<any>(`/jobworks/reconciliation/${jobId}`);
}

export async function getKarigarKhataStatementApi(karigarId: string) {
  return fetchApi<any>(`/karigars/${karigarId}/statement`);
}

export async function settleKarigarKhataApi(karigarId: string, payload: any) {
  return fetchApi<any>(`/karigars/${karigarId}/settle-khata`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Karigar Vouchers & Register Report API
export async function getKarigarVouchersApi(params?: Record<string, string>) {
  const query = params ? "?" + new URLSearchParams(params).toString() : "";
  return fetchApi<any[]>(`/karigar-vouchers${query}`);
}

export async function createKarigarIssueVoucherApi(voucher: any) {
  return fetchApi<any>("/karigar-vouchers/issue", {
    method: "POST",
    body: JSON.stringify(voucher),
  });
}

export async function createKarigarReceiveVoucherApi(voucher: any) {
  return fetchApi<any>("/karigar-vouchers/receive", {
    method: "POST",
    body: JSON.stringify(voucher),
  });
}

export async function deleteKarigarVoucherApi(id: string) {
  return fetchApi<any>(`/karigar-vouchers/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function createMultiKarigarProductionSettleApi(payload: any) {
  return fetchApi<any>("/karigar-vouchers/multi-karigar-settle", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getKarigarRegisterReportApi(params?: Record<string, string>) {
  const query = params ? "?" + new URLSearchParams(params).toString() : "";
  return fetchApi<any>(`/karigar-vouchers/register-report${query}`);
}

// Universal Live Ledger & Reconciliation API
export async function getUniversalLedgerApi(params?: Record<string, string>) {
  const query = params ? "?" + new URLSearchParams(params).toString() : "";
  return fetchApi<{ entries: any[]; total: number; page: number; totalPages: number }>(`/ledger/universal${query}`);
}

export async function reconcileUniversalLedgerApi(module: string, targetId?: string) {
  const params = new URLSearchParams({ module });
  if (targetId) params.append("targetId", targetId);
  return fetchApi<any>(`/ledger/reconcile?${params.toString()}`);
}

export async function getAuditTrailApi() {
  return fetchApi<any[]>("/ledger/audit-trail");
}



