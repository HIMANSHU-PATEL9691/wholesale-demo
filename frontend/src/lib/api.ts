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

export async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T | null> {
  const method = (options?.method || "GET").toUpperCase();

  // On write operations, clear cache so data is fresh
  if (method !== "GET") {
    apiCache.clear();
  } else {
    // SWR Pattern: Return cached data instantly if available
    const cached = apiCache.get(endpoint);
    if (cached) {
      const isStale = Date.now() - cached.timestamp > CACHE_TTL_MS;
      if (!isStale) {
        return cached.data;
      }
      // If stale, return cached immediately and revalidate in background
      fetch(`${API_BASE_URL}${endpoint}`, {
        headers: { "Content-Type": "application/json" },
        ...options,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((freshData) => {
          if (freshData !== null) {
            apiCache.set(endpoint, { data: freshData, timestamp: Date.now() });
          }
        })
        .catch(() => {});

      return cached.data;
    }
  }

  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        "Content-Type": "application/json",
      },
      ...options,
    });
    if (!res.ok) {
      throw new Error(`API error ${res.status}: ${res.statusText}`);
    }
    const data = await res.json();
    if (method === "GET" && data !== null) {
      apiCache.set(endpoint, { data, timestamp: Date.now() });
    }
    return data;
  } catch (err) {
    console.warn(`[API Warning] ${endpoint} fetch failed:`, err);
    return null;
  }
}

export async function seedBackendDatabase() {
  return fetchApi<{ message: string }>("/seed", { method: "POST" });
}

export async function clearDatabaseApi() {
  return fetchApi<{ message: string }>("/seed", { method: "DELETE" });
}

// Customers API
export async function getCustomersApi() {
  return fetchApi<any[]>("/customers");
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
  return fetchApi<any>(`/orders/purchase/${id}`, { method: "DELETE" });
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

// Ledger Entries API
export async function getLedgerEntriesApi() {
  return fetchApi<any[]>("/ledger");
}
export async function createLedgerEntryApi(entry: any) {
  return fetchApi<any>("/ledger", {
    method: "POST",
    body: JSON.stringify(entry),
  });
}
export async function deleteLedgerEntryApi(id: string) {
  return fetchApi<any>(`/ledger/${id}`, { method: "DELETE" });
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

export async function getKarigarRegisterReportApi(params?: Record<string, string>) {
  const query = params ? "?" + new URLSearchParams(params).toString() : "";
  return fetchApi<any>(`/karigar-vouchers/register-report${query}`);
}


