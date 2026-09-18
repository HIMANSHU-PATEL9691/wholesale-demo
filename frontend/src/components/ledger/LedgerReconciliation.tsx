import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, RefreshCw, ShieldCheck } from "lucide-react";
import { reconcileUniversalLedgerApi } from "../../lib/api";

export const LedgerReconciliation: React.FC = () => {
  const [selectedModule, setSelectedModule] = useState<string>("INVENTORY");
  const [loading, setLoading] = useState<boolean>(false);
  const [report, setReport] = useState<any | null>(null);

  const runReconciliation = async () => {
    setLoading(true);
    try {
      const res = await reconcileUniversalLedgerApi(selectedModule);
      setReport(res);
    } catch (err) {
      console.error("Reconciliation error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200/80 p-6 rounded-2xl shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 border border-amber-200/60 rounded-xl text-amber-600">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Live Database Ledger Reconciliation</h3>
            <p className="text-xs text-slate-500">
              Verify 1:1 parity between Live Database Table Balances and Historical Ledger Totals
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedModule}
            onChange={(e) => {
              setSelectedModule(e.target.value);
              setReport(null);
            }}
            className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold px-3 py-2 rounded-xl focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15"
          >
            <option value="INVENTORY">Inventory Stock Weight</option>
            <option value="CUSTOMER">Customer Outstanding Khata</option>
            <option value="SUPPLIER">Supplier Payable Khata</option>
            <option value="KARIGAR">Karigar Fine Metal Balance</option>
          </select>

          <button
            onClick={runReconciliation}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Verifying..." : "Check Reconciliation"}
          </button>
        </div>
      </div>

      {report ? (
        <div
          className={`p-5 rounded-2xl border ${
            report.reconciled
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              {report.reconciled ? (
                <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div>
                <h4 className="text-base font-bold">
                  {report.reconciled ? "100% RECONCILED — NO DISCREPANCIES" : "RECONCILIATION ERROR DETECTED"}
                </h4>
                <p className="text-xs mt-0.5 opacity-90">{report.details}</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-3.5 rounded-xl text-right font-mono text-xs space-y-1 shrink-0 shadow-2xs">
              <div>Live DB Total: <span className="font-bold text-slate-900">{report.liveBalance}</span></div>
              <div>Ledger History Total: <span className="font-bold text-slate-900">{report.ledgerBalance}</span></div>
              <div>Variance: <span className={`font-bold ${report.variance === 0 ? "text-emerald-600" : "text-rose-600"}`}>{report.variance}</span></div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 text-center text-slate-500 text-xs bg-slate-50/60 rounded-xl border border-slate-200/60">
          Select a module and click <span className="text-amber-700 font-bold">"Check Reconciliation"</span> to run instant live parity audit.
        </div>
      )}
    </div>
  );
};
