import mongoose from "mongoose";
import dns from "dns";
import dotenv from "dotenv";
import path from "path";

// Ensure env variables are loaded even if db.ts is imported before server.ts
dotenv.config({ path: path.join(__dirname, "../../.env") });
dotenv.config();

// Set reliable Public DNS resolvers (Google + Cloudflare) and force IPv4 first to prevent querySrv ETIMEOUT / ECONNREFUSED on Windows/ISPs
try {
  dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);
} catch {
  // ignore if restricted
}
dns.setDefaultResultOrder("ipv4first");

let isConnecting = false;

export const connectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) return;
  if (isConnecting) return;

  isConnecting = true;
  try {
    const connUri = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://localhost:27017/aurum_erp";

    // Disable autoIndex on startup to prevent slow index build checks on Atlas
    mongoose.set("autoIndex", false);

    const conn = await mongoose.connect(connUri, {
      family: 4,
      maxPoolSize: 25,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 30000,
      retryWrites: true,
      maxIdleTimeMS: 30000,
    });

    console.log(`[MongoDB] Connected successfully: ${conn.connection.host} / DB: ${conn.connection.name}`);
  } catch (error) {
    console.error(`[MongoDB Error] Connection failed: ${(error as Error).message}`);
  } finally {
    isConnecting = false;
  }
};

export const ensureDBConnected = async (): Promise<boolean> => {
  if ((mongoose.connection.readyState as number) === 1) return true;
  await connectDB();
  return (mongoose.connection.readyState as number) === 1;
};

// Reconnect automatically if connection drops
mongoose.connection.on("disconnected", () => {
  console.warn("[MongoDB] Connection lost. Attempting auto-reconnect...");
  setTimeout(() => {
    connectDB();
  }, 2000);
});

mongoose.connection.on("error", (err) => {
  console.error("[MongoDB] Connection error:", err.message);
});

