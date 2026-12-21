import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Button, Card, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

export function RoleCreatePage() {
  const { t } = useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [selectedPerms, setSelectedPerms] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  const { data: permissions = [], isLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => (await apiClient.get('/permissions', { params: { limit: 200 } })).data.data,
  });

  const grouped = useMemo(() => {
    const map = {};
    for (const p of permissions) {
      const mod = p.module || p.key.split('.')[0];
      if (!map[mod]) map[mod] = [];
      map[mod].push(p);
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  const createMutation = useMutation({
    mutationFn: (payload) => apiClient.post('/roles', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roles'] });
      navigate('/admin/roles');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  function togglePerm(key) {
    setSelectedPerms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    createMutation.mutate({
      name: name.trim(),
      code: (code.trim() || name.trim()).toUpperCase().replace(/\s+/g, '_'),
      permissions: selectedPerms,
    });
  }

  if (isLoading) return <LoadingState label={t.loading} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/roles"
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Create Role &amp; Permissions</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Define a new RBAC role and assign allowed module permissions</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/roles">
            <Button type="button" variant="outline">{t.cancel}</Button>
          </Link>
          <Button type="submit" disabled={createMutation.isPending}>
            <Save className="h-4 w-4" />
            {createMutation.isPending ? 'Saving...' : t.save}
          </Button>
        </div>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Role Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Role Name *</label>
            <input required placeholder="e.g. Warehouse Staff" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Role Code *</label>
            <input placeholder="e.g. WAREHOUSE_STAFF" value={code} onChange={(e) => setCode(e.target.value)} className={inputCls} />
          </div>
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Assign Permissions</h2>
            <p className="text-xs text-slate-400">{selectedPerms.length} of {permissions.length} selected</p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setSelectedPerms(permissions.map((p) => p.key))}>
              Select All
            </Button>
            <Button type="button" variant="outline" onClick={() => setSelectedPerms([])}>
              Clear All
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {grouped.map(([mod, perms]) => (
            <div key={mod} className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{mod}</p>
              {perms.map((p) => (
                <label key={p.key} className="flex items-center gap-2.5 text-sm cursor-pointer hover:text-blue-600 transition">
                  <input
                    type="checkbox"
                    checked={selectedPerms.includes(p.key)}
                    onChange={() => togglePerm(p.key)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="font-mono text-xs">{p.key}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
      </Card>
    </form>
  );
}
