import mongoose, { Schema, Document } from "mongoose";

export interface INotification extends Document {
  title: string;
  body: string;
  tone: string;
}

const NotificationSchema: Schema = new Schema(
  {
    title: { type: String, required: true },
    body: { type: String, required: true },
    tone: { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.model<INotification>("Notification", NotificationSchema);
