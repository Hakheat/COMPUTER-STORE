import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Clock,
  Truck,
  CheckCircle2,
  Search,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

export function TransfersPage() {
  const { t } = useApp();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: async () => (await apiClient.get('/warehouses', { params: { limit: 100 } })).data.data,
  });

  const { data: transfers = [], isLoading, error } = useQuery({
    queryKey: ['transfers'],
    queryFn: async () => (await apiClient.get('/stock-transfers', { params: { limit: 200 } })).data.data,
  });

  const wMap = useMemo(
    () => Object.fromEntries(warehouses.map((w) => [w.id, w.name])),
    [warehouses]
  );

  const action = useMutation({
    mutationFn: ({ id, op }) => apiClient.post(`/stock-transfers/${id}/${op}`),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['transfers'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const createDemo = useMutation({
    mutationFn: () =>
      apiClient.post('/stock-transfers', {
        sourceWarehouseId: 'wh_pp_main',
        destinationWarehouseId: 'wh_sr_main',
        items: [{ productId: 'prd_macbook_m3', quantity: 1 }],
        notes: 'Branch replenishment',
      }),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['transfers'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((tr) => {
      if (q) {
        const src = wMap[tr.sourceWarehouseId] || tr.sourceWarehouseId;
        const dst = wMap[tr.destinationWarehouseId] || tr.destinationWarehouseId;
        const hay = `${tr.transferNumber} ${src} ${dst} ${tr.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (
        warehouseId &&
        tr.sourceWarehouseId !== warehouseId &&
        tr.destinationWarehouseId !== warehouseId
      ) {
        return false;
      }
      if (statusFilter && tr.status !== statusFilter) return false;
      return true;
    });
  }, [transfers, search, warehouseId, statusFilter, wMap]);

  const stats = useMemo(
    () => ({
      total: transfers.length,
      pending: transfers.filter((tr) => tr.status === 'pending').length,
      dispatched: transfers.filter((tr) => tr.status === 'dispatched').length,
      received: transfers.filter((tr) => tr.status === 'received').length,
    }),
    [transfers]
  );

  const hasFilters = Boolean(search || warehouseId || statusFilter);

  function resetFilters() {
    setSearch('');
    setWarehouseId('');
    setStatusFilter('');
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
        <Button onClick={() => createDemo.mutate()} disabled={createDemo.isPending}>
          <Plus className="h-4 w-4" />
          New Transfer (PP → SR)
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
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by transfer #, warehouse, or note..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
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
              onChange={(e) => setStatusFilter(e.target.value)}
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
          {filtered.length === 0 ? (
            <EmptyState label={hasFilters ? 'No transfers match your filters.' : t.noData} />
          ) : (
            <div className="overflow-x-auto">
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
                  {filtered.map((tr) => {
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
          )}
        </Card>
      )}
    </div>
  );
}
