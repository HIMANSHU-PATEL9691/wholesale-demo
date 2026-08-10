import mongoose from "mongoose";

export const connectDB = async (): Promise<void> => {
  try {
    const connUri = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb://localhost:27017/aurum_erp";
    const conn = await mongoose.connect(connUri);
    console.log(`[MongoDB] Connected: ${conn.connection.host} / DB: ${conn.connection.name}`);
  } catch (error) {
    console.error(`[MongoDB Error] Connection failed: ${(error as Error).message}`);
    console.log("[MongoDB Note] Server continuing with mock data fallback available for frontend.");
  }
};
