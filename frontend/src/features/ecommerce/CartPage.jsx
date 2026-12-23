import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, MapPin, Minus, Package, Plus, QrCode, Trash2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Button, Card, EmptyState, ErrorState } from '../../components/ui/index.jsx';
import { KhqrModal } from '../../components/ui/KhqrModal.jsx';

export function CartPage() {
  const { cart, updateCartQuantity, removeFromCart, clearCart, formatMoney, t } = useApp();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [branchId, setBranchId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('khqr_bakong');
  const [orderResult, setOrderResult] = useState(null);
  const [khqrSession, setKhqrSession] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: branches = [] } = useQuery({
    queryKey: ['public-branches'],
    queryFn: async () => (await apiClient.get('/ecommerce/branches')).data.data || [],
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!branchId && branches.length > 0) {
      setBranchId(branches[0].id);
    }
  }, [branches, branchId]);

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  async function handleCheckout(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await apiClient.post('/ecommerce/checkout', {
        customerName,
        phone,
        shippingAddress,
        branchId: branchId || undefined,
        paymentMethod,
        items: cart.map((i) => ({ productId: i.id, quantity: i.quantity })),
      });
      setOrderResult(data.data);
      if (data.data?.khqr?.qrPayload) {
        setKhqrSession(data.data.khqr);
      }
      clearCart();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (orderResult) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Card className="p-8 max-w-xl mx-auto text-center space-y-4">
          <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto" />
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Order Placed</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Order Number: <span className="font-mono font-bold">{orderResult.orderNumber}</span>
          </p>
          <p className="text-lg font-semibold">Total: {formatMoney(orderResult.totalUsd)}</p>
          <p className="text-xs text-slate-500">
            Status: {orderResult.status} · Payment: {orderResult.paymentStatus}
          </p>

          {orderResult.khqr?.qrPayload && (
            <Button
              type="button"
              onClick={() => setKhqrSession(orderResult.khqr)}
              className="mx-auto inline-flex items-center gap-2 bg-[#E1232E] hover:bg-[#c81d27] text-white"
            >
              <QrCode className="h-4 w-4" />
              Pay with KHQR ({formatMoney(orderResult.totalUsd)})
            </Button>
          )}
        </Card>

        <KhqrModal
          open={Boolean(khqrSession)}
          khqr={khqrSession}
          confirming={false}
          checkEndpoint="/ecommerce/khqr/check"
          confirmLabel="Done"
          onClose={() => setKhqrSession(null)}
          onConfirmed={() => setKhqrSession(null)}
        />
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4 text-center">
        <EmptyState label="Your cart is empty." />
        <Link to="/">
          <Button variant="outline">Browse Products</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
      <Card className="lg:col-span-2 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg sm:text-xl font-bold">{t.cart}</h1>
          <Link to="/" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
            ← Continue Shopping
          </Link>
        </div>
        {cart.map((item) => (
          <div
            key={item.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-slate-100 dark:border-slate-800 pb-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              {item.img ? (
                <img
                  src={item.img}
                  alt={item.name}
                  className="h-14 w-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-slate-800"
                />
              ) : (
                <div className="h-14 w-14 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                  <Package className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white truncate">{item.name}</p>
                <p className="text-xs text-slate-500">
                  {formatMoney(item.price)} each{item.sku ? ` · ${item.sku}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto pl-0 sm:pl-2">
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                  aria-label="Decrease quantity"
                  className="h-8 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-l-lg"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center text-xs font-bold tabular-nums">{item.quantity}</span>
                <button
                  type="button"
                  onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                  aria-label="Increase quantity"
                  className="h-8 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-r-lg"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <span className="font-bold text-sm sm:text-base tabular-nums min-w-[72px] text-right">
                {formatMoney(item.price * item.quantity)}
              </span>

              <button
                type="button"
                onClick={() => removeFromCart(item.id)}
                title="Remove item"
                aria-label="Remove item"
                className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </Card>
      <Card className="p-4 sm:p-6">
        <h2 className="text-lg font-bold mb-4">{t.checkout}</h2>
        {error && <div className="mb-3"><ErrorState message={error} /></div>}
        <form onSubmit={handleCheckout} className="space-y-3">
          <input required placeholder="Full Name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          <input required placeholder="Phone (+855...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          <textarea required placeholder="Shipping Address" value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm resize-none" />
          {branches.length > 0 && (
            <div className="relative">
              <MapPin className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                aria-label="Select branch"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}{b.city ? ` — ${b.city}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm">
            <option value="khqr_bakong">KHQR / Bakong (All Banks)</option>
            <option value="cod">Cash on Delivery</option>
          </select>
          <div className="pt-2 flex justify-between font-bold">
            <span>Total</span>
            <span>{formatMoney(subtotal)}</span>
          </div>
          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Processing...' : paymentMethod === 'khqr_bakong' ? 'Place Order & Show KHQR' : t.placeOrder}
          </Button>
        </form>
      </Card>
    </div>
  );
}
