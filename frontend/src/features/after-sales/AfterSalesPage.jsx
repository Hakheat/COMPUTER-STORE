import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Card, LoadingState } from '../../components/ui/index.jsx';

export function AfterSalesPage() {
  const { t, formatMoney } = useApp();
  const warranties = useQuery({ queryKey: ['warranties'], queryFn: async () => (await apiClient.get('/warranties')).data.data });
  const repairs = useQuery({ queryKey: ['repairs'], queryFn: async () => (await apiClient.get('/repairs')).data.data });

  if (warranties.isLoading || repairs.isLoading) return <LoadingState label={t.loading} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.afterSales}</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="font-semibold">Warranties</h2>
          {(warranties.data || []).map((w) => (
            <div key={w.id} className="flex justify-between items-center text-sm border-b border-slate-100 dark:border-slate-800 pb-2">
              <div>
                <p className="font-mono font-medium">{w.warrantyNumber}</p>
                <p className="text-xs text-slate-500">IMEI/SN: {w.imeiOrSerial} · Exp: {w.expirationDate}</p>
              </div>
              <Badge tone="green">{w.status}</Badge>
            </div>
          ))}
        </Card>
        <Card className="p-5 space-y-3">
          <h2 className="font-semibold">Repair Tickets</h2>
          {(repairs.data || []).map((r) => (
            <div key={r.id} className="flex justify-between items-center text-sm border-b border-slate-100 dark:border-slate-800 pb-2">
              <div>
                <p className="font-mono font-medium">{r.ticketNumber}</p>
                <p className="text-xs text-slate-500">{r.problemDescription} · Est: {formatMoney(r.estimatedCost)}</p>
              </div>
              <Badge tone="amber">{r.status}</Badge>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
