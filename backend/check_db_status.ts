import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI as string);
  const db = mongoose.connection.db!;
  const collections = await db.listCollections().toArray();
  console.log('=== COLLECTION COUNTS ===');
  for (const c of collections) {
    const count = await db.collection(c.name).countDocuments();
    console.log(c.name.padEnd(25), count);
  }
  const invoices = await db.collection('invoices').find({}).toArray();
  console.log('\n=== INVOICES ===', invoices.length);
  for (const inv of invoices) {
    console.log(inv.no || inv.billNo, inv.party, 'total:', inv.total, 'balDue:', inv.balanceDue, 'status:', inv.status);
  }
  const customers = await db.collection('customers').find({}).toArray();
  console.log('\n=== CUSTOMERS ===', customers.length);
  for (const c of customers) {
    console.log(c.name, 'outstanding:', c.outstanding, 'goldBalance:', c.goldBalance);
  }
  const lots = await db.collection('inventorylots').find({}).toArray();
  console.log('\n=== LOTS ===', lots.length);
  for (const l of lots) {
    console.log(l.lot, l.itemName, 'pcs:', l.pieces, 'netWt:', l.currentNetWeight, 'status:', l.status);
  }
  const ledgers = await db.collection('ledgerentries').find({}).toArray();
  console.log('\n=== LEDGERS ===', ledgers.length);
  for (const led of ledgers) {
    console.log(led.voucher || led.vno, led.party, led.voucherType, 'dr:', led.debit, 'cr:', led.credit);
  }
  process.exit(0);
}
run();
