import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  CheckCircle2,
  Clock,
  RotateCcw,
  Search,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

export function PaymentsPage() {
  const { t, formatMoney } = useApp();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data: payments = [], isLoading, error } = useQuery({
    queryKey: ['payments'],
    queryFn: async () => (await apiClient.get('/payments', { params: { limit: 200 } })).data.data,
  });

  const verifyMutation = useMutation({
    mutationFn: (id) => apiClient.post(`/payments/${id}/verify`),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const refundMutation = useMutation({
    mutationFn: (id) => apiClient.post(`/payments/${id}/refund`),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (q && !`${p.reference} ${p.orderId} ${p.method} ${p.mode || ''}`.toLowerCase().includes(q)) return false;
      if (methodFilter && p.method !== methodFilter) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      return true;
    });
  }, [payments, search, methodFilter, statusFilter]);

  const stats = useMemo(() => {
    const verifiedVolume = payments
      .filter((p) => p.status === 'verified')
      .reduce((s, p) => s + Number(p.amountUsd || 0), 0);
    return {
      total: payments.length,
      verifiedVolume,
      pending: payments.filter((p) => p.status === 'pending').length,
      refunded: payments.filter((p) => p.status === 'refunded').length,
    };
  }, [payments]);

  const hasFilters = Boolean(search || methodFilter || statusFilter);

  const methodLabels = {
    khqr_bakong: 'KHQR / Bakong',
    cash_at_store: 'Cash at Store',
    cod: 'Cash on Delivery',
    payment_gateway: 'Payment Gateway',
  };

  const statCards = [
    { label: 'Total Payments', value: stats.total, sub: 'All transactions', icon: Wallet, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Verified Volume', value: formatMoney(stats.verifiedVolume), sub: 'Confirmed revenue', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'Pending Verify', value: stats.pending, sub: 'Awaiting confirmation', icon: Clock, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'Refunded', value: stats.refunded, sub: 'Reversed transactions', icon: RotateCcw, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400' },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.payments || 'Payments'}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Verify KHQR / Bakong &amp; cash transactions and process refunds securely
        </p>
      </div>

      {/* 4 Crisp 3D KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="min-h-[118px] p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</p>
                <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${c.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{c.value}</p>
              <p className="mt-1 text-xs text-slate-400">{c.sub}</p>
            </Card>
          );
        })}
      </div>

      {/* Search & Filter Card */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-6 relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by reference, order ID, or method..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="">All Methods</option>
              <option value="khqr_bakong">KHQR / Bakong</option>
              <option value="cash_at_store">Cash at Store</option>
              <option value="cod">Cash on Delivery</option>
              <option value="payment_gateway">Payment Gateway</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
          <div className="md:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={() => { setSearch(''); setMethodFilter(''); setStatusFilter(''); }}
              disabled={!hasFilters}
              className="w-full md:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {errorMsg && <ErrorState message={errorMsg} />}
      {isLoading && <LoadingState label={t.loading} />}
      {error && <ErrorState message={getApiErrorMessage(error)} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState label={hasFilters ? 'No payments match your filters.' : t.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3.5">Reference</th>
                    <th className="px-4 py-3.5">Order ID</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-4 py-3.5">Amount</th>
                    <th className="px-4 py-3.5">Mode</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3 font-mono font-semibold text-xs text-slate-900 dark:text-white">{p.reference}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.orderId}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{methodLabels[p.method] || p.method}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums">{formatMoney(p.amountUsd)}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">{p.mode || '—'}</td>
                      <td className="px-4 py-3">
                        <Badge tone={p.status === 'verified' ? 'green' : p.status === 'refunded' || p.status === 'failed' ? 'red' : 'amber'}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {p.status === 'pending' && (
                          <Button variant="outline" disabled={verifyMutation.isPending} onClick={() => verifyMutation.mutate(p.id)}>
                            Verify
                          </Button>
                        )}
                        {p.status === 'verified' && (
                          <Button variant="danger" disabled={refundMutation.isPending} onClick={() => refundMutation.mutate(p.id)}>
                            Refund
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
