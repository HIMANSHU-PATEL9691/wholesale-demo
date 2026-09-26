import mongoose from "mongoose";
import * as dotenv from "dotenv";
dotenv.config();

const uri = process.env.MONGODB_URI || "";

async function main() {
  console.log("Connecting to Mongo...");
  await mongoose.connect(uri);
  console.log("Connected.");

  const poColl = mongoose.connection.collection("purchaseorders");
  const suppColl = mongoose.connection.collection("suppliers");
  const ledgColl = mongoose.connection.collection("ledgerentries");
  const uledgColl = mongoose.connection.collection("universalledgerentries");

  const po = await poColl.findOne({ no: "PUR-001" });
  console.log("=== PURCHASE ORDER PUR-001 ===");
  console.log(JSON.stringify(po, null, 2));

  const supp = await suppColl.findOne({ name: /himanshu/i });
  console.log("=== SUPPLIER HIMANSHU ===");
  console.log(JSON.stringify(supp, null, 2));

  const ledg = await ledgColl.find({ party: /himanshu/i }).toArray();
  console.log("=== LEDGER ENTRIES FOR HIMANSHU ===", ledg.length);
  console.log(JSON.stringify(ledg, null, 2));

  const uledg = await uledgColl.find({ partyName: /himanshu/i }).toArray();
  console.log("=== UNIVERSAL LEDGER ENTRIES FOR HIMANSHU ===", uledg.length);
  console.log(JSON.stringify(uledg, null, 2));

  await mongoose.disconnect();
}

main().catch(console.error);
