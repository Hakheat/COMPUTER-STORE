import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Edit3,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5';

const EMPTY_BRANCH_FORM = {
  code: '',
  name: '',
  phone: '',
  address: '',
  status: 'active',
  catalogMode: 'shared',
  revenueMode: 'separate',
  createManager: true,
  managerName: '',
  managerEmail: '',
  managerPassword: '',
};

const EMPTY_MANAGER_FORM = {
  name: '',
  email: '',
  password: '',
  phone: '',
};

export function BranchesPage() {
  const { isSuperAdmin, setActiveBranchId, activeBranchId } = useAuth();
  const { t, lang } = useApp();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [errorMsg, setErrorMsg] = useState('');
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [form, setForm] = useState(EMPTY_BRANCH_FORM);

  const [managerBranch, setManagerBranch] = useState(null);
  const [managerForm, setManagerForm] = useState(EMPTY_MANAGER_FORM);

  const { data: branches = [], isLoading, error } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => (await apiClient.get('/branches')).data.data || [],
  });

  const stats = useMemo(() => {
    const total = branches.length;
    const active = branches.filter((b) => b.status !== 'inactive').length;
    const totalManagers = branches.reduce((s, b) => s + (Array.isArray(b.managers) ? b.managers.length : 0), 0);
    return { total, active, totalManagers };
  }, [branches]);

  const saveBranchMutation = useMutation({
    mutationFn: (payload) =>
      editingBranch ? apiClient.patch(`/branches/${editingBranch.id}`, payload) : apiClient.post('/branches', payload),
    onSuccess: () => {
      setErrorMsg('');
      setBranchModalOpen(false);
      setEditingBranch(null);
      setForm(EMPTY_BRANCH_FORM);
      qc.invalidateQueries({ queryKey: ['branches'] });
      qc.invalidateQueries({ queryKey: ['warehouses'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const addManagerMutation = useMutation({
    mutationFn: ({ branchId, payload }) => apiClient.post(`/branches/${branchId}/managers`, payload),
    onSuccess: () => {
      setErrorMsg('');
      setManagerBranch(null);
      setManagerForm(EMPTY_MANAGER_FORM);
      qc.invalidateQueries({ queryKey: ['branches'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const deleteBranchMutation = useMutation({
    mutationFn: (id) => apiClient.delete(`/branches/${id}`),
    onSuccess: (_res, deletedId) => {
      if (activeBranchId === deletedId) setActiveBranchId('');
      qc.invalidateQueries({ queryKey: ['branches'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  function openCreate() {
    setErrorMsg('');
    setEditingBranch(null);
    setForm(EMPTY_BRANCH_FORM);
    setBranchModalOpen(true);
  }

  function openEdit(branch) {
    setErrorMsg('');
    setEditingBranch(branch);
    setForm({
      code: branch.code || '',
      name: branch.name || '',
      phone: branch.phone || '',
      address: branch.address || '',
      status: branch.status || 'active',
      catalogMode: branch.catalogMode || 'shared',
      revenueMode: branch.revenueMode || 'separate',
      createManager: false,
      managerName: '',
      managerEmail: '',
      managerPassword: '',
    });
    setBranchModalOpen(true);
  }

  function handleSaveBranch(e) {
    e.preventDefault();
    setErrorMsg('');
    if (editingBranch) {
      saveBranchMutation.mutate({
        code: form.code.trim(),
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        status: form.status,
        catalogMode: form.catalogMode,
        revenueMode: form.revenueMode,
      });
    } else {
      saveBranchMutation.mutate({
        code: form.code.trim(),
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        status: form.status,
        catalogMode: form.catalogMode,
        revenueMode: form.revenueMode,
        managerName: form.createManager ? form.managerName.trim() : '',
        managerEmail: form.createManager ? form.managerEmail.trim() : '',
        managerPassword: form.createManager ? form.managerPassword : '',
      });
    }
  }

  function handleAddManager(e) {
    e.preventDefault();
    if (!managerBranch) return;
    setErrorMsg('');
    addManagerMutation.mutate({
      branchId: managerBranch.id,
      payload: {
        name: managerForm.name.trim(),
        email: managerForm.email.trim(),
        password: managerForm.password,
        phone: managerForm.phone.trim(),
      },
    });
  }

  function switchToBranch(branchId) {
    setActiveBranchId(branchId);
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    qc.invalidateQueries({ queryKey: ['inventory'] });
    qc.invalidateQueries({ queryKey: ['orders'] });
    qc.invalidateQueries({ queryKey: ['products'] });
    qc.invalidateQueries({ queryKey: ['reports'] });
    qc.invalidateQueries({ queryKey: ['analytics'] });
    qc.invalidateQueries({ queryKey: ['payments'] });
    navigate('/admin');
  }

  const statCards = [
    { label: lang === 'km' ? 'សាខាសរុប' : 'Total Branches', value: stats.total, icon: Building2, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: lang === 'km' ? 'សាខាកំពុងដំណើរការ' : 'Active Branches', value: stats.active, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: lang === 'km' ? 'អ្នកគ្រប់គ្រងសាខា' : 'Assigned Managers', value: stats.totalManagers, icon: Users, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400' },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="h-6 w-6 text-blue-600" />
            {lang === 'km' ? 'គ្រប់គ្រងសាខា (Branch Management)' : 'Branch Management'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'km'
              ? 'បង្កើតសាខាថ្មី, កំណត់គណនី Email/Password អ្នកគ្រប់គ្រង និងមើលទិន្នន័យតាមសាខា'
              : 'Create branches, assign manager accounts (Email & Password), and switch active branch scope'}
          </p>
        </div>

        {isSuperAdmin && (
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            {lang === 'km' ? 'បង្កើតសាខាថ្មី' : 'Add Branch'}
          </Button>
        )}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{c.value}</p>
              </div>
              <span className={`h-10 w-10 rounded-xl flex items-center justify-center ${c.tone}`}>
                <Icon className="h-5 w-5" />
              </span>
            </Card>
          );
        })}
      </div>

      {errorMsg && !branchModalOpen && !managerBranch && <ErrorState message={errorMsg} />}
      {isLoading && <LoadingState label={t.loading} />}
      {error && <ErrorState message={getApiErrorMessage(error)} />}

      {/* Branch Cards Grid */}
      {!isLoading && !error && (
        branches.length === 0 ? (
          <Card className="p-8">
            <EmptyState label="No branches found." />
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {branches.map((branch) => {
              const isActiveScope = activeBranchId === branch.id;
              return (
                <Card
                  key={branch.id}
                  className={`p-5 flex flex-col gap-4 transition ${
                    isActiveScope ? 'ring-2 ring-blue-500/40 border-blue-400 dark:border-blue-600' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200">
                          {branch.code}
                        </span>
                        <Badge tone={branch.status === 'inactive' ? 'slate' : 'green'}>
                          {branch.status || 'active'}
                        </Badge>
                        <Badge tone={branch.catalogMode === 'separate' ? 'amber' : 'blue'}>
                          {branch.catalogMode === 'separate'
                            ? lang === 'km' ? 'Products ដាច់ដោយឡែក' : 'Separate Products'
                            : lang === 'km' ? 'Products រួម' : 'Shared Products'}
                        </Badge>
                        <Badge tone={branch.revenueMode === 'shared' ? 'green' : 'slate'}>
                          {branch.revenueMode === 'shared'
                            ? lang === 'km' ? 'Revenue រួម' : 'Shared Revenue'
                            : lang === 'km' ? 'Revenue ដាច់ដោយឡែក' : 'Separate Revenue'}
                        </Badge>
                        {isActiveScope && (
                          <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            Active
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white truncate">
                        {branch.name}
                      </h2>
                    </div>

                    {isSuperAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(branch)}
                          title="Edit branch"
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBranchMutation.mutate(branch.id)}
                          title="Delete branch"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {branch.address && (
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{branch.address}</span>
                      </p>
                    )}
                    {branch.phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{branch.phone}</span>
                      </p>
                    )}
                    <p className="flex items-center gap-2">
                      <Warehouse className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{branch.warehouseCount || 0} warehouse(s)</span>
                    </p>
                  </div>

                  {/* Assigned Managers */}
                  <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Managers / Staff ({branch.managers?.length || 0})
                      </span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg('');
                            setManagerForm(EMPTY_MANAGER_FORM);
                            setManagerBranch(branch);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <UserPlus className="h-3 w-3" />
                          Add Manager
                        </button>
                      )}
                    </div>

                    {branch.managers && branch.managers.length > 0 ? (
                      <div className="space-y-1.5">
                        {branch.managers.map((m) => (
                          <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{m.name}</span>
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 truncate">
                              <Mail className="h-3 w-3 shrink-0" />
                              {m.email}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">No manager assigned yet.</p>
                    )}
                  </div>

                  <div className="mt-auto pt-1 flex justify-end">
                    <Button
                      type="button"
                      variant={isActiveScope ? 'outline' : 'primary'}
                      onClick={() => switchToBranch(branch.id)}
                      className="text-xs"
                    >
                      {isActiveScope ? 'Viewing This Branch' : 'Open Branch Dashboard'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* Create / Edit Branch Modal */}
      {branchModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm" onClick={() => setBranchModalOpen(false)} />
            <Card className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editingBranch ? 'Edit Branch' : 'Create New Branch'}
                </h2>
                <button
                  type="button"
                  onClick={() => setBranchModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {errorMsg && <div className="mt-3"><ErrorState message={errorMsg} /></div>}

              <form onSubmit={handleSaveBranch} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Branch Code *</label>
                    <input
                      required
                      placeholder="e.g. BT-01"
                      value={form.code}
                      onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Branch Name *</label>
                  <input
                    required
                    placeholder="e.g. Battambang Branch"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Phone</label>
                    <input
                      placeholder="+855 ..."
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Address</label>
                    <input
                      placeholder="Street, City"
                      value={form.address}
                      onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>
                      {lang === 'km' ? 'របៀបប្រើ Products' : 'Product Catalog Mode'}
                    </label>
                    <select
                      value={form.catalogMode}
                      onChange={(e) => setForm((p) => ({ ...p, catalogMode: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="shared">
                        {lang === 'km' ? 'Shared (ប្រើរួម)' : 'Shared Products'}
                      </option>
                      <option value="separate">
                        {lang === 'km' ? 'Separate (ដាច់ដោយឡែក)' : 'Separate Products'}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className={labelCls}>
                      {lang === 'km' ? 'របៀប Revenue & Reports' : 'Revenue & Reports Mode'}
                    </label>
                    <select
                      value={form.revenueMode}
                      onChange={(e) => setForm((p) => ({ ...p, revenueMode: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="separate">
                        {lang === 'km' ? 'Separate (ដាច់ដោយឡែក)' : 'Separate Revenue'}
                      </option>
                      <option value="shared">
                        {lang === 'km' ? 'Shared (ប្រើរួម)' : 'Shared Revenue'}
                      </option>
                    </select>
                  </div>
                </div>

                {!editingBranch && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.createManager}
                        onChange={(e) => setForm((p) => ({ ...p, createManager: e.target.checked }))}
                        className="rounded"
                      />
                      Create Branch Manager Login Account
                    </label>

                    {form.createManager && (
                      <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 border border-slate-200/70 dark:border-slate-700">
                        <div>
                          <label className={labelCls}>Manager Name *</label>
                          <input
                            required={form.createManager}
                            placeholder="e.g. Sok Dara"
                            value={form.managerName}
                            onChange={(e) => setForm((p) => ({ ...p, managerName: e.target.value }))}
                            className={inputCls}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className={labelCls}>Login Email *</label>
                            <input
                              required={form.createManager}
                              type="email"
                              placeholder="branch@store.com"
                              value={form.managerEmail}
                              onChange={(e) => setForm((p) => ({ ...p, managerEmail: e.target.value }))}
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Login Password *</label>
                            <input
                              required={form.createManager}
                              type="password"
                              minLength={6}
                              placeholder="Min 6 chars"
                              value={form.managerPassword}
                              onChange={(e) => setForm((p) => ({ ...p, managerPassword: e.target.value }))}
                              className={inputCls}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setBranchModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saveBranchMutation.isPending}>
                    {saveBranchMutation.isPending ? 'Saving...' : editingBranch ? 'Save Changes' : 'Create Branch'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>,
          document.body
        )}

      {/* Add / Assign Manager Modal */}
      {managerBranch &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm" onClick={() => setManagerBranch(null)} />
            <Card className="relative z-10 w-full max-w-md p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">Add Manager</h2>
                  <p className="text-xs text-slate-500">{managerBranch.name} ({managerBranch.code})</p>
                </div>
                <button
                  type="button"
                  onClick={() => setManagerBranch(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {errorMsg && <div className="mt-3"><ErrorState message={errorMsg} /></div>}

              <form onSubmit={handleAddManager} className="mt-4 space-y-3">
                <div>
                  <label className={labelCls}>Full Name *</label>
                  <input
                    required
                    placeholder="e.g. Chanthy Pov"
                    value={managerForm.name}
                    onChange={(e) => setManagerForm((p) => ({ ...p, name: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Email *</label>
                  <input
                    required
                    type="email"
                    placeholder="manager@store.com"
                    value={managerForm.email}
                    onChange={(e) => setManagerForm((p) => ({ ...p, email: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Password (required for new account)</label>
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Min 6 characters"
                    value={managerForm.password}
                    onChange={(e) => setManagerForm((p) => ({ ...p, password: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Phone</label>
                  <input
                    placeholder="+855 ..."
                    value={managerForm.phone}
                    onChange={(e) => setManagerForm((p) => ({ ...p, phone: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setManagerBranch(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={addManagerMutation.isPending}>
                    {addManagerMutation.isPending ? 'Saving...' : 'Save Manager'}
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
