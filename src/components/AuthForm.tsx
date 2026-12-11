import React, { useState } from 'react';
import { Wallet, Loader2, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';

export const AuthForm: React.FC<{ onAuthenticated: () => void }> = ({ onAuthenticated }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [familyMode, setFamilyMode] = useState<'create' | 'join'>('create');
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!isRegister) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onAuthenticated();
      } else {
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) throw signUpError;
        const userId = signUpData.user?.id;
        if (!userId) throw new Error('Registrasi berhasil, silakan cek email atau login.');

        if (familyMode === 'create') {
          const code = Math.random().toString(36).substring(2, 8).toUpperCase();
          const { data: fam, error: famErr } = await supabase
            .from('families')
            .insert({ name: familyName || 'Keluarga Kami', invite_code: code, period_start_day: 25 })
            .select()
            .single();
          if (famErr) throw famErr;

          await supabase.from('family_members').insert({
            family_id: fam.id,
            user_id: userId,
            role: 'admin',
          });
        } else {
          const { data: fam, error: findErr } = await supabase
            .from('families')
            .select('id')
            .eq('invite_code', inviteCode.trim().toUpperCase())
            .single();
          if (findErr || !fam) throw new Error('Kode undangan keluarga tidak ditemukan.');

          await supabase.from('family_members').insert({
            family_id: fam.id,
            user_id: userId,
            role: 'member',
          });
        }
        onAuthenticated();
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-600 p-2.5 text-white">
            <Wallet className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">KasKeluarga</h1>
            <p className="text-xs text-slate-500">Kolaborasi Suami & Istri Real-Time</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
            <input
              type="email"
              required
              placeholder="nama@family.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-11 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                title={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {isRegister && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3">
              <div className="flex gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setFamilyMode('create')}
                  className={`flex-1 rounded-lg py-1.5 ${
                    familyMode === 'create' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  Buat Keluarga Baru
                </button>
                <button
                  type="button"
                  onClick={() => setFamilyMode('join')}
                  className={`flex-1 rounded-lg py-1.5 ${
                    familyMode === 'join' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  Gabung Kode Pasangan
                </button>
              </div>

              {familyMode === 'create' ? (
                <input
                  type="text"
                  required
                  placeholder="Nama Keluarga (misal: Keluarga Budi)"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              ) : (
                <input
                  type="text"
                  required
                  placeholder="Masukkan Kode Undangan (6 digit)"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm uppercase"
                />
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRegister ? 'Daftar & Masuk' : 'Masuk'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setIsRegister(!isRegister)}
          className="mt-4 w-full text-center text-xs font-medium text-emerald-700 hover:underline"
        >
          {isRegister ? 'Sudah punya akun? Masuk di sini' : 'Belum punya akun? Daftar baru'}
        </button>
      </div>
    </div>
  );
};
