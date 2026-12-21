import React, { useState } from 'react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Button, Card, EmptyState, ErrorState } from '../../components/ui/index.jsx';

export function CartPage() {
  const { cart, removeFromCart, clearCart, formatMoney, t } = useApp();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('khqr_bakong');
  const [orderResult, setOrderResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
        paymentMethod,
        items: cart.map((i) => ({ productId: i.id, quantity: i.quantity })),
      });
      setOrderResult(data.data);
      clearCart();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (orderResult) {
    return (
      <Card className="p-8 max-w-xl mx-auto text-center space-y-3">
        <h2 className="text-2xl font-bold text-emerald-600">Order Placed</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Order Number: <span className="font-mono font-bold">{orderResult.orderNumber}</span>
        </p>
        <p className="text-lg font-semibold">Total: {formatMoney(orderResult.totalUsd)}</p>
        <p className="text-xs text-slate-500">Status: {orderResult.status} · Payment: {orderResult.paymentStatus}</p>
      </Card>
    );
  }

  if (cart.length === 0) return <EmptyState label="Your cart is empty." />;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 p-6 space-y-4">
        <h1 className="text-xl font-bold">{t.cart}</h1>
        {cart.map((item) => (
          <div key={item.id} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <p className="font-medium">{item.name}</p>
              <p className="text-xs text-slate-500">Qty: {item.quantity} × {formatMoney(item.price)}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-semibold">{formatMoney(item.price * item.quantity)}</span>
              <Button variant="outline" onClick={() => removeFromCart(item.id)}>Remove</Button>
            </div>
          </div>
        ))}
      </Card>
      <Card className="p-6">
        <h2 className="text-lg font-bold mb-4">{t.checkout}</h2>
        {error && <div className="mb-3"><ErrorState message={error} /></div>}
        <form onSubmit={handleCheckout} className="space-y-3">
          <input required placeholder="Full Name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          <input required placeholder="Phone (+855...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          <textarea required placeholder="Shipping Address" value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm">
            <option value="khqr_bakong">KHQR / Bakong</option>
            <option value="cod">Cash on Delivery</option>
          </select>
          <div className="pt-2 flex justify-between font-bold">
            <span>Total</span>
            <span>{formatMoney(subtotal)}</span>
          </div>
          <Button type="submit" disabled={submitting} className="w-full">{t.placeOrder}</Button>
        </form>
      </Card>
    </div>
  );
}
