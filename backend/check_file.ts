import fs from "fs";

const content = fs.readFileSync("c:/Users/ftt/Desktop/supplier js/frontend/src/routes/billing.tsx", "utf-8");
const lines = content.split("\n");

lines.forEach((line, idx) => {
  if (line.includes("handleSelectCustomer")) {
    console.log(`Line ${idx + 1}: ${line}`);
  }
});
