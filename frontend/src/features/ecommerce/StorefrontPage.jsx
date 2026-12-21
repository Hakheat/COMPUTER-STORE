import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShoppingCart, Search } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

export function StorefrontPage() {
  const { t, lang, formatMoney, addToCart } = useApp();
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';
  const urlCategory = searchParams.get('categoryId') || '';
  const [search, setSearch] = useState(urlSearch);

  useEffect(() => {
    setSearch(urlSearch);
  }, [urlSearch]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['catalog', search, urlCategory],
    queryFn: async () => {
      const res = await apiClient.get('/ecommerce/catalog', {
        params: {
          search: search || undefined,
          categoryId: urlCategory || undefined,
          limit: 24,
        },
      });
      return res.data.data;
    },
  });

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-700 text-white p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Enterprise Electronics Store</h1>
          <p className="mt-2 text-blue-100 max-w-xl text-sm">
            Laptops, smartphones, monitors, and genuine accessories with warranty coverage and KHQR / Bakong checkout.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.search}
            className="w-full rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
      </div>

      {isLoading && <LoadingState label={t.loading} />}
      {error && <ErrorState message={getApiErrorMessage(error)} />}
      {!isLoading && !error && (!data || data.length === 0) && <EmptyState label={t.noData} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {(data || []).map((product) => (
          <Card key={product.id} className="overflow-hidden flex flex-col">
            <div className="aspect-video bg-slate-100 dark:bg-slate-800 overflow-hidden">
              {product.images?.[0] ? (
                <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">No image</div>
              )}
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  {lang === 'km' && product.nameKm ? product.nameKm : product.name}
                </h2>
                <Badge tone={product.inStock ? 'green' : 'red'}>
                  {product.inStock ? `${product.availableStock} in stock` : 'Out'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">{product.sku} · {product.warrantyMonths}m warranty</p>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 line-clamp-2 flex-1">{product.description}</p>
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-lg font-bold text-slate-900 dark:text-white">{formatMoney(product.price)}</span>
                  {product.originalPrice > product.price && (
                    <span className="ml-2 text-xs line-through text-slate-400">{formatMoney(product.originalPrice)}</span>
                  )}
                </div>
                <Button disabled={!product.inStock} onClick={() => addToCart(product)}>
                  <ShoppingCart className="h-4 w-4" />
                  {t.addToCart}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
