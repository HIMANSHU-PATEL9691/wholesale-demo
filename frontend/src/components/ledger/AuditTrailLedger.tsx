import React, { useState, useEffect } from "react";
import { ShieldAlert, RefreshCw, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import { getAuditTrailApi } from "../../lib/api";

export const AuditTrailLedger: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  // Pagination State (Strictly 15 lines per page)
  const PAGE_SIZE = 15;
  const [currentPage, setCurrentPage] = useState(1);

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const data = await getAuditTrailApi();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch audit log:", err);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 border border-blue-200/60 rounded-xl text-blue-600">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">User & Admin Action Audit Log</h2>
            <p className="text-xs text-slate-500">
              System Audit Trail for Security, Action Auditing & Change History
            </p>
          </div>
        </div>

        <button
          onClick={fetchAuditLogs}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-2xs transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Audit Trail
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-slate-500 font-medium text-xs">Loading audit trail...</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">No audit logs recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Record / Ref</th>
                  <th className="py-3 px-4 text-center">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 font-mono text-xs">
                {(() => {
                  const totalPages = Math.ceil(logs.length / PAGE_SIZE) || 1;
                  const safePage = Math.min(currentPage, totalPages);
                  const startIndex = (safePage - 1) * PAGE_SIZE;
                  const paginatedLogs = logs.slice(startIndex, startIndex + PAGE_SIZE);

                  return paginatedLogs.map((log, idx) => (
                    <tr key={log._id || idx} className="hover:bg-amber-50/30 transition-colors">
                      <td className="py-3.5 px-4 text-slate-600 font-sans font-medium whitespace-nowrap">
                        {new Date(log.timestamp || log.createdAt).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 font-sans">{log.user}</td>
                      <td className="py-3.5 px-4 font-sans font-semibold text-blue-700">{log.action}</td>
                      <td className="py-3.5 px-4 text-slate-700 font-sans">{log.module}</td>
                      <td className="py-3.5 px-4 text-amber-700 font-bold">{log.recordTitle || log.recordId || "—"}</td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg border border-slate-200 shadow-2xs transition-all"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>

            {/* Audit Trail 15-Item Pagination Controls */}
            {logs.length > 0 && (() => {
              const totalPages = Math.ceil(logs.length / PAGE_SIZE) || 1;
              const safePage = Math.min(currentPage, totalPages);
              const startIndex = (safePage - 1) * PAGE_SIZE;

              return (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/50">
                  <div className="text-xs text-slate-500 font-semibold font-sans">
                    Showing <span className="font-bold text-slate-900">{startIndex + 1}</span> to{" "}
                    <span className="font-bold text-slate-900">{Math.min(startIndex + PAGE_SIZE, logs.length)}</span> of{" "}
                    <span className="font-bold text-slate-900">{logs.length}</span> audit records (15 per page)
                  </div>
                  <div className="flex items-center gap-2 font-sans">
                    <button
                      className="flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-slate-700 shadow-2xs"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Previous
                    </button>
                    <div className="text-xs font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800 border border-slate-200">
                      Page {safePage} of {totalPages}
                    </div>
                    <button
                      className="flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-slate-700 shadow-2xs"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage >= totalPages}
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Log Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 text-slate-800 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-lg font-bold text-slate-900">Audit Log Details</h3>
              <button onClick={() => setSelectedLog(null)} className="text-slate-400 hover:text-slate-700 text-xl font-bold px-2">×</button>
            </div>

            <div className="space-y-4 text-xs font-mono">
              <div><span className="text-slate-500">User:</span> {selectedLog.user} ({selectedLog.role})</div>
              <div><span className="text-slate-500">Action:</span> {selectedLog.action} on {selectedLog.module}</div>
              <div><span className="text-slate-500">Record:</span> {selectedLog.recordTitle || selectedLog.recordId}</div>

              {selectedLog.oldValue && (
                <div>
                  <div className="text-slate-600 font-bold mb-1">State Before Change:</div>
                  <pre className="bg-slate-50 p-3 rounded-xl border border-slate-200 overflow-x-auto text-[11px] text-slate-800">
                    {selectedLog.oldValue}
                  </pre>
                </div>
              )}

              {selectedLog.newValue && (
                <div>
                  <div className="text-slate-600 font-bold mb-1">State After Change / Data Payload:</div>
                  <pre className="bg-slate-50 p-3 rounded-xl border border-slate-200 overflow-x-auto text-[11px] text-slate-800">
                    {typeof selectedLog.newValue === "string" ? selectedLog.newValue : JSON.stringify(selectedLog.newValue, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs border border-slate-200 shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
