import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShoppingBag,
  DollarSign,
  Clock,
  CheckCircle2,
  Search,
  RotateCcw,
  Globe,
  Store,
  Send,
  Eye,
  Printer,
  Ban,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const PAGE_SIZE = 10;

const CHANNEL_META = {
  ecommerce: {
    label: 'Website',
    icon: Globe,
    avatarCls: 'bg-blue-100 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400',
  },
  pos: {
    label: 'POS',
    icon: Store,
    avatarCls: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400',
  },
  telegram: {
    label: 'Telegram Bot',
    icon: Send,
    avatarCls: 'bg-sky-100 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400',
  },
};

const NEXT_ACTION = {
  pending: { status: 'confirmed', label: 'Confirm' },
  confirmed: { status: 'processing', label: 'Process' },
  processing: { status: 'packed', label: 'Pack' },
  packed: { status: 'shipped', label: 'Ship' },
  shipped: { status: 'delivered', label: 'Deliver' },
};

export function OrdersPage() {
  const { t, formatMoney } = useApp();
  const { activeBranchId } = useAuth();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [detailOrder, setDetailOrder] = useState(null);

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

  const { data: ordersRes, isLoading, isFetching, error } = useQuery({
    queryKey: ['orders', activeBranchId, page, PAGE_SIZE, search, channel, statusFilter],
    queryFn: async () =>
      (
        await apiClient.get('/orders', {
          params: {
            page,
            limit: PAGE_SIZE,
            search: search || undefined,
            channel: channel || undefined,
            status: statusFilter || undefined,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
    staleTime: 25_000,
  });

  const orders = ordersRes?.data || [];
  const meta = ordersRes?.meta || {};
  const stats = meta.summary || {
    total: orders.length,
    onlineCount: orders.filter((o) => o.channel === 'ecommerce').length,
    posCount: orders.filter((o) => o.channel === 'pos').length,
    revenue: 0,
    inProgress: 0,
    delivered: 0,
  };
  const total = Number(meta.total ?? orders.length);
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

  const updateStatus = useMutation({
    mutationFn: ({ id, status }) => apiClient.patch(`/orders/${id}/status`, { status }),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const deleteOrder = useMutation({
    mutationFn: (id) => apiClient.delete(`/orders/${id}`),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const hasFilters = Boolean(searchInput || channel || statusFilter);

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setChannel('');
    setStatusFilter('');
    setPage(1);
  }

  const toneByStatus = {
    pending: 'amber',
    confirmed: 'blue',
    processing: 'blue',
    packed: 'blue',
    shipped: 'blue',
    delivered: 'green',
    cancelled: 'red',
    refunded: 'red',
  };

  const statCards = [
    { label: 'Total Orders', value: stats.total, sub: `${stats.onlineCount || 0} online · ${stats.posCount || 0} POS`, icon: ShoppingBag, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Total Revenue', value: formatMoney(stats.revenue), sub: 'Verified & active orders', icon: DollarSign, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'In Progress', value: stats.inProgress ?? stats.pending ?? 0, sub: 'Pending to shipped', icon: Clock, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'Delivered', value: stats.delivered, sub: 'Completed orders', icon: CheckCircle2, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400' },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.orders}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Manage online &amp; POS orders and fulfillment status workflow
        </p>
      </div>

      {/* 4 Crisp 3D KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="min-h-[118px] p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
                <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{card.value}</p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{card.sub}</p>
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
              placeholder="Search by order # or item name..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={channel}
              onChange={(e) => {
                setChannel(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Channels</option>
              <option value="ecommerce">Website</option>
              <option value="pos">POS</option>
              <option value="telegram">Telegram Bot</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="processing">Processing</option>
              <option value="packed">Packed</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          <div className="md:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
              title="Reset filters"
              className="w-full md:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {errorMsg && <ErrorState message={errorMsg} />}
      {isLoading && <LoadingState label={t.loading} />}
      {error && <ErrorState message={getApiErrorMessage(error)} />}

      {/* Orders Table Card */}
      {!isLoading && !error && (
        <Card className="overflow-hidden">
          {orders.length === 0 ? (
            <EmptyState label={hasFilters ? 'No orders match your filters.' : t.noData} />
          ) : (
            <>
              <div className={`overflow-x-auto transition-opacity ${isFetching ? 'opacity-70' : 'opacity-100'}`}>
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3.5">Channel</th>
                      <th className="px-4 py-3.5">Order #</th>
                      <th className="px-4 py-3.5">Items</th>
                      <th className="px-4 py-3.5">Total</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {orders.map((o) => {
                    const next = NEXT_ACTION[o.status];
                    const qty = (o.items || []).reduce((s, i) => s + Number(i.quantity || 0), 0);
                    return (
                      <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="px-4 py-3">
                          {(() => {
                            const meta = CHANNEL_META[o.channel] || CHANNEL_META.ecommerce;
                            const ChannelIcon = meta.icon;
                            return (
                              <div className="inline-flex items-center gap-2.5">
                                <span className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${meta.avatarCls}`}>
                                  <ChannelIcon className="h-4 w-4" />
                                </span>
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{meta.label}</span>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-xs text-slate-900 dark:text-white">{o.orderNumber}</td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">{qty} item(s)</td>
                        <td className="px-4 py-3 font-semibold tabular-nums">{formatMoney(o.totalUsd)}</td>
                        <td className="px-4 py-3">
                          <Badge tone={toneByStatus[o.status] || 'slate'}>{o.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            {next && (
                              <Button
                                variant="outline"
                                className="px-2.5 py-1 text-xs mr-1"
                                disabled={updateStatus.isPending}
                                onClick={() => updateStatus.mutate({ id: o.id, status: next.status })}
                              >
                                {next.label}
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDetailOrder(o)}
                              title="View Details"
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition"
                              aria-label="View details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => window.print()}
                              title="Print Receipt"
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition"
                              aria-label="Print receipt"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                            {['pending', 'confirmed', 'processing'].includes(o.status) && (
                              <button
                                type="button"
                                onClick={() => updateStatus.mutate({ id: o.id, status: 'cancelled' })}
                                title="Cancel Order"
                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50 transition"
                                aria-label="Cancel order"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteOrder.mutate(o.id)}
                              disabled={deleteOrder.isPending}
                              title="Delete Order"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 transition"
                              aria-label="Delete order"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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

      {/* Full-Screen Blurred Order Details Modal */}
      {detailOrder &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-slate-900/55 backdrop-blur-md"
              onClick={() => setDetailOrder(null)}
              aria-hidden="true"
            />
            <Card className="relative z-10 w-full max-w-xl p-6 animate-fade-in-up shadow-2xl space-y-4">
              <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-bold font-mono text-slate-900 dark:text-white">{detailOrder.orderNumber}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Channel: {CHANNEL_META[detailOrder.channel]?.label || detailOrder.channel} · Status: {detailOrder.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailOrder(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-slate-500">Order Items</p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800">
                  {(detailOrder.items || []).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">{item.name}</p>
                        <p className="text-xs text-slate-400">{item.quantity} × {formatMoney(item.unitPrice)}</p>
                      </div>
                      <span className="font-semibold tabular-nums">{formatMoney(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-sm text-slate-500">Total</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{formatMoney(detailOrder.totalUsd)}</span>
              </div>

              {detailOrder.shippingAddress && (
                <p className="text-xs text-slate-500">Shipping: <span className="text-slate-700 dark:text-slate-200">{detailOrder.shippingAddress}</span></p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Print
                </Button>
                <Button onClick={() => setDetailOrder(null)}>Close</Button>
              </div>
            </Card>
          </div>,
          document.body
        )}
    </div>
  );
}
