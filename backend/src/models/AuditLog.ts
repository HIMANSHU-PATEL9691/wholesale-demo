import mongoose, { Schema, Document } from "mongoose";

export interface IAuditLog extends Document {
  tenantId: string;
  branchId?: string;
  user: string;
  userId?: string;
  role?: string;
  action:
    | "LOGIN"
    | "LOGOUT"
    | "CREATE"
    | "UPDATE"
    | "DELETE"
    | "CANCEL"
    | "RESTORE"
    | "APPROVE"
    | "REJECT"
    | "PAYMENT"
    | "SALE"
    | "PURCHASE"
    | "STOCK_ADJUSTMENT"
    | "SETTINGS_CHANGE";
  module: string;
  recordId?: string;
  recordTitle?: string;
  oldValue?: string; // JSON string of before state
  newValue?: string; // JSON string of after state
  ipAddress?: string;
  device?: string;
  notes?: string;
  timestamp: Date;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    tenantId: { type: String, default: "default-tenant", index: true },
    branchId: { type: String, default: "MAIN" },
    user: { type: String, required: true },
    userId: { type: String, default: "" },
    role: { type: String, default: "Admin" },
    action: { type: String, required: true, index: true },
    module: { type: String, required: true, index: true },
    recordId: { type: String, default: "", index: true },
    recordTitle: { type: String, default: "" },
    oldValue: { type: String, default: "" },
    newValue: { type: String, default: "" },
    ipAddress: { type: String, default: "127.0.0.1" },
    device: { type: String, default: "Web Browser" },
    notes: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

AuditLogSchema.index({ tenantId: 1, timestamp: -1 });

export default mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
