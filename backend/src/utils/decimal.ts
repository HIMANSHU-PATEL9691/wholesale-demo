import { Prisma } from "@prisma/client";

export type DecimalInput = Prisma.Decimal | number | string | null | undefined;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(val?: string | null): boolean {
  return typeof val === "string" && UUID_REGEX.test(val.trim());
}

export function toDec(val: DecimalInput, fallback: number | string = 0): Prisma.Decimal {
  if (val instanceof Prisma.Decimal) return val;
  if (val === null || val === undefined || val === "") {
    return new Prisma.Decimal(fallback);
  }
  const str = String(val).trim();
  if (!str) return new Prisma.Decimal(fallback);
  const num = Number(str);
  if (!Number.isFinite(num)) return new Prisma.Decimal(fallback);
  return new Prisma.Decimal(str);
}

export function decNum(val: DecimalInput, fallback = 0): number {
  if (val === null || val === undefined || val === "") return fallback;
  if (val instanceof Prisma.Decimal) {
    const n = val.toNumber();
    return Number.isFinite(n) ? n : fallback;
  }
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function roundCash(val: DecimalInput): Prisma.Decimal {
  return toDec(val).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function roundMetal(val: DecimalInput): Prisma.Decimal {
  return toDec(val).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
}

export function roundPurity(val: DecimalInput): Prisma.Decimal {
  return toDec(val).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
}

export function addDec(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  return toDec(a).plus(toDec(b));
}

export function subDec(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  return toDec(a).minus(toDec(b));
}

export function mulDec(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  return toDec(a).times(toDec(b));
}

export function divDec(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  const divisor = toDec(b);
  if (divisor.isZero()) return new Prisma.Decimal(0);
  return toDec(a).div(divisor);
}

export function absDec(a: DecimalInput): Prisma.Decimal {
  return toDec(a).abs();
}

export function maxDec(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  const da = toDec(a);
  const db = toDec(b);
  return da.greaterThanOrEqualTo(db) ? da : db;
}

export function minDec(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  const da = toDec(a);
  const db = toDec(b);
  return da.lessThanOrEqualTo(db) ? da : db;
}

export function calcFineWeight(netWt: DecimalInput, touch: DecimalInput, wastage: DecimalInput = 0): Prisma.Decimal {
  const effTouch = addDec(touch, wastage);
  return roundMetal(divDec(mulDec(netWt, effTouch), 100));
}

export function parseSafeDate(input?: Date | string | number | null): { date: Date; dateStr: string } {
  let dateObj: Date;

  if (input instanceof Date) {
    dateObj = !isNaN(input.getTime()) ? input : new Date();
  } else if (typeof input === "string" && input.trim()) {
    const trimmed = input.trim();
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (ddmmyyyy) {
      const day = parseInt(ddmmyyyy[1], 10);
      const month = parseInt(ddmmyyyy[2], 10) - 1;
      const year = parseInt(ddmmyyyy[3], 10);
      const parsed = new Date(Date.UTC(year, month, day));
      dateObj = !isNaN(parsed.getTime()) ? parsed : new Date();
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      dateObj = new Date(`${trimmed}T00:00:00.000Z`);
    } else {
      const parsed = new Date(trimmed);
      dateObj = !isNaN(parsed.getTime()) ? parsed : new Date();
    }
  } else if (typeof input === "number" && !isNaN(input)) {
    const parsed = new Date(input);
    dateObj = !isNaN(parsed.getTime()) ? parsed : new Date();
  } else {
    dateObj = new Date();
  }

  const year = dateObj.getUTCFullYear();
  const month = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getUTCDate()).padStart(2, "0");
  return { date: dateObj, dateStr: `${year}-${month}-${day}` };
}

export function formatIsoDate(input?: Date | string | null): string {
  if (!input) return "";
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? "" : input.toISOString().split("T")[0];
  }
  return parseSafeDate(input).dateStr;
}
