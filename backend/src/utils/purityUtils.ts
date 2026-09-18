export function parsePurityValue(purityStr?: string | number, itemName?: string): number {
  if (typeof purityStr === "number") {
    if (purityStr > 24) return purityStr;
    if (purityStr === 24) return 99.9;
    if (purityStr === 22) return 91.6;
    if (purityStr === 20) return 83.3;
    if (purityStr === 18) return 75.0;
    if (purityStr === 14) return 58.5;
    if (purityStr > 0) return purityStr;
  }
  const str = String(purityStr || "").trim();
  if (!str) return (itemName || "").toLowerCase().includes("fine") ? 99.9 : 91.6;

  // Check for explicit percentage with % symbol e.g. "91.6%" or "99.9%"
  const pctMatch = str.match(/([0-9]+(\.[0-9]+)?)\s*%/);
  if (pctMatch && pctMatch[1]) {
    const pVal = parseFloat(pctMatch[1]);
    if (!isNaN(pVal) && pVal > 0) return pVal;
  }

  // Check Karat designations
  if (/\b24k\b/i.test(str) || (itemName || "").toLowerCase().includes("fine")) return 99.9;
  if (/\b22k\b/i.test(str)) return 91.6;
  if (/\b20k\b/i.test(str)) return 83.3;
  if (/\b18k\b/i.test(str)) return 75.0;
  if (/\b14k\b/i.test(str)) return 58.5;

  // Check for plain numbers (e.g. 91.6, 99.5, 92.5)
  const match = str.match(/([0-9]+(\.[0-9]+)?)/);
  if (match && match[1]) {
    const val = parseFloat(match[1]);
    if (!isNaN(val) && val > 24) return val;
    if (val === 24) return 99.9;
    if (val === 22) return 91.6;
    if (val === 20) return 83.3;
    if (val === 18) return 75.0;
    if (val === 14) return 58.5;
  }
  return (itemName || "").toLowerCase().includes("fine") ? 99.9 : 91.6;
}
