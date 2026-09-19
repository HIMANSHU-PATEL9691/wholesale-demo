import express, { Express, Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB, ensureDBConnected } from "./config/db";

import customerRoutes from "./routes/customerRoutes";
import supplierRoutes from "./routes/supplierRoutes";
import metalRateRoutes from "./routes/metalRateRoutes";
import orderRoutes from "./routes/orderRoutes";
import invoiceRoutes from "./routes/invoiceRoutes";
import notificationRoutes from "./routes/notificationRoutes";
import seedRoutes from "./routes/seedRoutes";
import inventoryRoutes from "./routes/inventoryRoutes";
import ledgerRoutes from "./routes/ledgerRoutes";
import karigarRoutes from "./routes/karigarRoutes";
import jobworkRoutes from "./routes/jobworkRoutes";
import karigarVoucherRoutes from "./routes/karigarVoucherRoutes";

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB Atlas
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

// Auto-reconnect middleware: Ensure MongoDB is connected before running any route
app.use(async (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    console.log(`[Express] Request ${req.method} ${req.originalUrl} received while DB readyState=${mongoose.connection.readyState}. Reconnecting to MongoDB...`);
    await ensureDBConnected();
  }
  next();
});

// Routes
app.use("/api/customers", customerRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/metal-rates", metalRateRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/ledger", ledgerRoutes);
app.use("/api/karigars", karigarRoutes);
app.use("/api/jobworks", jobworkRoutes);
app.use("/api/karigar-vouchers", karigarVoucherRoutes);
app.use("/api/seed", seedRoutes);

// Health Check
app.get("/api/health", (req: Request, res: Response) => {
  res.json({ status: "OK", app: "Aurum Wholesale Jewellery ERP API", timestamp: new Date() });
});

app.listen(PORT, () => {
  console.log(`[Express] Aurum ERP MVC Server running on port ${PORT}`);
});
