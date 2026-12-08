import dotenv from "dotenv";
dotenv.config();

import { connectDB } from "./config/prisma";
import { BootstrapService } from "./services/BootstrapService";
import { createApp } from "./app";

const PORT = process.env.PORT || 5000;
const app = createApp();

const startServer = async () => {
  await connectDB();
  await BootstrapService.ensureDefaults();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT} (PostgreSQL + Prisma)`);
  });
};

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
