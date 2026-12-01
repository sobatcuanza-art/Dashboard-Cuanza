import React, { useState } from 'react';
import { ArrowLeft, Plus, Sparkles, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import type { OwnerProfile } from '../types.ts';
import { apiFetchJson } from '../utils/api.ts';
import { NAV_ITEMS } from './Sidebar.tsx';

interface ModuleMetadata {
  title: string;
  subtitle: string;
  emptyHeadline: string;
  emptyDescription: string;
  plannedCapabilities: string[];
  allowQuickLead?: boolean;
}

const MODULE_META: Record<'knowledge-base', ModuleMetadata> = {
  'knowledge-base': {
    title: 'Basis Pengetahuan',
    subtitle: 'Repositori internal panduan merek Cuanza, materi penjualan, dan studi kasus.',
    emptyHeadline: 'Basis Pengetahuan Belum Berisi Dokumen',
    emptyDescription:
      'Seluruh dokumen standar penawaran pelatihan, skrip konsultasi, dan pedoman komunikasi merek Cuanza akan terpusat di sini.',
    plannedCapabilities: [
      'Standar profil perusahaan dan deck penawaran Cuanza',
      'Panduan tanya-jawab (FAQ) layanan perencanaan keuangan',
      'Referensi studi kasus dan testimoni terverifikasi klien korporasi',
    ],
  },
};

interface ModuleEmptyStateProps {
  moduleId: 'knowledge-base';
  onBackToDashboard: () => void;
  onOpenAddLead: () => void;
}

export const ModuleEmptyState: React.FC<ModuleEmptyStateProps> = ({
  moduleId,
  onBackToDashboard,
  onOpenAddLead,
}) => {
  const meta = MODULE_META[moduleId];
  const navConfig = NAV_ITEMS.find((n) => n.id === moduleId);
  const Icon = navConfig?.icon || Sparkles;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight">
            {meta.title}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{meta.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A192F] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Ringkasan Eksekutif</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12">
        <div className="max-w-2xl">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] text-[#FACC15] flex items-center justify-center mb-5">
            <Icon className="w-6 h-6" />
          </div>

          <p className="text-xs font-semibold text-slate-500 tracking-wide">
            Status Modul · Tahap Kerangka Aplikasi
          </p>
          <h2 className="font-display text-xl font-bold text-[#0A192F] mt-1.5 text-balance">
            {meta.emptyHeadline}
          </h2>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            {meta.emptyDescription}
          </p>

          <div className="mt-6 pt-6 border-t border-slate-200">
            <p className="text-xs font-semibold text-[#0A192F] mb-3">
              Cakupan Kapabilitas Terencana
            </p>
            <ul className="space-y-2 text-sm text-slate-600">
              {meta.plannedCapabilities.map((cap) => (
                <li key={cap} className="flex items-start gap-2.5">
                  <span className="text-[#0A192F] font-mono text-xs mt-1">—</span>
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {meta.allowQuickLead && (
              <button
                type="button"
                onClick={onOpenAddLead}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-semibold text-[#0A192F] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Prospek Manual</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <span>Lihat Ringkasan Eksekutif</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SettingsViewProps {
  user: OwnerProfile;
  authToken: string;
  geminiConfigured: boolean;
  anthropicConfigured: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  authToken,
  geminiConfigured,
  anthropicConfigured,
}) => {
  const [testingAi, setTestingAi] = useState(false);
  const [aiResult, setAiResult] = useState<{
    ok: boolean;
    message: string;
    model?: string;
  } | null>(null);

  const handleTestGemini = async () => {
    setTestingAi(true);
    setAiResult(null);
    try {
      const data = await apiFetchJson<{ model: string; summary: string }>(
        '/api/ai/status-check',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
        },
        'Gagal menghubungi layanan Gemini server-side.'
      );
      setAiResult({
        ok: true,
        model: data.model,
        message: data.summary,
      });
    } catch (err) {
      setAiResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Tidak dapat menjangkau server backend.',
      });
    } finally {
      setTestingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight">
          Pengaturan
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Konfigurasi otorisasi pemilik, keamanan server, dan status mesin kecerdasan Gemini.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#0A192F]">
            <ShieldCheck className="w-4 h-4 text-[#0A192F]" />
            <h2>Profil Pemilik & Pembatasan Akses</h2>
          </div>

          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Nama Eksekutif</dt>
              <dd className="font-semibold text-[#0A192F]">{user.name}</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Email Terotorisasi</dt>
              <dd className="font-mono text-xs text-[#0A192F]">{user.email}</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Peran Sistem</dt>
              <dd className="font-medium text-[#0A192F]">{user.role}</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Proteksi Rute</dt>
              <dd className="font-medium text-[#16A34A]">Aktif · Bearer Token Server-Side</dd>
            </div>
          </dl>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#0A192F]">
            <Sparkles className="w-4 h-4 text-[#0A192F]" />
            <h2>Status Integrasi Gemini API (Server-Side)</h2>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Seluruh permintaan ke model Gemini dijalankan eksklusif melalui rute server Node.js
            tanpa pernah mengekspos kunci API ke peramban pengguna.
          </p>

          <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200 flex items-center justify-between gap-4 text-xs">
            <span className="font-medium text-slate-700">Ketersediaan Kunci Gemini Server</span>
            <span
              className={`font-semibold ${
                geminiConfigured ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
            >
              {geminiConfigured ? 'Terkonfigurasi di Server' : 'Belum Diatur di Settings > Secrets'}
            </span>
          </div>

          <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200 flex items-center justify-between gap-4 text-xs">
            <span className="font-medium text-slate-700">
              Claude API Opsional (Social Media Manager)
            </span>
            <span
              className={`font-semibold ${
                anthropicConfigured ? 'text-[#16A34A]' : 'text-slate-600'
              }`}
            >
              {anthropicConfigured
                ? 'Terkonfigurasi di Server'
                : 'Opsional · Mode Ekspor/Impor Manual Aktif'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleTestGemini}
            disabled={testingAi}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>{testingAi ? 'Menguji Koneksi...' : 'Uji Koneksi Gemini Server-Side'}</span>
          </button>

          {aiResult && (
            <div
              className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                aiResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {aiResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              )}
              <div>
                {aiResult.model && (
                  <p className="font-mono text-[11px] font-semibold mb-1">
                    Model: {aiResult.model}
                  </p>
                )}
                <p>{aiResult.message}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
