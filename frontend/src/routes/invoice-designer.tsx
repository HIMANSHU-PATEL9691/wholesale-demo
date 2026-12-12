import { useState } from "react";
import {
  DEFAULT_INVOICE_DESIGN,
  getInvoiceDesignConfig,
  saveInvoiceDesignConfig,
  resetInvoiceDesignConfig,
  type InvoiceDesignConfig,
} from "@/lib/invoiceDesignConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Palette,
  Printer,
  RotateCcw,
  Save,
  Layout,
  Type,
  Columns3,
  FileText,
} from "lucide-react";

export function InvoiceDesignerPage() {
  const [config, setConfig] = useState<InvoiceDesignConfig>(() => getInvoiceDesignConfig());
  const [previewType, setPreviewType] = useState<"wholesale" | "purchase">("wholesale");

  const update = <K extends keyof InvoiceDesignConfig>(key: K, value: InvoiceDesignConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const updateColumn = (col: keyof InvoiceDesignConfig["columns"], value: boolean) => {
    setConfig((prev) => ({
      ...prev,
      columns: { ...prev.columns, [col]: value },
    }));
  };

  const handleSave = () => {
    saveInvoiceDesignConfig(config);
    toast.success("Invoice design saved! All printed invoices will use this layout.");
  };

  const handleReset = () => {
    const def = resetInvoiceDesignConfig();
    setConfig(def);
    toast.info("Invoice design reset to default.");
  };

  const applyPreset = (preset: InvoiceDesignConfig["pageSize"]) => {
    if (preset === "half-a4") {
      setConfig((prev) => ({ ...prev, pageSize: "half-a4", borderWidth: 2 }));
    } else if (preset === "full-a4") {
      setConfig((prev) => ({ ...prev, pageSize: "full-a4", borderWidth: 2 }));
    } else {
      setConfig((prev) => ({ ...prev, pageSize: "compact", borderWidth: 1.5 }));
    }
  };

  const handleTestPrint = () => {
    const minHeight =
      config.pageSize === "full-a4" ? "275mm" : config.pageSize === "half-a4" ? "138mm" : "auto";
    const fontSize = config.pageSize === "compact" ? "8px" : "10.5px";
    const borderCss =
      config.borderStyle === "none"
        ? "none"
        : `${config.borderWidth}px ${config.borderStyle} ${config.borderColor}`;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Test Print - ${config.invoiceTitle}</title>
          <style>
            @page { size: A4 portrait; margin: 6mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: ${config.fontFamily}; font-size: ${fontSize}; color: #000; margin: 0; padding: 0; background: #fff; }
            .bill-box { width: 100%; min-height: ${minHeight}; border: ${borderCss}; border-radius: 4px; padding: 10px 12px; display: flex; flex-direction: column; justify-content: space-between; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #000; padding: 4px 5px; }
            th { background: #e2e8f0; font-weight: 900; text-transform: uppercase; font-size: 9px; }
          </style>
        </head>
        <body>
          <div class="bill-box">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid ${config.borderColor}; padding-bottom:6px; margin-bottom:6px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  ${config.showLogo ? `<img src="${window.location.origin}/logo.png" alt="JEWELLARIEFY ERP Logo" style="height:40px; width:40px; object-fit:contain; background:#000000; border-radius:6px; padding:2px;" onerror="this.style.display='none'" />` : ""}
                  <div>
                    <div style="font-size:16px; font-weight:900;">${config.companyName}</div>
                    <div style="font-size:9px; font-weight:700; color:${config.accentColor};">${config.companySubtitle}</div>
                    <div style="font-size:9px;">${config.companyAddress}</div>
                    <div style="font-size:9px; font-weight:700;">${config.companyContact}</div>
                  </div>
                </div>
                <div style="border: 1.5px solid ${config.borderColor}; border-radius:4px; overflow:hidden; min-width:140px;">
                  <div style="background:${config.headerBgColor}; color:#fff; font-weight:900; font-size:9.5px; padding:3px 6px; text-align:center;">${config.invoiceTitle}</div>
                  <div style="padding:4px 6px; font-size:10px; font-weight:800;">
                    <div style="display:flex; justify-content:space-between;"><span>Bill No:</span><span>INV-0001</span></div>
                    <div style="display:flex; justify-content:space-between;"><span>Date:</span><span>12/12/2026</span></div>
                  </div>
                </div>
              </div>
              <div style="border:1.5px solid ${config.borderColor}; border-radius:4px; padding:5px 8px; margin-bottom:6px; background:#f8fafc; font-size:10.5px; font-weight:700;">
                Billed To: <b>ASOK BHAI</b> ${config.showCustomerCode ? "[AC-1012]" : ""} ${config.showCustomerPhone ? "· Mob: +91 98765 43210" : ""}
                ${config.showCustomerAddress ? `<div style="font-size:9px; font-weight:500; margin-top:2px;">Address: Sarafa Bazaar, Indore</div>` : ""}
              </div>
              <table>
                <thead>
                  <tr style="font-size: ${config.numberFontSize}px;">
                    <th style="text-align:left;">Description</th>
                    ${config.columns.stamp ? "<th>Stamp</th>" : ""}
                    ${config.columns.grossWt ? "<th style='text-align:right;'>G.Wt</th>" : ""}
                    ${config.columns.lessWt ? "<th style='text-align:right;'>Less</th>" : ""}
                    ${config.columns.netWt ? "<th style='text-align:right;'>Net Wt</th>" : ""}
                    ${config.columns.tunch ? "<th style='text-align:right;'>Tunch</th>" : ""}
                    ${config.columns.wastage ? "<th style='text-align:right;'>Wstg</th>" : ""}
                    ${config.columns.pcs ? "<th>Pcs</th>" : ""}
                    ${config.columns.labour ? "<th style='text-align:right;'>Labour</th>" : ""}
                    ${config.columns.gold ? "<th style='text-align:right;'>Gold</th>" : ""}
                    ${config.columns.amount ? "<th style='text-align:right;'>Amount</th>" : ""}
                  </tr>
                </thead>
                <tbody>
                  <tr style="font-size: ${config.numberFontSize}px;">
                    <td><b>S</b> Chain Gold</td>
                    ${config.columns.stamp ? "<td style='text-align:center;'>24K</td>" : ""}
                    ${config.columns.grossWt ? "<td style='text-align:right;'>13.999</td>" : ""}
                    ${config.columns.lessWt ? "<td style='text-align:right;'>—</td>" : ""}
                    ${config.columns.netWt ? "<td style='text-align:right;'>13.999</td>" : ""}
                    ${config.columns.tunch ? "<td style='text-align:right;'>92.00</td>" : ""}
                    ${config.columns.wastage ? "<td style='text-align:right;'>1.30</td>" : ""}
                    ${config.columns.pcs ? "<td style='text-align:center;'>1</td>" : ""}
                    ${config.columns.labour ? "<td style='text-align:right;'>—</td>" : ""}
                    ${config.columns.gold ? "<td style='text-align:right; font-weight:900;'>13.061</td>" : ""}
                    ${config.columns.amount ? "<td style='text-align:right; font-weight:900;'>0.00</td>" : ""}
                  </tr>
                </tbody>
              </table>
            </div>
            <div>
              ${
                config.showSummaryCards
                  ? `<table style="margin-top:6px; text-align:center;">
                      <thead><tr><th>Invoice Pure Fine</th><th>Amount / Metal Paid</th><th>Invoice Fine Due</th></tr></thead>
                      <tbody><tr>
                        <td style="font-weight:900;">13.061 g</td>
                        <td style="font-weight:900; color:#047857;">₹0.00</td>
                        <td style="font-weight:900; color:${config.accentColor};">13.061 g Fine</td>
                      </tr></tbody>
                    </table>`
                  : ""
              }
              ${
                config.showTerms || config.showSignature
                  ? `<div style="display:flex; justify-content:space-between; align-items:flex-end; border-top:1px solid #000; padding-top:5px; margin-top:6px;">
                      ${config.showTerms ? `<div style="font-size:8.5px; max-width:70%;">${config.termsText}</div>` : "<div></div>"}
                      ${config.showSignature ? `<div style="text-align:center; min-width:120px; border-top:1px solid #000; padding-top:2px; font-size:9px; font-weight:700;">${config.signatureLabel}</div>` : ""}
                    </div>`
                  : ""
              }
              ${config.showFooterNote ? `<div style="text-align:center; font-size:8.5px; font-style:italic; margin-top:4px; color:#475569;">${config.footerNoteText}</div>` : ""}
            </div>
          </div>
        </body>
      </html>
    `;

    let iframe = document.getElementById("print-designer-frame") as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "print-designer-frame";
      iframe.style.position = "fixed";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "none";
      document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow?.document;
    if (doc && iframe.contentWindow) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe?.contentWindow?.focus();
        iframe?.contentWindow?.print();
      }, 250);
    }
  };

  const columnLabels: { key: keyof InvoiceDesignConfig["columns"]; label: string }[] = [
    { key: "stamp", label: "Stamp (22K/24K)" },
    { key: "grossWt", label: "Gross Weight (G. Wt.)" },
    { key: "lessWt", label: "Less Weight" },
    { key: "netWt", label: "Net Weight (Net Wt.)" },
    { key: "tunch", label: "Tunch (%)" },
    { key: "wastage", label: "Wastage (Wstg)" },
    { key: "pcs", label: "Pieces (Pcs)" },
    { key: "labour", label: "Labour" },
    { key: "gold", label: "Fine Gold" },
    { key: "amount", label: "Amount (₹)" },
  ];

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1440px] mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border rounded-xl p-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600">
            <Palette className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">Invoice Designer</h1>
            <p className="text-xs text-muted-foreground">
              Customize your invoice layout, branding, colors, and visible columns manually.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 mr-1">
            <Button
              type="button"
              size="sm"
              variant={previewType === "wholesale" ? "default" : "ghost"}
              className="h-7 text-xs font-bold px-2.5"
              onClick={() => setPreviewType("wholesale")}
            >
              Wholesale Invoice
            </Button>
            <Button
              type="button"
              size="sm"
              variant={previewType === "purchase" ? "default" : "ghost"}
              className="h-7 text-xs font-bold px-2.5"
              onClick={() => setPreviewType("purchase")}
            >
              Purchase Bill
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={handleReset} className="gap-1.5 text-xs font-bold">
            <RotateCcw className="size-3.5" /> Reset Default
          </Button>
          <Button variant="outline" size="sm" onClick={handleTestPrint} className="gap-1.5 text-xs font-bold">
            <Printer className="size-3.5" /> Test Print
          </Button>
          <Button size="sm" onClick={handleSave} className="gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white">
            <Save className="size-3.5" /> Save Design
          </Button>
        </div>
      </div>

      {/* Main Split: Controls + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Controls */}
        <div className="lg:col-span-5 bg-card border rounded-xl p-4 shadow-2xs space-y-4">
          <Tabs defaultValue="layout" className="w-full">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="layout" className="text-xs gap-1">
                <Layout className="size-3.5" /> Layout
              </TabsTrigger>
              <TabsTrigger value="branding" className="text-xs gap-1">
                <Type className="size-3.5" /> Branding
              </TabsTrigger>
              <TabsTrigger value="columns" className="text-xs gap-1">
                <Columns3 className="size-3.5" /> Columns
              </TabsTrigger>
              <TabsTrigger value="footer" className="text-xs gap-1">
                <FileText className="size-3.5" /> Footer
              </TabsTrigger>
            </TabsList>

            {/* Layout Tab */}
            <TabsContent value="layout" className="space-y-4 pt-3">
              <div className="space-y-2">
                <Label className="text-xs font-bold">Page Size Preset</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "half-a4", label: "Half A4 (1/2)" },
                      { id: "full-a4", label: "Full A4" },
                      { id: "compact", label: "Compact (1/3)" },
                    ] as const
                  ).map((p) => (
                    <Button
                      key={p.id}
                      type="button"
                      size="sm"
                      variant={config.pageSize === p.id ? "default" : "outline"}
                      className="text-xs font-bold"
                      onClick={() => applyPreset(p.id)}
                    >
                      {p.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Border Style</Label>
                  <select
                    value={config.borderStyle}
                    onChange={(e) => update("borderStyle", e.target.value as any)}
                    className="w-full h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
                  >
                    <option value="solid">Solid</option>
                    <option value="double">Double</option>
                    <option value="none">None</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Border Width (px)</Label>
                  <select
                    value={config.borderWidth}
                    onChange={(e) => update("borderWidth", Number(e.target.value))}
                    className="w-full h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
                  >
                    <option value={1}>1 px (Thin)</option>
                    <option value={1.5}>1.5 px (Medium)</option>
                    <option value={2}>2 px (Bold)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Font Family</Label>
                <select
                  value={config.fontFamily}
                  onChange={(e) => update("fontFamily", e.target.value)}
                  className="w-full h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
                >
                  <option value="'Segoe UI', Arial, sans-serif">Modern Sans (Segoe UI / Arial)</option>
                  <option value="Georgia, 'Times New Roman', serif">Classic Serif (Georgia)</option>
                  <option value="monospace">Monospace (Receipt Style)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Bill Text Size ({config.textFontSize}px)</Label>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 w-8 p-0 font-bold"
                      onClick={() => update("textFontSize", Math.max(7, Number((config.textFontSize - 0.5).toFixed(1))))}
                    >
                      -
                    </Button>
                    <input
                      type="range"
                      min={7}
                      max={16}
                      step={0.5}
                      value={config.textFontSize}
                      onChange={(e) => update("textFontSize", Number(e.target.value))}
                      className="w-full accent-amber-600"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 w-8 p-0 font-bold"
                      onClick={() => update("textFontSize", Math.min(16, Number((config.textFontSize + 0.5).toFixed(1))))}
                    >
                      +
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Number / Data Size ({config.numberFontSize}px)</Label>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 w-8 p-0 font-bold"
                      onClick={() => update("numberFontSize", Math.max(7, Number((config.numberFontSize - 0.5).toFixed(1))))}
                    >
                      -
                    </Button>
                    <input
                      type="range"
                      min={7}
                      max={16}
                      step={0.5}
                      value={config.numberFontSize}
                      onChange={(e) => update("numberFontSize", Number(e.target.value))}
                      className="w-full accent-amber-600"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 w-8 p-0 font-bold"
                      onClick={() => update("numberFontSize", Math.min(16, Number((config.numberFontSize + 0.5).toFixed(1))))}
                    >
                      +
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t">
                <Label className="text-xs font-bold">Customer & Summary Visibility</Label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showLogo}
                      onChange={(e) => update("showLogo", e.target.checked)}
                    />
                    Show Company Logo
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showCustomerCode}
                      onChange={(e) => update("showCustomerCode", e.target.checked)}
                    />
                    Customer Code
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showCustomerPhone}
                      onChange={(e) => update("showCustomerPhone", e.target.checked)}
                    />
                    Customer Phone
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showCustomerAddress}
                      onChange={(e) => update("showCustomerAddress", e.target.checked)}
                    />
                    Customer Address
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showSummaryCards}
                      onChange={(e) => update("showSummaryCards", e.target.checked)}
                    />
                    Summary KPI Cards
                  </label>
                </div>
              </div>
            </TabsContent>

            {/* Branding Tab */}
            <TabsContent value="branding" className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Company Name</Label>
                <Input
                  value={config.companyName}
                  onChange={(e) => update("companyName", e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Subtitle / Tagline</Label>
                <Input
                  value={config.companySubtitle}
                  onChange={(e) => update("companySubtitle", e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Address</Label>
                <Input
                  value={config.companyAddress}
                  onChange={(e) => update("companyAddress", e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Contact / Proprietor</Label>
                <Input
                  value={config.companyContact}
                  onChange={(e) => update("companyContact", e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Invoice Badge Title</Label>
                <Input
                  value={config.invoiceTitle}
                  onChange={(e) => update("invoiceTitle", e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold">Border Color</Label>
                  <Input
                    type="color"
                    value={config.borderColor}
                    onChange={(e) => update("borderColor", e.target.value)}
                    className="h-8 p-1 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold">Header Banner</Label>
                  <Input
                    type="color"
                    value={config.headerBgColor}
                    onChange={(e) => update("headerBgColor", e.target.value)}
                    className="h-8 p-1 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold">Accent Color</Label>
                  <Input
                    type="color"
                    value={config.accentColor}
                    onChange={(e) => update("accentColor", e.target.value)}
                    className="h-8 p-1 cursor-pointer"
                  />
                </div>
              </div>
            </TabsContent>

            {/* Columns Tab */}
            <TabsContent value="columns" className="space-y-2.5 pt-3">
              <p className="text-xs text-muted-foreground">
                Toggle which product columns appear on your invoice:
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs pt-1">
                {columnLabels.map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30 cursor-pointer hover:bg-muted/60"
                  >
                    <input
                      type="checkbox"
                      checked={config.columns[col.key]}
                      onChange={(e) => updateColumn(col.key, e.target.checked)}
                    />
                    <span className="font-medium">{col.label}</span>
                  </label>
                ))}
              </div>
            </TabsContent>

            {/* Footer Tab */}
            <TabsContent value="footer" className="space-y-3 pt-3">
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showTerms}
                  onChange={(e) => update("showTerms", e.target.checked)}
                />
                Show Terms & Conditions
              </label>
              {config.showTerms && (
                <textarea
                  value={config.termsText}
                  onChange={(e) => update("termsText", e.target.value)}
                  rows={3}
                  className="w-full rounded-md border bg-background p-2 text-xs"
                />
              )}

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer pt-2 border-t">
                <input
                  type="checkbox"
                  checked={config.showSignature}
                  onChange={(e) => update("showSignature", e.target.checked)}
                />
                Show Authorized Signatory
              </label>
              {config.showSignature && (
                <Input
                  value={config.signatureLabel}
                  onChange={(e) => update("signatureLabel", e.target.value)}
                  className="h-8 text-xs"
                  placeholder="Signatory Label"
                />
              )}

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer pt-2 border-t">
                <input
                  type="checkbox"
                  checked={config.showFooterNote}
                  onChange={(e) => update("showFooterNote", e.target.checked)}
                />
                Show Thank-You Footer Note
              </label>
              {config.showFooterNote && (
                <Input
                  value={config.footerNoteText}
                  onChange={(e) => update("footerNoteText", e.target.value)}
                  className="h-8 text-xs"
                />
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Right: Live Preview */}
        <div className="lg:col-span-7 bg-slate-200/70 dark:bg-slate-900/60 border rounded-xl p-4 sm:p-6 flex justify-center overflow-x-auto">
          <div
            className="bg-white text-black w-full max-w-[760px] shadow-xl rounded p-4 flex flex-col justify-between transition-all"
            style={{
              fontFamily: config.fontFamily,
              fontSize: `${config.textFontSize}px`,
              border:
                config.borderStyle === "none"
                  ? "none"
                  : `${config.borderWidth}px ${config.borderStyle} ${config.borderColor}`,
              minHeight:
                config.pageSize === "full-a4"
                  ? "680px"
                  : config.pageSize === "half-a4"
                  ? "380px"
                  : "260px",
            }}
          >
            <div>
              {/* Header */}
              <div
                className="flex justify-between items-center pb-2 mb-2"
                style={{ borderBottom: `2px solid ${config.borderColor}` }}
              >
                <div className="flex items-center gap-2.5">
                  {config.showLogo && (
                    <div className="size-11 rounded-md bg-black p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                      <img
                        src="/logo.png"
                        alt="JEWELLARIEFY ERP Logo"
                        className="size-full object-contain rounded"
                        onError={(e) => ((e.target as HTMLElement).style.display = "none")}
                      />
                    </div>
                  )}
                  <div>
                    <div className="font-black uppercase leading-tight" style={{ fontSize: `${config.textFontSize * 1.45}px` }}>
                      {config.companyName}
                    </div>
                    <div
                      className="font-bold uppercase"
                      style={{ color: config.accentColor, fontSize: `${config.textFontSize * 0.9}px` }}
                    >
                      {config.companySubtitle}
                    </div>
                    <div className="text-slate-700" style={{ fontSize: `${config.textFontSize * 0.9}px` }}>{config.companyAddress}</div>
                    <div className="font-bold" style={{ fontSize: `${config.textFontSize * 0.9}px` }}>{config.companyContact}</div>
                  </div>
                </div>

                <div
                  className="rounded overflow-hidden min-w-[140px]"
                  style={{ border: `1.5px solid ${config.borderColor}` }}
                >
                  <div
                    className="text-white font-black text-[10px] px-2 py-1 text-center uppercase"
                    style={{ backgroundColor: config.headerBgColor }}
                  >
                    {previewType === "purchase" ? "TAX INVOICE / PURCHASE BILL" : config.invoiceTitle}
                  </div>
                  <div className="px-2 py-1 text-[10px] font-bold space-y-0.5">
                    <div className="flex justify-between">
                      <span>{previewType === "purchase" ? "Voucher No:" : "Bill No:"}</span>
                      <span className="font-mono">{previewType === "purchase" ? "PUR-001" : "INV-0001"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date:</span>
                      <span className="font-mono">12/12/2026</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customer / Supplier Banner */}
              {previewType === "purchase" ? (
                <div
                  className="rounded px-2.5 py-1.5 mb-2 bg-slate-50 grid grid-cols-2 gap-2"
                  style={{ border: `1.5px solid ${config.borderColor}`, fontSize: `${config.textFontSize}px` }}
                >
                  <div>
                    <div className="text-[8.5px] font-bold uppercase text-slate-500">Supplier / Vendor Account Details:</div>
                    <div><strong>Name:</strong> avijit bhai {config.showCustomerCode && <span className="font-mono">[SUP-01]</span>}</div>
                    {config.showCustomerPhone && <div><strong>Contact:</strong> +91 98765 43210</div>}
                    {config.showCustomerAddress && <div><strong>Address:</strong> Sarafa Bazaar, Indore</div>}
                  </div>
                  <div className="text-right">
                    <div className="text-[8.5px] font-bold uppercase text-slate-500">Payment Settlement Status:</div>
                    <div className="inline-block px-2 py-0.5 rounded bg-rose-50 border border-rose-300 text-rose-700 font-bold text-[9px] mt-0.5">
                      ✗ UNPAID / PAYMENT PENDING: ₹0
                    </div>
                    <div className="text-[9px] mt-0.5"><strong>Payment Mode:</strong> CASH</div>
                  </div>
                </div>
              ) : (
                <div
                  className="rounded px-2.5 py-1.5 mb-2 bg-slate-50"
                  style={{ border: `1.5px solid ${config.borderColor}`, fontSize: `${config.textFontSize}px` }}
                >
                  <div className="flex justify-between items-center">
                    <span>
                      Billed To: <strong className="uppercase">ASOK BHAI</strong>{" "}
                      {config.showCustomerCode && <span className="font-mono">[AC-1012]</span>}
                    </span>
                    {config.showCustomerPhone && (
                      <span className="font-mono font-bold">Mob: +91 98765 43210</span>
                    )}
                  </div>
                  {config.showCustomerAddress && (
                    <div className="text-[9.5px] text-slate-600 mt-0.5">
                      Address: Sarafa Bazaar, Indore
                    </div>
                  )}
                </div>
              )}

              {/* Product Table */}
              {previewType === "purchase" ? (
                <table className="w-full border-collapse text-[10.5px] mb-2">
                  <thead>
                    <tr className="bg-slate-200 font-black uppercase" style={{ fontSize: `${config.textFontSize * 0.85}px` }}>
                      <th className="border border-black p-1">S.No</th>
                      <th className="border border-black p-1 text-left">Item Specification</th>
                      {config.columns.pcs && <th className="border border-black p-1">Pcs</th>}
                      {config.columns.grossWt && <th className="border border-black p-1 text-right">Gross Wt</th>}
                      {config.columns.lessWt && <th className="border border-black p-1 text-right">Less Wt</th>}
                      {config.columns.netWt && <th className="border border-black p-1 text-right">Net Wt</th>}
                      {config.columns.tunch && <th className="border border-black p-1 text-right">Tunch</th>}
                      {config.columns.gold && <th className="border border-black p-1 text-right">Fine Gold</th>}
                      <th className="border border-black p-1 text-right">Rate (₹/g)</th>
                      {config.columns.amount && <th className="border border-black p-1 text-right">Total (₹)</th>}
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ fontSize: `${config.numberFontSize}px` }}>
                      <td className="border border-black p-1 text-center">1</td>
                      <td className="border border-black p-1">
                        <strong>chan gold</strong>
                        {config.columns.stamp && <div className="text-[8.5px]" style={{ color: config.accentColor }}>Stamp: 24K</div>}
                      </td>
                      {config.columns.pcs && <td className="border border-black p-1 text-center font-mono">1</td>}
                      {config.columns.grossWt && <td className="border border-black p-1 text-right font-mono">13.999 g</td>}
                      {config.columns.lessWt && <td className="border border-black p-1 text-right font-mono">0.000 g</td>}
                      {config.columns.netWt && <td className="border border-black p-1 text-right font-mono font-bold">13.999 g</td>}
                      {config.columns.tunch && <td className="border border-black p-1 text-right font-mono" style={{ color: config.accentColor }}>92%</td>}
                      {config.columns.gold && <td className="border border-black p-1 text-right font-mono font-black" style={{ color: config.accentColor }}>13.061 g</td>}
                      <td className="border border-black p-1 text-right font-mono">₹0</td>
                      {config.columns.amount && <td className="border border-black p-1 text-right font-mono font-black">₹0</td>}
                    </tr>
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-[10.5px] mb-2">
                  <thead>
                    <tr className="bg-slate-200 font-black uppercase" style={{ fontSize: `${config.textFontSize * 0.9}px` }}>
                      <th className="border border-black p-1 text-left">Description</th>
                      {config.columns.stamp && <th className="border border-black p-1">Stamp</th>}
                      {config.columns.grossWt && <th className="border border-black p-1 text-right">G. Wt.</th>}
                      {config.columns.lessWt && <th className="border border-black p-1 text-right">Less</th>}
                      {config.columns.netWt && <th className="border border-black p-1 text-right">Net Wt.</th>}
                      {config.columns.tunch && <th className="border border-black p-1 text-right">Tunch</th>}
                      {config.columns.wastage && <th className="border border-black p-1 text-right">Wstg</th>}
                      {config.columns.pcs && <th className="border border-black p-1">Pcs</th>}
                      {config.columns.labour && <th className="border border-black p-1 text-right">Labour</th>}
                      {config.columns.gold && <th className="border border-black p-1 text-right">Gold</th>}
                      {config.columns.amount && <th className="border border-black p-1 text-right">Amount</th>}
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ fontSize: `${config.numberFontSize}px` }}>
                      <td className="border border-black p-1">
                        <strong>S</strong> Chain Gold
                      </td>
                      {config.columns.stamp && <td className="border border-black p-1 text-center">24K</td>}
                      {config.columns.grossWt && <td className="border border-black p-1 text-right font-mono">13.999</td>}
                      {config.columns.lessWt && <td className="border border-black p-1 text-right font-mono">—</td>}
                      {config.columns.netWt && <td className="border border-black p-1 text-right font-mono">13.999</td>}
                      {config.columns.tunch && <td className="border border-black p-1 text-right font-mono">92.00</td>}
                      {config.columns.wastage && <td className="border border-black p-1 text-right font-mono">1.30</td>}
                      {config.columns.pcs && <td className="border border-black p-1 text-center font-mono">1</td>}
                      {config.columns.labour && <td className="border border-black p-1 text-right font-mono">—</td>}
                      {config.columns.gold && (
                        <td className="border border-black p-1 text-right font-mono font-black">13.061</td>
                      )}
                      {config.columns.amount && (
                        <td className="border border-black p-1 text-right font-mono font-black">0.00</td>
                      )}
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <div>
              {/* Summary KPI */}
              {config.showSummaryCards && (
                previewType === "purchase" ? (
                  <div className="rounded border border-slate-300 bg-slate-50 p-2 text-[10px] space-y-1 mt-2" style={{ fontSize: `${config.numberFontSize}px` }}>
                    <div className="flex justify-between"><span>Subtotal Value:</span><strong>₹0</strong></div>
                    <div className="flex justify-between"><span>Taxes & Sundry Charges:</span><span>₹0.00</span></div>
                    <div className="flex justify-between font-black border-t border-black pt-1"><span>BILL TOTAL AMOUNT (₹):</span><span>₹0</span></div>
                    <div className="flex justify-between font-bold text-emerald-700"><span>AMOUNT PAID (CREDIT / PAID):</span><span>₹0 (CASH)</span></div>
                    <div className="flex justify-between font-black text-emerald-700"><span>BALANCE DUE (DEBIT / DUE):</span><span>₹0.00 (NIL / SETTLED)</span></div>
                  </div>
                ) : (
                <table className="w-full border-collapse text-center text-[10.5px] mt-2">
                  <thead>
                    <tr className="bg-slate-200 font-black uppercase" style={{ fontSize: `${config.textFontSize * 0.9}px` }}>
                      <th className="border border-black p-1 w-1/3">Invoice Pure Fine</th>
                      <th className="border border-black p-1 w-1/3 text-emerald-800">Amount / Metal Paid</th>
                      <th className="border border-black p-1 w-1/3" style={{ color: config.accentColor }}>
                        Invoice Fine Due
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ fontSize: `${config.numberFontSize}px` }}>
                      <td className="border border-black p-1.5 font-mono font-black">13.061 g</td>
                      <td className="border border-black p-1.5 font-mono font-black text-emerald-700 bg-emerald-50">
                        ₹0.00
                      </td>
                      <td
                        className="border border-black p-1.5 font-mono font-black bg-amber-50"
                        style={{ color: config.accentColor }}
                      >
                        13.061 g Fine
                      </td>
                    </tr>
                  </tbody>
                </table>
                )
              )}

              {/* Optional Terms & Signature */}
              {(config.showTerms || config.showSignature) && (
                <div className="flex justify-between items-end border-t border-black pt-2 mt-2 text-[9px]">
                  {config.showTerms ? (
                    <div className="max-w-[70%] text-slate-700">{config.termsText}</div>
                  ) : (
                    <div />
                  )}
                  {config.showSignature && (
                    <div className="text-center min-w-[120px] border-t border-black pt-0.5 font-bold">
                      {config.signatureLabel}
                    </div>
                  )}
                </div>
              )}

              {config.showFooterNote && (
                <div className="text-center text-[9px] italic text-slate-500 mt-1.5">
                  {config.footerNoteText}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
