import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  CheckCircle2,
  Clock,
  RotateCcw,
  Search,
  ChevronLeft,
  ChevronRight,
  QrCode,
  Banknote,
  Truck,
  CreditCard,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const PAGE_SIZE = 10;

export function PaymentsPage() {
  const { t, formatMoney } = useApp();
  const { activeBranchId } = useAuth();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [activeBranchId]);

  const { data: paymentsRes, isLoading, isFetching, error } = useQuery({
    queryKey: ['payments', activeBranchId, page, PAGE_SIZE, search, methodFilter, statusFilter],
    queryFn: async () =>
      (
        await apiClient.get('/payments', {
          params: {
            page,
            limit: PAGE_SIZE,
            search: search || undefined,
            method: methodFilter || undefined,
            status: statusFilter || undefined,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
    staleTime: 25_000,
  });

  const payments = paymentsRes?.data || [];
  const meta = paymentsRes?.meta || {};
  const stats = meta.summary || {
    total: payments.length,
    verifiedVolume: 0,
    pending: 0,
    refunded: 0,
  };
  const total = Number(meta.total ?? payments.length);
  const totalPages = Math.max(1, Number(meta.totalPages ?? Math.ceil(total / PAGE_SIZE)));
  const currentPage = Math.min(page, totalPages);
  const startItem = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(total, currentPage * PAGE_SIZE);

  const pageNumbers = [];
  const maxBtns = 5;
  let pStart = Math.max(1, currentPage - Math.floor(maxBtns / 2));
  const pEnd = Math.min(totalPages, pStart + maxBtns - 1);
  if (pEnd - pStart + 1 < maxBtns) pStart = Math.max(1, pEnd - maxBtns + 1);
  for (let p = pStart; p <= pEnd; p += 1) pageNumbers.push(p);

  const verifyMutation = useMutation({
    mutationFn: (id) => apiClient.post(`/payments/${id}/verify`),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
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
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const hasFilters = Boolean(searchInput || methodFilter || statusFilter);

  const methodMeta = {
    khqr_bakong: {
      label: 'KHQR / Bakong',
      icon: QrCode,
      tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border-rose-200/70 dark:border-rose-800/60',
    },
    cash_at_store: {
      label: 'Cash at Store',
      icon: Banknote,
      tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/60',
    },
    cod: {
      label: 'Cash on Delivery',
      icon: Truck,
      tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 border-amber-200/70 dark:border-amber-800/60',
    },
    payment_gateway: {
      label: 'Payment Gateway',
      icon: CreditCard,
      tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border-blue-200/70 dark:border-blue-800/60',
    },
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
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by reference, order ID, or method..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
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
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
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
              onClick={() => {
                setSearchInput('');
                setSearch('');
                setMethodFilter('');
                setStatusFilter('');
                setPage(1);
              }}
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
          {payments.length === 0 ? (
            <EmptyState label={hasFilters ? 'No payments match your filters.' : t.noData} />
          ) : (
            <>
              <div className={`overflow-x-auto transition-opacity ${isFetching ? 'opacity-70' : 'opacity-100'}`}>
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3.5">Method</th>
                      <th className="px-4 py-3.5">Reference</th>
                      <th className="px-4 py-3.5">Order ID</th>
                      <th className="px-4 py-3.5">Amount</th>
                      <th className="px-4 py-3.5">Mode</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payments.map((p) => {
                      const m = methodMeta[p.method] || {
                        label: p.method || 'Other',
                        icon: Wallet,
                        tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200/70 dark:border-slate-700',
                      };
                      const MethodIcon = m.icon;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-2.5">
                              <span
                                className={`h-8 w-8 rounded-full border flex items-center justify-center shrink-0 ${m.tone}`}
                                title={m.label}
                              >
                                <MethodIcon className="h-4 w-4" />
                              </span>
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {m.label}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-xs text-slate-900 dark:text-white">{p.reference}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.orderId}</td>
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
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Single-Line Centered Pagination Footer (only when > 10 records) */}
              {total > PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-center gap-4 px-4 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    Showing <span className="font-semibold text-slate-900 dark:text-white">{startItem}–{endItem}</span> of{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">{total}</span> records
                  </p>

                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage <= 1 || isFetching}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Previous
                    </button>

                    {pageNumbers.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPage(n)}
                        className={`h-8 min-w-[32px] px-2 rounded-lg text-xs font-bold tabular-nums transition ${
                          n === currentPage
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {n}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={currentPage >= totalPages || isFetching}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
