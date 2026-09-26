import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db";

dotenv.config();

const dropCollections = async () => {
  try {
    console.log("[DropCollections] Connecting to MongoDB Atlas...");
    await connectDB();

    const db = mongoose.connection.db;
    if (!db) {
      throw new Error("Failed to get db connection");
    }

    const collections = await db.listCollections().toArray();
    const collectionNames = collections.map((c) => c.name);
    console.log("Current collections in database:", collectionNames);

    if (collectionNames.includes("metalrates")) {
      await db.dropCollection("metalrates");
      console.log("SUCCESS: Dropped 'metalrates' collection from database.");
    } else {
      console.log("INFO: 'metalrates' collection does not exist.");
    }

    if (collectionNames.includes("stocklocations")) {
      await db.dropCollection("stocklocations");
      console.log("SUCCESS: Dropped 'stocklocations' collection from database.");
    } else {
      console.log("INFO: 'stocklocations' collection does not exist.");
    }

    const remainingCollections = (await db.listCollections().toArray()).map((c) => c.name);
    console.log("Remaining collections in database:", remainingCollections);

    process.exit(0);
  } catch (error) {
    console.error("ERROR dropping collections:", error);
    process.exit(1);
  }
};

dropCollections();
