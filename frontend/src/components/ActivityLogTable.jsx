import React from 'react';

export default function ActivityLogTable({ logs, loading }) {
  if (loading) {
    return (
      <div className="flex flex-col gap-sm">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 bg-surface-container-high/30 rounded animate-pulse"></div>
        ))}
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <p className="text-center font-label-mono text-code-sm text-on-surface-variant/40 py-md">
        No security logs compiled.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left font-label-mono text-xs border-collapse">
        <thead>
          <tr className="border-b border-outline-variant/20 text-on-surface-variant/70 uppercase text-[10px] tracking-wider">
            <th className="pb-sm">Timestamp</th>
            <th className="pb-sm">Action Type</th>
            <th className="pb-sm">IP Node</th>
            <th className="pb-sm text-right">Payload Agency</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/10">
          {logs.map((log) => (
            <tr key={log._id} className="hover:bg-surface-variant/25 transition-all">
              <td className="py-md text-primary-fixed">{new Date(log.timestamp).toLocaleString()}</td>
              <td className="py-md font-bold uppercase">{log.action}</td>
              <td className="py-md text-on-surface-variant">{log.ipAddress}</td>
              <td className="py-md text-right text-outline truncate max-w-[150px]" title={log.userAgent}>
                {log.userAgent}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
