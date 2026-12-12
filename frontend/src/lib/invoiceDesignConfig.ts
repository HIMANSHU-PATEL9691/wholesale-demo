export interface InvoiceDesignConfig {
  pageSize: "half-a4" | "full-a4" | "compact";
  borderStyle: "solid" | "double" | "none";
  borderWidth: number;
  borderColor: string;
  companyName: string;
  companySubtitle: string;
  companyAddress: string;
  companyContact: string;
  invoiceTitle: string;
  showLogo: boolean;
  headerBgColor: string;
  accentColor: string;
  fontFamily: string;
  textFontSize: number;
  numberFontSize: number;
  showCustomerCode: boolean;
  showCustomerPhone: boolean;
  showCustomerAddress: boolean;
  showSummaryCards: boolean;
  showTerms: boolean;
  termsText: string;
  showSignature: boolean;
  signatureLabel: string;
  showFooterNote: boolean;
  footerNoteText: string;
  columns: {
    stamp: boolean;
    grossWt: boolean;
    lessWt: boolean;
    netWt: boolean;
    tunch: boolean;
    wastage: boolean;
    pcs: boolean;
    labour: boolean;
    gold: boolean;
    amount: boolean;
  };
}

const STORAGE_KEY = "aurum_invoice_design_v1";

export const DEFAULT_INVOICE_DESIGN: InvoiceDesignConfig = {
  pageSize: "half-a4",
  borderStyle: "solid",
  borderWidth: 2,
  borderColor: "#000000",
  companyName: "ANKIT JEWELLERS",
  companySubtitle: "Govt. Approved BIS Hallmarked Jewellery Wholesaler",
  companyAddress: "301-E Block A, Panchratna 30, Nagarchi Bakhal, Indore",
  companyContact: "Prop: Ankit & Co. · Ph: +91 95161 66101",
  invoiceTitle: "WHOLESALE INVOICE",
  showLogo: true,
  headerBgColor: "#000000",
  accentColor: "#b45309",
  fontFamily: "'Segoe UI', Arial, sans-serif",
  textFontSize: 10.5,
  numberFontSize: 10.5,
  showCustomerCode: true,
  showCustomerPhone: true,
  showCustomerAddress: true,
  showSummaryCards: true,
  showTerms: false,
  termsText:
    "1. Goods once sold will not be taken back without original invoice. 2. 100% BIS 916 Hallmarked Gold Guarantee. 3. Subject to Rajkot (Gujarat) jurisdiction only.",
  showSignature: false,
  signatureLabel: "Authorized Signatory",
  showFooterNote: false,
  footerNoteText: "Thank you for your business! Ankit Jewellers — B2B Jewellery Manufacturers.",
  columns: {
    stamp: true,
    grossWt: true,
    lessWt: true,
    netWt: true,
    tunch: true,
    wastage: true,
    pcs: true,
    labour: true,
    gold: true,
    amount: true,
  },
};

export function getInvoiceDesignConfig(): InvoiceDesignConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_INVOICE_DESIGN;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_INVOICE_DESIGN,
      ...parsed,
      columns: {
        ...DEFAULT_INVOICE_DESIGN.columns,
        ...(parsed.columns || {}),
      },
    };
  } catch {
    return DEFAULT_INVOICE_DESIGN;
  }
}

export function saveInvoiceDesignConfig(config: InvoiceDesignConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function resetInvoiceDesignConfig(): InvoiceDesignConfig {
  localStorage.removeItem(STORAGE_KEY);
  return DEFAULT_INVOICE_DESIGN;
}
