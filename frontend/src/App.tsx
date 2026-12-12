import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";

import { RootLayout } from "./routes/__root";
import { LoginPage } from "./routes/login";
import { Dashboard } from "./routes/index";
import { CustomersPage } from "./routes/customers";
import { PurchasePage } from "./routes/purchase";
import { InventoryPage } from "./routes/inventory";
import { BillingPage } from "./routes/billing";
import { InvoiceDesignerPage } from "./routes/invoice-designer";
import { AccountsPage } from "./routes/accounts";
import { ReportsPage } from "./routes/reports";
import { NotificationsPage } from "./routes/notifications";
import { KarigarsPage } from "./routes/karigars";
import { SuppliersPage } from "./routes/suppliers";
import { ExpensesPage } from "./routes/expenses";
import { CashbookPage } from "./routes/cashbook";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RootLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/suppliers" element={<SuppliersPage />} />
          <Route path="/purchase" element={<PurchasePage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/karigars" element={<KarigarsPage />} />
          <Route path="/billing" element={<BillingPage />} />
          <Route path="/invoice-designer" element={<InvoiceDesignerPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/cashbook" element={<CashbookPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>
      </Routes>
      <Toaster />
    </BrowserRouter>
  );
}

export default App;
