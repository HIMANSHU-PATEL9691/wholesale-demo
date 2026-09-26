// Mock domain data for the Aurum Jewellery Wholesaler ERP (frontend-only phase).

export const inr = (n?: number | null) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

export const grams = (n?: number | null) => `${(Number(n) || 0).toLocaleString("en-IN")} g`;

export const company = {
  name: "ANKIT JEWELLERS",
  tagline: "MANUFACTURER & TRADER OF GOLD JEWELLERY",
  contactPerson: "SUBHANKAR JANA",
  phone: "95161 66101, 88718 80761",
  address: "301-E Block A, Panchratna, 30, Nagarchi Bakhal",
  city: "Indore",
  pan: "AABCA1234F",
  fy: "FY 2026-27",
};

export const branches = [
  { code: "BR-RJT", name: "Rajkot HQ", city: "Rajkot", warehouses: 3, users: 18, status: "Active" },
  { code: "BR-AHM", name: "Ahmedabad", city: "Ahmedabad", warehouses: 2, users: 11, status: "Active" },
  { code: "BR-MUM", name: "Mumbai Zaveri", city: "Mumbai", warehouses: 2, users: 14, status: "Active" },
  { code: "BR-CHN", name: "Chennai", city: "Chennai", warehouses: 1, users: 6, status: "Setup" },
];

export const warehouses = [
  { code: "WH-01", name: "Main Vault", branch: "Rajkot HQ", type: "Vault", items: 1284, value: 184500000 },
  { code: "WH-02", name: "Karigar Floor", branch: "Rajkot HQ", type: "Manufacturing", items: 312, value: 42300000 },
  { code: "WH-03", name: "Hallmark Hold", branch: "Rajkot HQ", type: "Transit", items: 96, value: 9800000 },
  { code: "WH-04", name: "Ahmedabad Vault", branch: "Ahmedabad", type: "Vault", items: 741, value: 96200000 },
  { code: "WH-05", name: "Mumbai Vault", branch: "Mumbai Zaveri", type: "Vault", items: 903, value: 121400000 },
];

export const users = [
  { name: "Rakesh Mehta", role: "Owner", branch: "Rajkot HQ", email: "rakesh@aurum.in", status: "Active" },
  { name: "Priya Shah", role: "Accountant", branch: "Rajkot HQ", email: "priya@aurum.in", status: "Active" },
  { name: "Imran Qureshi", role: "Purchase", branch: "Mumbai Zaveri", email: "imran@aurum.in", status: "Active" },
  { name: "Nisha Patel", role: "Sales", branch: "Ahmedabad", email: "nisha@aurum.in", status: "Active" },
  { name: "Dev Solanki", role: "Store / Inventory", branch: "Rajkot HQ", email: "dev@aurum.in", status: "Invited" },
  { name: "Kavita Rao", role: "Manager", branch: "Chennai", email: "kavita@aurum.in", status: "Suspended" },
];

export const metalRates = [
  { metal: "Gold 24K", rate: 9842, unit: "per g", change: 0.82, updated: "10:31 AM", locked: false },
  { metal: "Gold 22K", rate: 9021, unit: "per g", change: 0.79, updated: "10:31 AM", locked: true },
  { metal: "Gold 18K", rate: 7382, unit: "per g", change: 0.74, updated: "10:31 AM", locked: false },
  { metal: "Silver 999", rate: 121.4, unit: "per g", change: -0.41, updated: "10:31 AM", locked: false },
  { metal: "Silver 925", rate: 112.3, unit: "per g", change: -0.38, updated: "10:31 AM", locked: false },
  { metal: "Platinum 950", rate: 3410, unit: "per g", change: 0.12, updated: "10:29 AM", locked: false },
];

export const rateHistory = [
  { d: "Mon", g24: 9702, g22: 8894, ag: 119.2 },
  { d: "Tue", g24: 9748, g22: 8936, ag: 120.4 },
  { d: "Wed", g24: 9711, g22: 8902, ag: 118.9 },
  { d: "Thu", g24: 9790, g22: 8975, ag: 121.8 },
  { d: "Fri", g24: 9825, g22: 9007, ag: 122.6 },
  { d: "Sat", g24: 9842, g22: 9021, ag: 121.4 },
];

export const salesTrend = [
  { m: "Feb", sales: 42800000, purchase: 36100000, profit: 4120000 },
  { m: "Mar", sales: 51200000, purchase: 44300000, profit: 4980000 },
  { m: "Apr", sales: 38400000, purchase: 31900000, profit: 3410000 },
  { m: "May", sales: 46900000, purchase: 39800000, profit: 4630000 },
  { m: "Jun", sales: 55600000, purchase: 47100000, profit: 5720000 },
  { m: "Jul", sales: 61300000, purchase: 51400000, profit: 6410000 },
];

export const stockByMetal = [
  { metal: "Gold", weight: 48210, value: 421800000, tone: "gold" as const },
  { metal: "Silver", weight: 612400, value: 68900000, tone: "silver" as const },
  { metal: "Diamond", weight: 8412, value: 154300000, tone: "diamond" as const },
  { metal: "Platinum", weight: 3120, value: 10600000, tone: "platinum" as const },
];

export const purityStock = [
  { purity: "24K", metal: "Gold", gross: 12840, net: 12840, lots: 22, value: 126400000 },
  { purity: "22K", metal: "Gold", gross: 24310, net: 22980, lots: 61, value: 207300000 },
  { purity: "18K", metal: "Gold", gross: 11060, net: 9840, lots: 38, value: 88100000 },
  { purity: "925", metal: "Silver", gross: 421300, net: 418200, lots: 44, value: 47200000 },
  { purity: "999", metal: "Silver", gross: 191100, net: 191100, lots: 19, value: 21700000 },
  { purity: "PT950", metal: "Platinum", gross: 3120, net: 2980, lots: 7, value: 10600000 },
];

export const customers: any[] = [];

export function getNextCustomerCode(customerList: any[]): string {
  if (!customerList || customerList.length === 0) return "001";
  let maxNum = 0;
  for (const c of customerList) {
    if (c && c.code) {
      const match = String(c.code).match(/(\d+)/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num < 1000 && num > maxNum) maxNum = num;
      }
    }
  }
  const nextNum = maxNum + 1;
  return String(nextNum).padStart(3, "0");
}

export const items: any[] = [];
export const lots: any[] = [];
export const purchaseOrders: any[] = [];

export const purchaseStages = [
  "Purchase Order",
  "Approval",
  "Receive Goods",
  "Quality Check",
  "Hallmark",
  "Barcode",
  "Inventory",
  "Invoice",
  "Ledger",
  "Payment",
];

export const salesStages = [
  "Quotation",
  "Sales Order",
  "Approval",
  "Packing",
  "Dispatch",
  "Invoice",
  "GST",
  "Ledger",
  "Payment",
];

export const salesOrders: any[] = [];
export const invoices: any[] = [];
export const jobCards: any[] = [];

export const manufacturingStages = [
  "Issue Raw Metal",
  "Karigar",
  "Job Card",
  "Manufacturing",
  "Receive Goods",
  "QC",
  "Hallmark",
  "Barcode",
  "Costing",
  "Ready for Sale",
];

export const ledgerEntries: any[] = [];

export const accountBooks = [
  { book: "Cash Book", debit: 4820000, credit: 3910000, balance: 910000 },
  { book: "Bank Book — HDFC CA", debit: 128400000, credit: 121300000, balance: 7100000 },
  { book: "Bank Book — ICICI OD", debit: 42100000, credit: 46200000, balance: -4100000 },
  { book: "Sundry Debtors", debit: 96410000, credit: 87820000, balance: 8590000 },
  { book: "Sundry Creditors", debit: 62100000, credit: 80230000, balance: -18130000 },
  { book: "GST Payable", debit: 2140000, credit: 3410000, balance: -1270000 },
];

export const gstSummary = [
  { period: "Jul 2026", outward: 61300000, igst: 918000, cgst: 402000, sgst: 402000, itc: 1410000, payable: 312000 },
  { period: "Jun 2026", outward: 55600000, igst: 834000, cgst: 366000, sgst: 366000, itc: 1280000, payable: 286000 },
  { period: "May 2026", outward: 46900000, igst: 703000, cgst: 309000, sgst: 309000, itc: 1102000, payable: 219000 },
];

export const leads = [
  { name: "Bhagwati Jewellers", stage: "Inquiry", owner: "Nisha Patel", city: "Indore", value: 3200000, next: "Call 08 Aug" },
  { name: "Sri Devi Gold", stage: "Follow Up", owner: "Kavita Rao", city: "Madurai", value: 8400000, next: "Visit 11 Aug" },
  { name: "Rangoli Ornaments", stage: "Quotation", owner: "Nisha Patel", city: "Pune", value: 5100000, next: "Send catalogue" },
  { name: "Kohinoor Retail", stage: "Negotiation", owner: "Imran Qureshi", city: "Hyderabad", value: 14200000, next: "Rate lock" },
  { name: "Sona Chandi Mart", stage: "Won", owner: "Nisha Patel", city: "Lucknow", value: 2600000, next: "Onboard" },
];

export const crmActivity = [
  { type: "WhatsApp", who: "Shree Krishna Jewellers", note: "Invoice INV-26-2201 shared", when: "1h ago" },
  { type: "Call", who: "Kohinoor Retail", note: "Discussed 22K rate lock for 6 kg", when: "3h ago" },
  { type: "Birthday", who: "Mr. Anand Kulkarni", note: "Anniversary offer scheduled", when: "Today" },
  { type: "Complaint", who: "Lakshmi Gold House", note: "Hallmark mismatch on 4 pieces — ticket #221", when: "Yesterday" },
];

export const reportCatalog = [
  { group: "Sales", items: ["Sales Register", "Salesperson Performance", "Commission", "Sales Return"] },
  { group: "Purchase", items: ["Purchase Register", "Supplier Rate Compare", "Purchase Return", "Debit Notes"] },
  { group: "Inventory", items: ["Live Stock", "Stock Ageing", "Fast Moving", "Slow Moving", "Dead Stock", "Purity Report"] },
  { group: "Accounts", items: ["Trial Balance", "Profit & Loss", "Balance Sheet", "Day Book", "Outstanding Ageing"] },
  { group: "Statutory", items: ["GSTR-1", "GSTR-3B", "HSN Summary", "E-Way Bill Register", "TDS"] },
  { group: "Operations", items: ["Branch Report", "Warehouse Report", "Karigar Loss & Recovery", "Audit Trail"] },
];

export const stockAgeing = [
  { bucket: "0-30 days", pieces: 1840, value: 184200000 },
  { bucket: "31-60 days", pieces: 920, value: 96400000 },
  { bucket: "61-90 days", pieces: 410, value: 41800000 },
  { bucket: "91-180 days", pieces: 260, value: 24100000 },
  { bucket: "180+ days", pieces: 118, value: 9600000 },
];

export const notifications = [
  { title: "Gold 22K rate locked", body: "Rate lock applied for Zaveri Exports until 18:00", tone: "gold" },
  { title: "Low stock alert", body: "18K casting stock below reorder level in Main Vault", tone: "warning" },
  { title: "Payment overdue", body: "Lakshmi Gold House — 920,000 overdue by 12 days", tone: "destructive" },
  { title: "Hallmark returned", body: "22 pieces cleared BIS hallmarking, ready for barcode", tone: "success" },
];

// Authentic Wholesale Jewellery Accounting Summary (Matching User Excel Sheet 1 & 2)
export const wholesalePosition = {
  karigorFine: 327.201,
  bepariFine: 1022.469,
  lendarFine: 258.52,
  motKajFine: 59.8,
  minaFine: 4.541,
  totalFine: 1169.309, // Formula: karigor + bepari - lendar - motKaj - mina
  biyajFine: 539.82,
  profitFine: 629.489, // Formula: totalFine - biyajFine
  kajerProfit: 0,
};

// Bepari (Wholesale Party Receivables Ledger in Fine Gold)
export const bepariLedgers = [
  { party: "somi jewellers", fineGold: 397.5 },
  { party: "vijay jewellers", fineGold: 160.6 },
  { party: "ariyand jewellers", fineGold: 100.7 },
  { party: "mareba jewellers", fineGold: 70.23 },
  { party: "narayn jewellers", fineGold: 66.91 },
  { party: "pardip bhai", fineGold: 34.64 },
  { party: "papu bhai", fineGold: 17.85 },
  { party: "ma jewellers", fineGold: 12.27 },
  { party: "jani bhai", fineGold: 9.63 },
  { party: "rs jewellers", fineGold: 6.54 },
  { party: "mohonbhai", fineGold: 6.1 },
  { party: "nomami jewellers", fineGold: 3.833 },
  { party: "meco", fineGold: 1.12 },
];

// Lendar (Wholesale Supplier Payables Ledger in Fine Gold)
export const lendarLedgers = [
  { supplier: "SACHIN BHAI", fineGold: 96.38 },
  { supplier: "PRETAM BHAI", fineGold: 60.0 },
  { supplier: "SOMI (500000/141700)", fineGold: 35.28 },
  { supplier: "BASUDA", fineGold: 23.0 },
  { supplier: "MOHON 295000", fineGold: 20.77 },
  { supplier: "AVIJIT DA", fineGold: 8.32 },
  { supplier: "LAKSMINARAYN BHA", fineGold: 6.3 },
  { supplier: "GOPAL 35000/141700", fineGold: 2.47 },
  { supplier: "RAJIB JANA", fineGold: 0.0 },
];

// Karigor Ledger (Goldsmith Work Orders)
export const karigorLedgers = [
  { date: "01-08-2026", time: "14:39", name: "GORU DA", amount: 52000, rate: 14150, fineGold: 3.675 },
  { date: "01-08-2026", time: "14:45", name: "ASIK DA", weight: 4.41, tanch: 84, fineGold: 3.704 },
  { date: "03-08-2026", time: "18:16", name: "KARTI", weight: 6.15, tanch: 90, fineGold: 5.535 },
  { date: "03-08-2026", time: "18:19", name: "SANKOR", weight: 2.09, tanch: 90, fineGold: 1.881 },
  { date: "03-08-2026", time: "18:19", name: "MOLOY", weight: 3.96, tanch: 90, fineGold: 3.564 },
];

// Sales / Issue Register (Matching Excel Sheet 3 Left Table)
export const salesMetalRegister = [
  { date: "30-07-2026", time: "20:20", itemName: "eyarin moloi1 jor", bajon: 9.09, tanch: 92, fineGold: 8.363 },
  { date: "31-07-2026", time: "16:12", itemName: "sumon miniche", bajon: 16.79, tanch: 92, fineGold: 15.447 },
  { date: "31-07-2026", time: "16:13", itemName: "asik da tika", bajon: 4.43, tanch: 77, fineGold: 3.411 },
  { date: "01-08-2026", time: "12:58", itemName: "jhumki asik da", bajon: 69.29, tanch: 84, fineGold: 58.204 },
  { date: "01-08-2026", time: "12:59", itemName: "jhumki santonu", bajon: 10.45, tanch: 92, fineGold: 9.614 },
  { date: "03-08-2026", time: "17:23", itemName: "MOLOY TAPSH", bajon: 31.65, tanch: 92, fineGold: 29.118 },
  { date: "03-08-2026", time: "17:26", itemName: "KARTIK", bajon: 61.34, tanch: 92, fineGold: 56.433 },
  { date: "03-08-2026", time: "17:27", itemName: "sumon miniche", bajon: 25.44, tanch: 92, fineGold: 23.405 },
  { date: "03-08-2026", time: "18:14", itemName: "RANI HAR SANKOR", bajon: 46.73, tanch: 92, fineGold: 42.992 },
  { date: "04-08-2026", time: "14:28", itemName: "SONA SUVO PAN", bajon: 5.84, tanch: 100, fineGold: 5.84 },
  { date: "04-08-2026", time: "17:02", itemName: "SUMON NOT", bajon: 10.86, tanch: 92, fineGold: 9.991 },
  { date: "04-08-2026", time: "17:04", itemName: "SANTONU", bajon: 28.64, tanch: 77, fineGold: 22.053 },
  { date: "04-08-2026", time: "17:04", itemName: "ASIK DA EYARIN", bajon: 16.94, tanch: 84, fineGold: 14.23 },
  { date: "05-08-2026", time: "20:16", itemName: "MINI CHE", bajon: 16.58, tanch: 92, fineGold: 15.254 },
  { date: "05-08-2026", time: "20:16", itemName: "BAPON PENDEL", bajon: 4.26, tanch: 92, fineGold: 3.919 },
];

// Metal Inward / Receipt Register (Matching Excel Sheet 3 Right Table)
export const receiptMetalRegister = [
  { date: "30-07-2026", time: "15:48", itemName: "fine", bajon: 288.17, tanch: 100, fineGold: 288.17 },
  { date: "30-07-2026", time: "15:48", itemName: "pan", bajon: 22.83, tanch: 30, fineGold: 6.849 },
  { date: "30-07-2026", time: "15:49", itemName: "sona", bajon: 20.32, tanch: 92, fineGold: 18.694 },
  { date: "30-07-2026", time: "15:49", itemName: "chan", bajon: 26.2, tanch: 84, fineGold: 22.008 },
  { date: "30-07-2026", time: "16:12", itemName: "fine", bajon: 126.71, tanch: 100, fineGold: 126.71 },
  { date: "30-07-2026", time: "16:13", itemName: "chan", bajon: 8.85, tanch: 92, fineGold: 8.142 },
  { date: "31-07-2026", time: "16:10", itemName: "sona", bajon: 42.19, tanch: 92, fineGold: 38.815 },
  { date: "31-07-2026", time: "20:04", itemName: "FINE", bajon: 9.49, tanch: 100, fineGold: 9.49 },
  { date: "02-08-2026", time: "13:16", itemName: "fine", bajon: 19.11, tanch: 100, fineGold: 19.11 },
  { date: "03-08-2026", time: "03:49", itemName: "CHAN", bajon: 15.71, tanch: 92, fineGold: 14.453 },
  { date: "04-08-2026", time: "14:28", itemName: "PAN", bajon: 19.5, tanch: 30, fineGold: 5.85 },
  { date: "04-08-2026", time: "16:05", itemName: "FINE", bajon: 73.26, tanch: 100, fineGold: 73.26 },
  { date: "04-08-2026", time: "17:49", itemName: "chan", bajon: 13.79, tanch: 92, fineGold: 12.687 },
  { date: "04-08-2026", time: "17:49", itemName: "chan", bajon: 1.47, tanch: 84, fineGold: 1.235 },
];

