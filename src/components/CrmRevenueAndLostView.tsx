import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  Sparkles,
  Loader2,
  BarChart3,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import { LOST_REASONS } from './Modals.tsx';
import type {
  LeadRecord,
  LostDealAnalysisRecord,
  RevenueForecastSummary,
} from '../types.ts';

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

interface CrmRevenueForecastPanelProps {
  forecast: RevenueForecastSummary;
}

export const CrmRevenueForecastPanel: React.FC<CrmRevenueForecastPanelProps> = ({
  forecast,
}) => {
  const maxMonthVal = Math.max(
    1,
    ...forecast.monthlyForecast.map((m) =>
      Math.max(m.expectedPipelineValue, m.wonRevenue)
    )
  );

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0A192F]" />
            <span>Proyeksi Pendapatan & Weighted Pipeline</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Rumus Weighted Pipeline: <span className="font-mono font-semibold">Estimasi Nilai Deal × Probabilitas Closing (%)</span>.
            Pipeline aktif dan tertimbang tidak pernah dihitung sebagai pendapatan aktual sebelum berstatus <span className="font-semibold text-[#16A34A]">Berhasil</span>.
          </p>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Pipeline Aktif</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-[#0A192F]">
            {formatIDR(forecast.totalActivePipelineValue)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Nilai bruto tahap Baru hingga Negosiasi
          </p>
        </div>

        <div className="bg-[#0A192F] border border-[#0A192F] rounded-xl p-5 text-white">
          <p className="text-xs font-medium text-slate-300">Weighted Pipeline</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-[#FACC15]">
            {formatIDR(forecast.weightedPipelineValue)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-300">
            Proyeksi tertimbang probabilitas (bukan omzet aktual)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pendapatan Aktual (Berhasil)</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-[#16A34A]">
            {formatIDR(forecast.actualWonRevenue)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Hanya menghitung kesepakatan berstatus Berhasil
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Nilai Peluang Tidak Lanjut</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-[#DC2626]">
            {formatIDR(forecast.lostDealValue)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Total estimasi deal berstatus Tidak Lanjut
          </p>
        </div>
      </div>

      {/* Category Breakdown & Monthly Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Breakdown */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="font-display text-sm font-bold text-[#0A192F]">
              Proyeksi & Pendapatan per Kategori Layanan
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Perbandingan pipeline aktif, tertimbang, dan realisasi Berhasil per lini
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4 text-right">Aktif</th>
                  <th className="py-3 px-4 text-right">Pipeline Aktif</th>
                  <th className="py-3 px-4 text-right">Weighted</th>
                  <th className="py-3 px-4 text-right">Aktual (Berhasil)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {forecast.byCategory.map((row) => (
                  <tr key={row.category} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-[#0A192F]">
                      {row.label}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {row.activeCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A192F]">
                      {formatIDR(row.activePipelineValue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0A192F]">
                      {formatIDR(row.weightedPipelineValue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                      {formatIDR(row.actualWonRevenue)} ({row.wonCount})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Monthly Forecast */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="font-display text-sm font-bold text-[#0A192F] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0A192F]" />
              <span>Proyeksi Bulanan (Berdasarkan Target Tanggal Closing)</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              6 bulan ke depan untuk peluang yang memiliki target tanggal closing
            </p>
          </div>
          <div className="p-5 space-y-3">
            {forecast.monthlyForecast.map((m) => {
              const expectedPct = Math.round((m.expectedPipelineValue / maxMonthVal) * 100);
              const weightedPct = Math.round((m.weightedForecastValue / maxMonthVal) * 100);
              const wonPct = Math.round((m.wonRevenue / maxMonthVal) * 100);
              return (
                <div key={m.month} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#0A192F]">
                      {m.month}
                    </span>
                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
                      <span className="text-slate-600">
                        Bruto: {formatIDR(m.expectedPipelineValue)}
                      </span>
                      <span className="text-[#0A192F] font-semibold">
                        Weighted: {formatIDR(m.weightedForecastValue)}
                      </span>
                      <span className="text-[#16A34A] font-semibold">
                        Aktual: {formatIDR(m.wonRevenue)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-xs overflow-hidden flex gap-0.5">
                    {m.wonRevenue > 0 && (
                      <div
                        className="h-full bg-[#16A34A]"
                        style={{ width: `${Math.max(4, wonPct)}%` }}
                        title={`Aktual: ${formatIDR(m.wonRevenue)}`}
                      />
                    )}
                    {m.weightedForecastValue > 0 && (
                      <div
                        className="h-full bg-[#FACC15]"
                        style={{ width: `${Math.max(4, weightedPct)}%` }}
                        title={`Weighted: ${formatIDR(m.weightedForecastValue)}`}
                      />
                    )}
                    {m.expectedPipelineValue > m.weightedForecastValue && (
                      <div
                        className="h-full bg-[#0A192F]/35"
                        style={{
                          width: `${Math.max(2, expectedPct - weightedPct)}%`,
                        }}
                        title={`Bruto Pipeline: ${formatIDR(m.expectedPipelineValue)}`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CrmLostDealAnalysisPanelProps {
  leads: LeadRecord[];
  analyses: LostDealAnalysisRecord[];
  geminiConfigured: boolean;
  onAnalyzeLostDeals: () => Promise<void>;
  onSelectLead: (leadId: string) => void;
}

export const CrmLostDealAnalysisPanel: React.FC<CrmLostDealAnalysisPanelProps> = ({
  leads,
  analyses,
  geminiConfigured,
  onAnalyzeLostDeals,
  onSelectLead,
}) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lostLeads = useMemo(
    () => leads.filter((l) => l.stage === 'Tidak Lanjut'),
    [leads]
  );

  const totalLostValue = useMemo(
    () => lostLeads.reduce((sum, l) => sum + l.estimatedValue, 0),
    [lostLeads]
  );

  const reasonStats = useMemo(() => {
    return LOST_REASONS.map((reason) => {
      const matched = lostLeads.filter(
        (l) => (l.lostReason || 'Lainnya') === reason
      );
      const val = matched.reduce((sum, l) => sum + l.estimatedValue, 0);
      const pct =
        lostLeads.length > 0 ? Math.round((matched.length / lostLeads.length) * 100) : 0;
      return {
        reason,
        count: matched.length,
        value: val,
        pct,
      };
    });
  }, [lostLeads]);

  const sortedAnalyses = useMemo(
    () => [...analyses].sort((a, b) => b.analyzedAt.localeCompare(a.analyzedAt)),
    [analyses]
  );

  const handleRunAnalysis = async () => {
    setError(null);
    setAnalyzing(true);
    try {
      await onAnalyzeLostDeals();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menjalankan analisis AI.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
            <span>Analisis Deal Gagal (Tidak Lanjut) & Evaluasi Periodik AI</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Rekapitulasi alasan kegagalan peluang untuk perbaikan penawaran, penetapan harga,
            dan kualifikasi prospek Cuanza.
          </p>
        </div>

        <button
          type="button"
          disabled={analyzing || lostLeads.length === 0 || !geminiConfigured}
          onClick={handleRunAnalysis}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 self-start"
        >
          {analyzing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FACC15]" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
          )}
          <span>
            {analyzing ? 'Menganalisis...' : 'Jalankan Analisis Periodik AI (Gemini)'}
          </span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {!geminiConfigured && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          GEMINI_API_KEY belum terpasang di Settings &gt; Secrets. Analisis periodik AI membutuhkan kunci API aktif.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Reason Distribution */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0A192F]">
                Distribusi Alasan Tidak Lanjut
              </h3>
              <p className="text-[11px] text-slate-500">
                Total {lostLeads.length} peluang · {formatIDR(totalLostValue)}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {reasonStats.map((stat) => (
              <div key={stat.reason} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#0A192F]">{stat.reason}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {stat.count} ({stat.pct}%) · {formatIDR(stat.value)}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626]"
                    style={{ width: `${stat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* List of Lost Deals */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0A192F]">
                Daftar Peluang Berstatus Tidak Lanjut
              </h3>
              <p className="text-[11px] text-slate-500">
                Klik nama organisasi untuk meninjau riwayat prospek atau mengaktifkan kembali
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#DC2626]">
              {lostLeads.length}
            </span>
          </div>

          {lostLeads.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada peluang yang ditandai sebagai Tidak Lanjut.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {lostLeads.map((lead) => (
                <li key={lead.id} className="p-4 hover:bg-slate-50/80 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectLead(lead.id)}
                      className="text-left text-xs font-bold text-[#0A192F] hover:underline cursor-pointer"
                    >
                      {lead.organization}
                    </button>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#DC2626] shrink-0">
                      {formatIDR(lead.estimatedValue)}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-red-700">
                    Alasan: {lead.lostReason || 'Lainnya'}
                    {lead.lostAt ? ` · ${formatDateTime(lead.lostAt)}` : ''}
                  </p>
                  {lead.lostReasonNotes && (
                    <p className="text-xs text-slate-600">{lead.lostReasonNotes}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* AI Periodic Analysis History */}
      <div className="space-y-4">
        <h3 className="font-display text-sm font-bold text-[#0A192F]">
          Hasil Analisis Periodik CMO Gemini ({sortedAnalyses.length})
        </h3>

        {sortedAnalyses.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
            Belum ada laporan analisis periodik. Klik &quot;Jalankan Analisis Periodik AI (Gemini)&quot;
            ketika sudah ada peluang berstatus Tidak Lanjut untuk mengekstrak pola kegagalan dan rekomendasi perbaikan.
          </div>
        ) : (
          sortedAnalyses.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <p className="text-xs font-bold text-[#0A192F]">
                    Evaluasi {item.totalLostDeals} Peluang Tidak Lanjut ({formatIDR(item.totalLostValue)})
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    Dianalisis pada: {formatDateTime(item.analyzedAt)}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{item.summary}</p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-1.5">
                  <p className="font-bold text-[#0A192F]">Pola Utama</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {item.keyPatterns.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-1.5">
                  <p className="font-bold text-[#DC2626]">Akar Masalah</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {item.rootCauses.map((rc, idx) => (
                      <li key={idx}>{rc}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-lg bg-[#0A192F] text-white space-y-1.5">
                  <p className="font-bold text-[#FACC15]">Rekomendasi Perbaikan</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-100">
                    {item.recommendations.map((rec, idx) => (
                      <li key={idx}>{rec}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-100">
                <div className="space-y-1">
                  <p className="font-semibold text-[#16A34A] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Fakta Terverifikasi dari Catatan CRM</span>
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {item.verifiedFacts.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[#D97706] flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Asumsi yang Perlu Divalidasi</span>
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {item.assumptions.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
