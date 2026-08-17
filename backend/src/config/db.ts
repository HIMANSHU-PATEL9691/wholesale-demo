import mongoose from "mongoose";
import dns from "dns";

// Force IPv4 first DNS lookup to prevent IPv6 DNS resolution delays on Windows for MongoDB Atlas SRV hostnames
dns.setDefaultResultOrder("ipv4first");

export const connectDB = async (): Promise<void> => {
  try {
    const connUri = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb://localhost:27017/aurum_erp";
    
    // Disable autoIndex on startup to prevent slow index build checks on Atlas
    mongoose.set("autoIndex", false);
    
    const conn = await mongoose.connect(connUri, {
      family: 4,
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      compressors: ["zlib"],
    });
    console.log(`[MongoDB] Connected: ${conn.connection.host} / DB: ${conn.connection.name}`);
  } catch (error) {
    console.error(`[MongoDB Error] Connection failed: ${(error as Error).message}`);
    console.log("[MongoDB Note] Server continuing with mock data fallback available for frontend.");
  }
};

