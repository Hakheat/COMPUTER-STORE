import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Shield,
  KeyRound,
  Layers,
  CheckCircle2,
  Plus,
  Search,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

export function RolesPermissionsPage() {
  const { t } = useApp();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const { data: roles = [], isLoading: rolesLoading, error: rolesError } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await apiClient.get('/roles', { params: { limit: 100 } })).data.data,
  });

  const { data: permissions = [], isLoading: permsLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => (await apiClient.get('/permissions', { params: { limit: 200 } })).data.data,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => apiClient.delete(`/roles/${id}`),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['roles'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const modules = useMemo(() => {
    const set = new Set(permissions.map((p) => p.module || p.key.split('.')[0]));
    return [...set].sort();
  }, [permissions]);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        `${r.name} ${r.code}`.toLowerCase().includes(q) ||
        (r.permissions || []).some((k) => k.toLowerCase().includes(q))
    );
  }, [roles, search]);

  const avgPerms = roles.length
    ? Math.round(roles.reduce((s, r) => s + (r.permissions?.length || 0), 0) / roles.length)
    : 0;

  const statCards = [
    { label: 'Total Roles', value: roles.length, sub: 'RBAC access groups', icon: Shield, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Total Permissions', value: permissions.length, sub: 'System permission keys', icon: KeyRound, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400' },
    { label: 'Modules', value: modules.length, sub: 'Protected API modules', icon: Layers, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'Avg Perms / Role', value: avgPerms, sub: 'Assigned across roles', icon: CheckCircle2, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
  ];

  if (rolesLoading || permsLoading) return <LoadingState label={t.loading} />;
  if (rolesError) return <ErrorState message={getApiErrorMessage(rolesError)} />;

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.rolesPermissions || 'Roles & Permissions'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage system RBAC roles and their assigned permissions
          </p>
        </div>
        <Link to="/admin/roles/new">
          <Button>
            <Plus className="h-4 w-4" />
            Create Role
          </Button>
        </Link>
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

      {/* Search Card */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by role name, code, or permission key..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <button
            type="button"
            onClick={() => setSearch('')}
            disabled={!search}
            title="Reset search"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </Card>

      {errorMsg && <ErrorState message={errorMsg} />}

      {/* Clean System Roles Table Card */}
      <Card className="overflow-hidden">
        {filteredRoles.length === 0 ? (
          <EmptyState label="No roles match your search." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3.5">Role Name</th>
                  <th className="px-4 py-3.5">Code</th>
                  <th className="px-4 py-3.5">Permissions</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRoles.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="h-8 w-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <Shield className="h-4 w-4" />
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">{r.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-500">{r.code}</td>
                    <td className="px-4 py-3.5">
                      <Badge tone={(r.permissions || []).length > 0 ? 'blue' : 'slate'}>
                        {(r.permissions || []).length} / {permissions.length}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {r.id !== 'role_super_admin' && (
                        <button
                          onClick={() => deleteMutation.mutate(r.id)}
                          className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg p-1.5 transition"
                          aria-label="Delete role"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
