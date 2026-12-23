import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  CheckCircle2,
  Wrench,
  Clock,
  Plus,
  Search,
  RotateCcw,
  AlertCircle,
  X,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const REPAIR_STATUSES = [
  'received',
  'diagnosing',
  'waiting_parts',
  'repairing',
  'completed',
  'delivered',
  'cancelled',
];

const REPAIR_BADGE_TONE = {
  received: 'blue',
  diagnosing: 'amber',
  waiting_parts: 'amber',
  repairing: 'blue',
  completed: 'green',
  delivered: 'green',
  cancelled: 'red',
};

const EMPTY_WARRANTY = {
  customerId: '',
  productId: '',
  imeiOrSerial: '',
  purchaseDate: new Date().toISOString().slice(0, 10),
  months: 12,
};

const EMPTY_REPAIR = {
  customerId: '',
  productId: '',
  imeiOrSerial: '',
  problemDescription: '',
  estimatedCost: '',
};

function isExpired(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr).getTime() < Date.now();
}

export function AfterSalesPage() {
  const { t, formatMoney } = useApp();
  const qc = useQueryClient();

  const [tab, setTab] = useState('all'); // 'all' | 'warranties' | 'repairs'
  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [showWarrantyModal, setShowWarrantyModal] = useState(false);
  const [warrantyForm, setWarrantyForm] = useState(EMPTY_WARRANTY);

  const [showRepairModal, setShowRepairModal] = useState(false);
  const [repairForm, setRepairForm] = useState(EMPTY_REPAIR);

  const [claimTarget, setClaimTarget] = useState(null);
  const [claimIssue, setClaimIssue] = useState('');

  const warrantiesQuery = useQuery({
    queryKey: ['warranties'],
    queryFn: async () => (await apiClient.get('/warranties', { params: { limit: 200 } })).data.data || [],
  });

  const repairsQuery = useQuery({
    queryKey: ['repairs'],
    queryFn: async () => (await apiClient.get('/repairs', { params: { limit: 200 } })).data.data || [],
  });

  const customersQuery = useQuery({
    queryKey: ['customers-lookup'],
    queryFn: async () => (await apiClient.get('/customers', { params: { limit: 200 } })).data.data || [],
    staleTime: 60_000,
  });

  const productsQuery = useQuery({
    queryKey: ['products-lookup'],
    queryFn: async () => (await apiClient.get('/products', { params: { limit: 200 } })).data.data || [],
    staleTime: 60_000,
  });

  const customerMap = useMemo(
    () => new Map((customersQuery.data || []).map((c) => [c.id, c])),
    [customersQuery.data]
  );
  const productMap = useMemo(
    () => new Map((productsQuery.data || []).map((p) => [p.id, p])),
    [productsQuery.data]
  );

  const warranties = warrantiesQuery.data || [];
  const repairs = repairsQuery.data || [];

  const filteredWarranties = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return warranties;
    return warranties.filter((w) => {
      const cust = customerMap.get(w.customerId)?.name || '';
      const prod = productMap.get(w.productId)?.name || '';
      return `${w.warrantyNumber} ${w.imeiOrSerial} ${w.status} ${cust} ${prod}`.toLowerCase().includes(q);
    });
  }, [warranties, search, customerMap, productMap]);

  const filteredRepairs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return repairs;
    return repairs.filter((r) => {
      const cust = customerMap.get(r.customerId)?.name || '';
      const prod = productMap.get(r.productId)?.name || '';
      return `${r.ticketNumber} ${r.imeiOrSerial || ''} ${r.problemDescription} ${r.status} ${cust} ${prod}`
        .toLowerCase()
        .includes(q);
    });
  }, [repairs, search, customerMap, productMap]);

  const createWarrantyMutation = useMutation({
    mutationFn: (payload) => apiClient.post('/warranties', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['warranties'] });
      setShowWarrantyModal(false);
      setWarrantyForm(EMPTY_WARRANTY);
      setErrorMsg('');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const addClaimMutation = useMutation({
    mutationFn: ({ id, issue }) => apiClient.post(`/warranties/${id}/claims`, { issue }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['warranties'] });
      setClaimTarget(null);
      setClaimIssue('');
      setErrorMsg('');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const createRepairMutation = useMutation({
    mutationFn: (payload) => apiClient.post('/repairs', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['repairs'] });
      setShowRepairModal(false);
      setRepairForm(EMPTY_REPAIR);
      setErrorMsg('');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const updateRepairMutation = useMutation({
    mutationFn: ({ id, patch }) => apiClient.patch(`/repairs/${id}`, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['repairs'] });
      setErrorMsg('');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const openNewWarranty = () => {
    setErrorMsg('');
    setWarrantyForm({
      ...EMPTY_WARRANTY,
      customerId: customersQuery.data?.[0]?.id || '',
      productId: productsQuery.data?.[0]?.id || '',
    });
    setShowWarrantyModal(true);
  };

  const openNewRepair = () => {
    setErrorMsg('');
    setRepairForm({
      ...EMPTY_REPAIR,
      customerId: customersQuery.data?.[0]?.id || '',
      productId: productsQuery.data?.[0]?.id || '',
    });
    setShowRepairModal(true);
  };

  const activeWarrantiesCount = warranties.filter((w) => w.status === 'active' && !isExpired(w.expirationDate)).length;
  const openRepairsCount = repairs.filter((r) => !['completed', 'delivered', 'cancelled'].includes(r.status)).length;
  const completedRepairsCount = repairs.filter((r) => ['completed', 'delivered'].includes(r.status)).length;

  const statCards = [
    {
      label: 'Total Warranties',
      value: warranties.length,
      sub: `${warranties.filter((w) => (w.claims || []).length > 0).length} with claims`,
      icon: ShieldCheck,
      tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    },
    {
      label: 'Active Coverage',
      value: activeWarrantiesCount,
      sub: 'Valid & unexpired',
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      label: 'Open Repairs',
      value: openRepairsCount,
      sub: 'In queue or progress',
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    },
    {
      label: 'Completed Repairs',
      value: completedRepairsCount,
      sub: 'Finished & delivered',
      icon: Wrench,
      tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
  ];

  const isLoading = warrantiesQuery.isLoading || repairsQuery.isLoading;
  const queryError = warrantiesQuery.error || repairsQuery.error;

  const customers = customersQuery.data || [];
  const products = productsQuery.data || [];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t.afterSales || 'Warranty & Repairs'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track device warranties, claims, and repair tickets
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={openNewWarranty}>
            <Plus className="h-4 w-4" />
            New Warranty
          </Button>
          <Button onClick={openNewRepair}>
            <Plus className="h-4 w-4" />
            New Repair
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="min-h-[116px] p-5 flex flex-col justify-between">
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

      {/* Search & Tabs */}
      <Card className="p-3.5">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 shrink-0">
            {[
              { id: 'all', label: 'All' },
              { id: 'warranties', label: `Warranties (${warranties.length})` },
              { id: 'repairs', label: `Repairs (${repairs.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 w-full">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search warranty #, ticket #, IMEI/SN, customer..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <button
            type="button"
            onClick={() => setSearch('')}
            disabled={!search}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </Card>

      {errorMsg && !showWarrantyModal && !showRepairModal && !claimTarget && (
        <ErrorState message={errorMsg} />
      )}
      {isLoading && <LoadingState label={t.loading} />}
      {queryError && <ErrorState message={getApiErrorMessage(queryError)} />}

      {!isLoading && !queryError && (
        <div className="space-y-5">
          {/* Warranties Table */}
          {(tab === 'all' || tab === 'warranties') && (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Warranties</h2>
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {filteredWarranties.length}
                  </span>
                </div>
              </div>

              {filteredWarranties.length === 0 ? (
                <div className="p-6">
                  <EmptyState label="No warranties registered yet." />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-3">Warranty #</th>
                        <th className="px-4 py-3">Product / IMEI</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Coverage</th>
                        <th className="px-4 py-3">Claims</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredWarranties.map((w) => {
                        const cust = customerMap.get(w.customerId);
                        const prod = productMap.get(w.productId);
                        const expired = isExpired(w.expirationDate);
                        const claimsCount = Array.isArray(w.claims) ? w.claims.length : 0;
                        const statusTone = expired ? 'red' : w.status === 'claimed' ? 'amber' : 'green';
                        const statusText = expired ? 'expired' : w.status;
                        return (
                          <tr key={w.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="px-4 py-3 font-mono font-semibold text-xs text-slate-900 dark:text-white whitespace-nowrap">
                              {w.warrantyNumber}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[220px]">
                                {prod?.name || w.productId}
                              </p>
                              <p className="font-mono text-[11px] text-slate-400">SN: {w.imeiOrSerial}</p>
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              <p className="font-medium truncate max-w-[160px]">{cust?.name || w.customerId}</p>
                              {cust?.phone && <p className="text-[11px] text-slate-400">{cust.phone}</p>}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                              <span>{w.startDate || w.purchaseDate}</span>
                              <span className="mx-1.5 text-slate-400">→</span>
                              <span className={expired ? 'text-rose-500 font-semibold' : ''}>{w.expirationDate}</span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                                {claimsCount}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <Badge tone={statusTone}>{statusText}</Badge>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setErrorMsg('');
                                  setClaimTarget(w);
                                  setClaimIssue('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                              >
                                <AlertCircle className="h-3 w-3" />
                                Claim
                              </button>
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

          {/* Repair Tickets Table */}
          {(tab === 'all' || tab === 'repairs') && (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-amber-500" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Repair Tickets</h2>
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {filteredRepairs.length}
                  </span>
                </div>
              </div>

              {filteredRepairs.length === 0 ? (
                <div className="p-6">
                  <EmptyState label="No repair tickets yet." />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-3">Ticket #</th>
                        <th className="px-4 py-3">Product / Issue</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Est. Cost</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Update</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredRepairs.map((r) => {
                        const cust = customerMap.get(r.customerId);
                        const prod = productMap.get(r.productId);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="px-4 py-3 font-mono font-semibold text-xs text-slate-900 dark:text-white whitespace-nowrap">
                              {r.ticketNumber}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[240px]">
                                {prod?.name || r.productId}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                                {r.problemDescription}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              <p className="font-medium truncate max-w-[160px]">{cust?.name || r.customerId}</p>
                              {r.imeiOrSerial && (
                                <p className="font-mono text-[11px] text-slate-400">SN: {r.imeiOrSerial}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 font-semibold tabular-nums whitespace-nowrap">
                              {formatMoney(r.finalCost || r.estimatedCost || 0)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge tone={REPAIR_BADGE_TONE[r.status] || 'slate'}>{r.status}</Badge>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <select
                                value={r.status}
                                disabled={updateRepairMutation.isPending}
                                onChange={(e) =>
                                  updateRepairMutation.mutate({ id: r.id, patch: { status: e.target.value } })
                                }
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                              >
                                {REPAIR_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s.replace('_', ' ')}
                                  </option>
                                ))}
                              </select>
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
      )}

      {/* New Warranty Modal */}
      {showWarrantyModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-md" onClick={() => setShowWarrantyModal(false)} />
            <Card className="relative z-10 w-full max-w-md p-5 sm:p-6 shadow-2xl animate-fade-in-up border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">New Warranty</h2>
                <button
                  type="button"
                  onClick={() => setShowWarrantyModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {errorMsg && <div className="mb-3"><ErrorState message={errorMsg} /></div>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createWarrantyMutation.mutate({
                    ...warrantyForm,
                    months: Number(warrantyForm.months) || 12,
                  });
                }}
                className="space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Customer *</label>
                  <select
                    required
                    value={warrantyForm.customerId}
                    onChange={(e) => setWarrantyForm({ ...warrantyForm, customerId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    <option value="">Select customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Product *</label>
                  <select
                    required
                    value={warrantyForm.productId}
                    onChange={(e) => setWarrantyForm({ ...warrantyForm, productId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    <option value="">Select product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">IMEI / SN *</label>
                  <input
                    autoFocus
                    required
                    minLength={3}
                    placeholder="SN-123456"
                    value={warrantyForm.imeiOrSerial}
                    onChange={(e) => setWarrantyForm({ ...warrantyForm, imeiOrSerial: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Date *</label>
                    <input
                      required
                      type="date"
                      value={warrantyForm.purchaseDate}
                      onChange={(e) => setWarrantyForm({ ...warrantyForm, purchaseDate: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Duration</label>
                    <select
                      value={warrantyForm.months}
                      onChange={(e) => setWarrantyForm({ ...warrantyForm, months: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    >
                      {[3, 6, 12, 24, 36].map((m) => (
                        <option key={m} value={m}>
                          {m} mo
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {warrantyForm.purchaseDate && (
                  <div className="flex items-center justify-between rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/50 px-3 py-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Expires</span>
                    <span className="font-mono font-semibold text-blue-700 dark:text-blue-300">
                      {(() => {
                        const d = new Date(warrantyForm.purchaseDate);
                        if (Number.isNaN(d.getTime())) return '—';
                        d.setMonth(d.getMonth() + (Number(warrantyForm.months) || 12));
                        return d.toISOString().slice(0, 10);
                      })()}
                    </span>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setShowWarrantyModal(false)}>
                    {t.cancel}
                  </Button>
                  <Button type="submit" disabled={createWarrantyMutation.isPending}>
                    {createWarrantyMutation.isPending ? 'Saving...' : t.save}
                  </Button>
                </div>
              </form>
            </Card>
          </div>,
          document.body
        )}

      {/* New Repair Modal */}
      {showRepairModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-md" onClick={() => setShowRepairModal(false)} />
            <Card className="relative z-10 w-full max-w-md p-5 sm:p-6 shadow-2xl animate-fade-in-up border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">New Repair</h2>
                <button
                  type="button"
                  onClick={() => setShowRepairModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {errorMsg && <div className="mb-3"><ErrorState message={errorMsg} /></div>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createRepairMutation.mutate({
                    ...repairForm,
                    estimatedCost: Number(repairForm.estimatedCost) || 0,
                  });
                }}
                className="space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Customer *</label>
                  <select
                    required
                    value={repairForm.customerId}
                    onChange={(e) => setRepairForm({ ...repairForm, customerId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    <option value="">Select customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Product *</label>
                  <select
                    required
                    value={repairForm.productId}
                    onChange={(e) => setRepairForm({ ...repairForm, productId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    <option value="">Select product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">IMEI / SN</label>
                    <input
                      placeholder="SN-123456"
                      value={repairForm.imeiOrSerial}
                      onChange={(e) => setRepairForm({ ...repairForm, imeiOrSerial: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Cost ($)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={repairForm.estimatedCost}
                      onChange={(e) => setRepairForm({ ...repairForm, estimatedCost: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Issue *</label>
                  <textarea
                    autoFocus
                    required
                    minLength={3}
                    rows={2}
                    placeholder="Screen cracked..."
                    value={repairForm.problemDescription}
                    onChange={(e) => setRepairForm({ ...repairForm, problemDescription: e.target.value })}
                    className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setShowRepairModal(false)}>
                    {t.cancel}
                  </Button>
                  <Button type="submit" disabled={createRepairMutation.isPending}>
                    {createRepairMutation.isPending ? 'Saving...' : t.save}
                  </Button>
                </div>
              </form>
            </Card>
          </div>,
          document.body
        )}

      {/* Add Warranty Claim Modal */}
      {claimTarget &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-md" onClick={() => setClaimTarget(null)} />
            <Card className="relative z-10 w-full max-w-sm p-5 sm:p-6 shadow-2xl animate-fade-in-up border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Log Claim · {claimTarget.warrantyNumber}
                </h2>
                <button
                  type="button"
                  onClick={() => setClaimTarget(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {errorMsg && <div className="mb-3"><ErrorState message={errorMsg} /></div>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addClaimMutation.mutate({ id: claimTarget.id, issue: claimIssue.trim() });
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Issue *</label>
                  <textarea
                    autoFocus
                    required
                    rows={2}
                    placeholder="Describe warranty issue..."
                    value={claimIssue}
                    onChange={(e) => setClaimIssue(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setClaimTarget(null)}>
                    {t.cancel}
                  </Button>
                  <Button type="submit" disabled={addClaimMutation.isPending}>
                    {addClaimMutation.isPending ? 'Saving...' : 'Submit'}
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
