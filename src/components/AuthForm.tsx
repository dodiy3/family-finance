import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { THEMES, ThemeId } from '../lib/theme';
import { Wallet, Lock, Mail, AlertCircle } from 'lucide-react';

interface AuthFormProps {
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
}

export const AuthForm: React.FC<AuthFormProps> = ({ currentTheme, onSelectTheme }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.href,
          },
        });
        if (error) throw error;
        setMessage({
          type: 'success',
          text: 'Pendaftaran berhasil! Silakan login (atau cek email jika verifikasi aktif).',
        });
        setIsLogin(true);
      }
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.message || 'Terjadi kesalahan saat autentikasi.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center th-auth-bg p-4 relative">
      {/* Pemilih Tema Cepat di Pojok Kanan Atas */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5 th-card px-2.5 py-1.5 rounded-full border shadow-sm">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTheme(t.id)}
            title={`Tema ${t.name}`}
            className={`w-5 h-5 rounded-full transition-transform ${
              currentTheme === t.id ? 'scale-125 ring-2 ring-offset-1 ring-slate-400' : 'opacity-75 hover:opacity-100'
            }`}
            style={{ backgroundColor: t.primaryHex }}
          />
        ))}
      </div>

      <div className="max-w-md w-full th-card rounded-3xl shadow-xl border p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 th-hero rounded-2xl flex items-center justify-center mb-3.5 shadow-md">
            <Wallet className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold th-text tracking-tight">KasKeluarga</h1>
          <p className="text-sm th-muted mt-1">
            Atur pembagian gaji otomatis & catat pengeluaran rumah tangga
          </p>
        </div>

        {message && (
          <div
            className={`mb-4 p-3.5 rounded-xl text-sm flex items-start gap-2 border ${
              message.type === 'error'
                ? 'bg-red-500/10 text-red-600 border-red-500/30'
                : 'th-soft-primary'
            }`}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold th-text mb-1.5">Email Keluarga</label>
            <div className="relative">
              <Mail className="w-4 h-4 th-faint absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="keluarga@email.com"
                className="w-full pl-10 pr-3.5 py-2.5 border th-input rounded-xl outline-none text-sm transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold th-text mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 th-faint absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full pl-10 pr-3.5 py-2.5 border th-input rounded-xl outline-none text-sm transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full th-btn-primary active:scale-[0.99] font-semibold py-3 rounded-xl transition disabled:opacity-50 text-sm shadow-md"
          >
            {loading ? 'Memproses...' : isLogin ? 'Masuk ke Akun Keluarga' : 'Daftar Akun Baru'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm th-muted">
          {isLogin ? 'Belum punya akun keluarga?' : 'Sudah punya akun?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setMessage(null);
            }}
            className="th-text-primary font-bold hover:underline"
          >
            {isLogin ? 'Daftar Sekarang' : 'Login di sini'}
          </button>
        </div>
      </div>
    </div>
  );
};
