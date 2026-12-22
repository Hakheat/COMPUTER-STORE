import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Package,
  Plus,
  Minus,
  Trash2,
  Banknote,
  QrCode,
  CheckCircle2,
  ShoppingBag,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState } from '../../components/ui/index.jsx';
import { KhqrModal } from '../../components/ui/KhqrModal.jsx';

function PosGridSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-2.5 animate-fade-in-up">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
        <div key={i} className="card-3d-static rounded-xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="skeleton aspect-square w-full" />
          <div className="p-2.5 space-y-1.5">
            <div className="skeleton h-3 w-3/4 rounded" />
            <div className="skeleton h-2 w-1/2 rounded" />
            <div className="flex items-center justify-between pt-0.5">
              <div className="skeleton h-3.5 w-12 rounded" />
              <div className="skeleton h-5 w-5 rounded-md" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const PAYMENT_OPTIONS = [
  { id: 'cash_at_store', label: 'Cash', icon: Banknote },
  { id: 'khqr_bakong', label: 'KHQR', icon: QrCode },
];

const KHR_RATE = Number(import.meta.env.VITE_KHR_EXCHANGE_RATE || 4100);

export function PosPage() {
  const { formatMoney, lang, t } = useApp();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash_at_store');
  const [basket, setBasket] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [khqrSession, setKhqrSession] = useState(null);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiClient.get('/categories', { params: { limit: 100 } })).data.data,
  });

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['pos-products', search, categoryId],
    queryFn: async () =>
      (
        await apiClient.get('/products', {
          params: {
            search: search || undefined,
            categoryId: categoryId || undefined,
            status: 'active',
            limit: 100,
          },
        })
      ).data.data,
  });

  function addItem(p) {
    if (p.availableStock <= 0) return;
    setReceipt(null);
    setError('');
    setBasket((prev) => {
      const ex = prev.find((i) => i.id === p.id);
      if (ex) {
        if (ex.quantity >= p.availableStock) return prev;
        return prev.map((i) => (i.id === p.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { ...p, quantity: 1 }];
    });
  }

  function updateQty(id, delta) {
    setBasket((prev) =>
      prev
        .map((i) => {
          if (i.id !== id) return i;
          const nextQty = i.quantity + delta;
          if (nextQty > i.availableStock) return i;
          return { ...i, quantity: nextQty };
        })
        .filter((i) => i.quantity > 0)
    );
  }

  function removeItem(id) {
    setBasket((prev) => prev.filter((i) => i.id !== id));
  }

  const totalUsd = useMemo(
    () => basket.reduce((s, i) => s + Number(i.effectivePrice || 0) * i.quantity, 0),
    [basket]
  );
  const totalItems = useMemo(
    () => basket.reduce((s, i) => s + i.quantity, 0),
    [basket]
  );

  async function finalizeSale() {
    if (basket.length === 0) return;
    setError('');
    setSubmitting(true);
    try {
      const { data: res } = await apiClient.post('/pos/sync-sale', {
        externalTransactionId: khqrSession?.reference || `POS-UI-${Date.now()}`,
        branchId: 'br_pp_hq',
        warehouseId: 'wh_pp_main',
        items: basket.map((i) => ({ productId: i.id, quantity: i.quantity })),
        paymentMethod,
      });
      setReceipt(res.data);
      setKhqrSession(null);
      setBasket([]);
      qc.invalidateQueries({ queryKey: ['pos-products'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function completeSale() {
    if (basket.length === 0) return;
    if (paymentMethod === 'khqr_bakong') {
      if (totalUsd <= 0) {
        setError('Total amount must be greater than $0.00 to generate KHQR.');
        return;
      }
      setError('');
      setGeneratingQr(true);
      try {
        const { data: res } = await apiClient.post('/payments/khqr/generate', {
          amountUsd: totalUsd,
          orderNumber: `POS-${Date.now().toString().slice(-6)}`,
        });
        setKhqrSession(res.data);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setGeneratingQr(false);
      }
      return;
    }
    await finalizeSale();
  }

  return (
    <div className="space-y-5 animate-fade-in-up">
      {error && <ErrorState message={error} />}

      {receipt && (
        <Card className="p-4 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>
              Sale Completed: <strong className="font-mono">{receipt.orderNumber}</strong> ·{' '}
              <strong>{formatMoney(receipt.totalUsd)}</strong> ({receipt.paymentMethod})
            </span>
          </div>
          <Button variant="outline" onClick={() => setReceipt(null)}>New Sale</Button>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Search, Categories & Product Grid */}
        <div className="xl:col-span-8 space-y-4">
          <Card className="p-2.5 flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl">
            <div className="relative sm:w-64 lg:w-72 shrink-0">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, SKU, barcode..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                onClick={() => setCategoryId('')}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  categoryId === ''
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    categoryId === c.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {lang === 'km' && c.nameKm ? c.nameKm : c.name}
                </button>
              ))}
            </div>
          </Card>

          {isLoading ? (
            <PosGridSkeleton />
          ) : products.length === 0 ? (
            <Card><EmptyState label="No products found matching your search." /></Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-2.5 animate-fade-in-up">
              {products.map((p) => {
                const out = p.availableStock <= 0;
                const inCart = basket.find((i) => i.id === p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={out}
                    onClick={() => addItem(p)}
                    className={`text-left group ${out ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <Card className="overflow-hidden h-full flex flex-col rounded-xl">
                      <div className="relative aspect-square bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        {p.images?.[0] ? (
                          <img
                            src={p.images[0]}
                            alt={p.name}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400">
                            <Package className="h-6 w-6 opacity-50" />
                          </div>
                        )}
                        <div className="absolute top-1.5 right-1.5">
                          <Badge tone={out ? 'red' : p.availableStock <= (p.lowStockThreshold ?? 5) ? 'amber' : 'green'}>
                            {out ? 'Out' : p.availableStock}
                          </Badge>
                        </div>
                        {inCart && (
                          <div className="absolute top-1.5 left-1.5 h-5 min-w-[20px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shadow">
                            {inCart.quantity}
                          </div>
                        )}
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="font-semibold text-[11px] leading-tight text-slate-900 dark:text-white line-clamp-1">
                            {lang === 'km' && p.nameKm ? p.nameKm : p.name}
                          </p>
                          <p className="text-[9px] font-mono text-slate-400 mt-0.5 truncate">{p.sku}</p>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                            {formatMoney(p.effectivePrice)}
                          </span>
                          <span className="h-5 w-5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                            <Plus className="h-3 w-3" />
                          </span>
                        </div>
                      </div>
                    </Card>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Current Ticket / Cart Panel */}
        <div className="xl:col-span-4 xl:sticky xl:top-20">
          <Card className="p-5 flex flex-col min-h-[540px] xl:h-[calc(100vh-7rem)]">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-blue-600" />
                <h2 className="font-bold text-slate-900 dark:text-white">Current Order</h2>
                <Badge tone="blue">{totalItems}</Badge>
              </div>
              {basket.length > 0 && (
                <button
                  onClick={() => setBasket([])}
                  className="text-xs font-medium text-rose-500 hover:text-rose-600"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {basket.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Tap any product to add it to the ticket.
                </div>
              ) : (
                basket.map((i) => (
                  <div key={i.id} className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-2.5">
                    {i.images?.[0] ? (
                      <img src={i.images[0]} alt={i.name} className="h-11 w-11 rounded-lg object-cover shrink-0" />
                    ) : (
                      <div className="h-11 w-11 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                        <Package className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{i.name}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">{formatMoney(i.effectivePrice)} each</p>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <button onClick={() => updateQty(i.id, -1)} className="h-6 w-6 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700">
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">{i.quantity}</span>
                        <button onClick={() => updateQty(i.id, 1)} className="h-6 w-6 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700">
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1.5">
                      <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatMoney(i.effectivePrice * i.quantity)}
                      </p>
                      <button onClick={() => removeItem(i.id)} className="text-rose-500 hover:text-rose-600 p-1">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Payment Method */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_OPTIONS.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-xs font-medium transition ${
                      paymentMethod === id
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-1 text-sm pt-1">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span className="tabular-nums">{formatMoney(totalUsd)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>KHR Equivalent</span>
                  <span className="tabular-nums">{Math.round(totalUsd * KHR_RATE).toLocaleString()} ៛</span>
                </div>
              </div>

              <Button
                disabled={basket.length === 0 || submitting || generatingQr}
                onClick={completeSale}
                className="w-full py-2.5 text-sm font-semibold"
              >
                {generatingQr
                  ? 'Generating KHQR...'
                  : submitting
                  ? 'Processing...'
                  : paymentMethod === 'khqr_bakong'
                  ? `Generate KHQR (${formatMoney(totalUsd)})`
                  : `Complete ${PAYMENT_OPTIONS.find((p) => p.id === paymentMethod)?.label} Sale`}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <KhqrModal
        open={Boolean(khqrSession)}
        khqr={khqrSession}
        confirming={submitting}
        onClose={() => setKhqrSession(null)}
        onConfirmed={finalizeSale}
      />
    </div>
  );
}
