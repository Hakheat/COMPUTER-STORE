import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Clock,
  Truck,
  CheckCircle2,
  Search,
  RotateCcw,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const PAGE_SIZE = 10;
const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5';

export function TransfersPage() {
  const { t, lang } = useApp();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [sourceWarehouseId, setSourceWarehouseId] = useState('');
  const [destinationWarehouseId, setDestinationWarehouseId] = useState('');
  const [notes, setNotes] = useState('');
  const [transferItems, setTransferItems] = useState([{ productId: '', quantity: 1 }]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: async () => (await apiClient.get('/warehouses', { params: { limit: 100 } })).data.data,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => (await apiClient.get('/branches')).data.data || [],
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products-transfer-picker'],
    queryFn: async () => (await apiClient.get('/products', { params: { limit: 100 } })).data.data || [],
    enabled: modalOpen,
  });

  const { data: transfersRes, isLoading, isFetching, error } = useQuery({
    queryKey: ['transfers', page, PAGE_SIZE, search, warehouseId, statusFilter],
    queryFn: async () =>
      (
        await apiClient.get('/stock-transfers', {
          params: {
            page,
            limit: PAGE_SIZE,
            search: search || undefined,
            warehouseId: warehouseId || undefined,
            status: statusFilter || undefined,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
    staleTime: 25_000,
  });

  const transfers = transfersRes?.data || [];
  const meta = transfersRes?.meta || {};
  const stats = meta.summary || {
    total: transfers.length,
    pending: 0,
    dispatched: 0,
    received: 0,
  };
  const total = Number(meta.total ?? transfers.length);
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

  const bMap = useMemo(
    () => Object.fromEntries(branches.map((b) => [b.id, b.name])),
    [branches]
  );

  const wMap = useMemo(
    () => Object.fromEntries(warehouses.map((w) => [w.id, w.name])),
    [warehouses]
  );

  const warehouseLabel = (w) => {
    if (!w) return '';
    return bMap[w.branchId] || w.name;
  };

  const action = useMutation({
    mutationFn: ({ id, op }) => apiClient.post(`/stock-transfers/${id}/${op}`),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['transfers'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const createTransfer = useMutation({
    mutationFn: (payload) => apiClient.post('/stock-transfers', payload),
    onSuccess: () => {
      setModalError('');
      setErrorMsg('');
      setModalOpen(false);
      setNotes('');
      setTransferItems([{ productId: '', quantity: 1 }]);
      qc.invalidateQueries({ queryKey: ['transfers'] });
    },
    onError: (err) => setModalError(getApiErrorMessage(err)),
  });

  function openNewTransferModal() {
    setModalError('');
    setSourceWarehouseId(warehouses[0]?.id || '');
    setDestinationWarehouseId(warehouses[1]?.id || '');
    setNotes('');
    setTransferItems([{ productId: '', quantity: 1 }]);
    setModalOpen(true);
  }

  function handleSubmitTransfer(e) {
    e.preventDefault();
    setModalError('');
    if (!sourceWarehouseId || !destinationWarehouseId) {
      setModalError('Please select both source and destination branches/warehouses.');
      return;
    }
    if (sourceWarehouseId === destinationWarehouseId) {
      setModalError('Source and destination must be different.');
      return;
    }
    const cleanItems = transferItems
      .filter((i) => i.productId && Number(i.quantity) > 0)
      .map((i) => ({ productId: i.productId, quantity: Number(i.quantity) }));
    if (cleanItems.length === 0) {
      setModalError('Please select at least one product and valid quantity.');
      return;
    }
    createTransfer.mutate({
      sourceWarehouseId,
      destinationWarehouseId,
      items: cleanItems,
      notes: notes.trim() || 'Branch replenishment',
    });
  }

  const hasFilters = Boolean(searchInput || warehouseId || statusFilter);

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setWarehouseId('');
    setStatusFilter('');
    setPage(1);
  }

  const toneByStatus = {
    pending: 'amber',
    approved: 'blue',
    dispatched: 'blue',
    received: 'green',
    rejected: 'red',
  };

  const statCards = [
    { label: 'Total Transfers', value: stats.total, sub: 'All warehouse requests', icon: ArrowLeftRight, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Pending Approval', value: stats.pending, sub: 'Awaiting review', icon: Clock, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'In Transit', value: stats.dispatched, sub: 'Dispatched from source', icon: Truck, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400' },
    { label: 'Received', value: stats.received, sub: 'Completed transfers', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.transfers}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track, approve, dispatch, and receive stock transfers across warehouses
          </p>
        </div>
        <Button onClick={openNewTransferModal}>
          <Plus className="h-4 w-4" />
          {lang === 'km' ? 'ផ្ទេរស្តុកថ្មី' : 'New Transfer'}
        </Button>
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
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by transfer #, warehouse, or note..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={warehouseId}
              onChange={(e) => {
                setWarehouseId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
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
              <option value="approved">Approved</option>
              <option value="dispatched">Dispatched</option>
              <option value="received">Received</option>
              <option value="rejected">Rejected</option>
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

      {/* Transfers Table Card */}
      {!isLoading && !error && (
        <Card className="overflow-hidden">
          {transfers.length === 0 ? (
            <EmptyState label={hasFilters ? 'No transfers match your filters.' : t.noData} />
          ) : (
            <>
              <div className={`overflow-x-auto transition-opacity ${isFetching ? 'opacity-70' : 'opacity-100'}`}>
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3.5">Transfer #</th>
                      <th className="px-4 py-3.5">Route</th>
                      <th className="px-4 py-3.5">Items</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Workflow</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {transfers.map((tr) => {
                      const totalQty = (tr.items || []).reduce((s, i) => s + Number(i.quantity || 0), 0);
                      return (
                        <tr key={tr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-mono font-semibold text-xs text-slate-900 dark:text-white">{tr.transferNumber}</p>
                            {tr.notes && <p className="text-xs text-slate-400">{tr.notes}</p>}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {wMap[tr.sourceWarehouseId] || tr.sourceWarehouseId} → {wMap[tr.destinationWarehouseId] || tr.destinationWarehouseId}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-slate-500">{totalQty} unit(s)</td>
                          <td className="px-4 py-3">
                            <Badge tone={toneByStatus[tr.status] || 'slate'}>{tr.status}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                            {tr.status === 'pending' && (
                              <>
                                <Button variant="outline" onClick={() => action.mutate({ id: tr.id, op: 'approve' })}>Approve</Button>
                                <Button variant="danger" onClick={() => action.mutate({ id: tr.id, op: 'reject' })}>Reject</Button>
                              </>
                            )}
                            {tr.status === 'approved' && (
                              <Button variant="outline" onClick={() => action.mutate({ id: tr.id, op: 'dispatch' })}>Dispatch</Button>
                            )}
                            {tr.status === 'dispatched' && (
                              <Button variant="outline" onClick={() => action.mutate({ id: tr.id, op: 'receive' })}>Receive</Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Show Previous/Next pagination ONLY when there are more than 10 records */}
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

      {/* New Transfer Modal (select Source & Destination Branch / Warehouse) */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
            <Card className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {lang === 'km' ? 'ផ្ទេរស្តុកថ្មី' : 'New Transfer'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {modalError && <div className="mt-3"><ErrorState message={modalError} /></div>}

              <form onSubmit={handleSubmitTransfer} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>
                      {lang === 'km' ? 'ពីសាខា' : 'From Branch'}
                    </label>
                    <select
                      required
                      value={sourceWarehouseId}
                      onChange={(e) => setSourceWarehouseId(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">Select branch</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{warehouseLabel(w)}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelCls}>
                      {lang === 'km' ? 'ទៅសាខា' : 'To Branch'}
                    </label>
                    <select
                      required
                      value={destinationWarehouseId}
                      onChange={(e) => setDestinationWarehouseId(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">Select branch</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id} disabled={w.id === sourceWarehouseId}>
                          {warehouseLabel(w)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className={`${labelCls} mb-0`}>
                      {lang === 'km' ? 'ផលិតផល' : 'Products'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setTransferItems((prev) => [...prev, { productId: '', quantity: 1 }])}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {lang === 'km' ? 'បន្ថែម' : 'Add'}
                    </button>
                  </div>

                  {transferItems.map((item, idx) => (
                    <div
                      key={idx}
                      className={`grid gap-2 items-center ${
                        transferItems.length > 1 ? 'grid-cols-[1fr_84px_36px]' : 'grid-cols-[1fr_84px]'
                      }`}
                    >
                      <select
                        required
                        value={item.productId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTransferItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, productId: val } : row))
                          );
                        }}
                        className="w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      >
                        <option value="">Select product</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        required
                        value={item.quantity}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTransferItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, quantity: val } : row))
                          );
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-2 py-2 text-sm text-center font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                        placeholder="Qty"
                      />
                      {transferItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setTransferItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="h-9 w-9 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center"
                          title="Remove"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <label className={labelCls}>{lang === 'km' ? 'កំណត់ចំណាំ' : 'Note'}</label>
                  <input
                    placeholder={lang === 'km' ? 'ឧ. បន្ថែមស្តុក...' : 'Optional note...'}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createTransfer.isPending}>
                    {createTransfer.isPending ? 'Creating...' : 'Create Transfer'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>,
          document.body
        )}
    </div>
  );
}
