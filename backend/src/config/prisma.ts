import { PrismaClient, Prisma } from "@prisma/client";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(__dirname, "../../.env") });
dotenv.config();

declare global {
  // eslint-disable-next-line no-var
  var __aurumPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  global.__aurumPrisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__aurumPrisma = prisma;
}

export type TxClient = Prisma.TransactionClient;
export type DbClient = PrismaClient | Prisma.TransactionClient;

let isConnected = false;

export const connectDB = async (): Promise<void> => {
  if (isConnected) return;
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  isConnected = true;
  console.log("[PostgreSQL] Connected via Prisma successfully.");
};

export const ensureDBConnected = async (): Promise<boolean> => {
  try {
    if (!isConnected) {
      await connectDB();
    } else {
      await prisma.$queryRaw`SELECT 1`;
    }
    return true;
  } catch (err) {
    isConnected = false;
    console.error("[PostgreSQL Error] Connection check failed:", (err as Error).message);
    return false;
  }
};

export const checkDatabaseHealth = async (): Promise<{
  connected: boolean;
  database: string;
  latencyMs: number;
  error?: string;
}> => {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    isConnected = true;
    return {
      connected: true,
      database: "postgresql",
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    isConnected = false;
    return {
      connected: false,
      database: "postgresql",
      latencyMs: Date.now() - start,
      error: (err as Error).message,
    };
  }
};

export const disconnectDB = async (): Promise<void> => {
  await prisma.$disconnect();
  isConnected = false;
};
