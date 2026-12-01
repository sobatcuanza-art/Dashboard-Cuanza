import React, { useState } from 'react';
import { Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { CuanzaLogo } from './CuanzaLogo.tsx';
import type { OwnerProfile } from '../types.ts';
import { apiFetchJson } from '../utils/api.ts';

interface AuthGateProps {
  requiresSetup: boolean;
  ownerEmail: string;
  onAuthenticated: (token: string, user: OwnerProfile) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  requiresSetup,
  ownerEmail,
  onAuthenticated,
}) => {
  const [email, setEmail] = useState(ownerEmail);
  const [name, setName] = useState('Chief Marketing Officer');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (requiresSetup) {
      if (passcode.length < 8) {
        setError('Kata sandi minimal 8 karakter.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = requiresSetup ? '/api/auth/setup' : '/api/auth/login';
      const payload = requiresSetup
        ? { email, name, passcode }
        : { email, passcode };

      const data = await apiFetchJson<{ token: string; user: OwnerProfile }>(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        'Gagal memverifikasi akses pemilik.'
      );

      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan koneksi ke server. Silakan coba kembali.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A192F] flex flex-col justify-between p-6 sm:p-10">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <CuanzaLogo variant="light" />
        <span className="text-xs font-medium text-slate-300 hidden sm:inline">
          Akses Internal Terbatas · Cuanza Financial Wellness
        </span>
      </header>

      <main className="max-w-6xl w-full mx-auto my-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 text-white space-y-5">
          <p className="text-xs font-medium text-[#FACC15] tracking-wide">
            Sistem Intelijen Pemasaran Eksekutif
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance leading-tight">
            Pusat Kendali Pemasaran dan Pertumbuhan Bisnis Cuanza.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            Platform internal untuk memantau perolehan prospek pelatihan korporasi,
            konsultasi perencanaan keuangan, kemitraan strategis, dan kinerja pipeline
            penjualan secara terpusat.
          </p>
          <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-300">
            <div>
              <p className="font-semibold text-white">Akses Terproteksi Pemilik</p>
              <p className="mt-1 text-slate-400">
                Hanya email pemilik terotorisasi ({ownerEmail}) yang dapat membuka dasbor.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white">Integrasi Server Terenkripsi</p>
              <p className="mt-1 text-slate-400">
                Seluruh pemrosesan API dan kecerdasan Gemini dijalankan aman di sisi server.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 sm:p-8 text-[#0A192F]">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[#0A192F] mb-3">
              {requiresSetup ? (
                <ShieldCheck className="w-4 h-4 text-[#0A192F]" />
              ) : (
                <Lock className="w-4 h-4 text-[#0A192F]" />
              )}
              <span>
                {requiresSetup
                  ? 'Aktivasi Awal Akses Pemilik'
                  : 'Verifikasi Akses Pemilik'}
              </span>
            </div>

            <h2 className="font-display text-xl font-bold text-[#0A192F]">
              {requiresSetup
                ? 'Atur Kata Sandi Eksekutif'
                : 'Masuk ke Ruang Kerja CMO'}
            </h2>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {requiresSetup
                ? 'Buat kata sandi awal untuk mengunci pusat kendali ini khusus bagi akun pemilik aplikasi.'
                : 'Masukkan email pemilik terdaftar dan kata sandi akses Anda untuk melanjutkan.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="owner-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Pemilik Terotorisasi
                </label>
                <input
                  id="owner-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
                  placeholder="sobat.cuanza@gmail.com"
                />
              </div>

              {requiresSetup && (
                <div>
                  <label
                    htmlFor="owner-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nama Tampilan Eksekutif
                  </label>
                  <input
                    id="owner-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
                    placeholder="Chief Marketing Officer"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="owner-passcode"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Kata Sandi Akses
                </label>
                <input
                  id="owner-passcode"
                  type="password"
                  required
                  minLength={requiresSetup ? 8 : 1}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
                  placeholder={requiresSetup ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                />
              </div>

              {requiresSetup && (
                <div>
                  <label
                    htmlFor="owner-passcode-confirm"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Konfirmasi Kata Sandi
                  </label>
                  <input
                    id="owner-passcode-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
                    placeholder="Ulangi kata sandi"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <span>
                  {submitting
                    ? 'Memproses...'
                    : requiresSetup
                      ? 'Aktifkan & Masuk ke Dasbor'
                      : 'Masuk ke Command Center'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-white/10">
        <span>© {new Date().getFullYear()} Cuanza Indonesia · Sistem Internal CMO</span>
        <span>Seluruh rute dan data dilindungi otorisasi pemilik.</span>
      </footer>
    </div>
  );
};
