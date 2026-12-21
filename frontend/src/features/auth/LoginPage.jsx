import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApp } from '../../contexts/AppContext.jsx';
import { getApiErrorMessage } from '../../services/api/client.js';
import { Button, Card, ErrorState } from '../../components/ui/index.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.roleCode === 'CUSTOMER' ? '/' : '/admin');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto h-11 w-11 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg mb-3">E</div>
          <h1 className="text-2xl font-bold">{t.appName}</h1>
          <p className="text-sm text-slate-500 mt-1">{t.login}</p>
        </div>
        {error && <div className="mb-4"><ErrorState message={error} /></div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? t.loading : t.login}
          </Button>
        </form>
      </Card>
    </div>
  );
}
