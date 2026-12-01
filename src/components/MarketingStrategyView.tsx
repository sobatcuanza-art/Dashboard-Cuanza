import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Trash2,
  Plus,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
  Briefcase,
  Shield,
} from 'lucide-react';
import type {
  CeoApprovalStatus,
  DashboardSummary,
  PriorityTask,
  StrategyBriefRecord,
  StrategyMode,
} from '../types.ts';
import { CeoApprovalBar, ClaudeBriefExport } from './ClaudeBriefExport.tsx';

interface MarketingStrategyViewProps {
  dashboardData: DashboardSummary | null;
  geminiConfigured: boolean;
  onGenerateStrategy: (payload: {
    mode: StrategyMode;
    prompt: string;
    focusSegment: string;
  }) => Promise<StrategyBriefRecord>;
  onUpdateApproval: (
    id: string,
    status: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
  onDeleteBrief: (id: string) => Promise<void>;
  onAddTaskFromAction: (payload: {
    title: string;
    module: string;
    dueDate: string;
    priority: PriorityTask['priority'];
  }) => Promise<void>;
}

const MODE_OPTIONS: {
  id: StrategyMode;
  label: string;
  placeholder: string;
  quickPrompts: string[];
}[] = [
  {
    id: 'business_analysis',
    label: 'Analisis Bisnis',
    placeholder:
      'Contoh: Evaluasi struktur bisnis Cuanza saat ini. Bagaimana menggeser persepsi dari jasa konsultasi menjadi solusi hasil finansial yang terukur?',
    quickPrompts: [
      'Audit posisi bisnis Cuanza berdasarkan data pipeline saat ini dan tentukan 3 fokus pertumbuhan utama.',
      'Tantang asumsi kami tentang akuisisi klien konsultasi vs paket solusi financial checkup korporasi.',
    ],
  },
  {
    id: 'marketing_strategy',
    label: 'Strategi Pemasaran',
    placeholder:
      'Contoh: Susun strategi pemasaran B2B dan B2C untuk meningkatkan konversi program Corporate Financial Wellness dan Persiapan Pensiun.',
    quickPrompts: [
      'Rancang strategi pemasaran B2B untuk menargetkan HRD perusahaan menengah-besar di Jakarta.',
      'Bagaimana strategi positioning solusi finansial Cuanza agar tidak terjebak perang harga konsultasi per jam?',
    ],
  },
  {
    id: 'monthly_plan',
    label: 'Rencana Bulanan',
    placeholder:
      'Contoh: Buatkan rencana pemasaran 30 hari yang berfokus pada perolehan prospek Pelatihan Literasi Keuangan dan Kemitraan.',
    quickPrompts: [
      'Susun rencana eksekusi pemasaran 30 hari untuk mengisi pipeline prospek Pelatihan dan Kemitraan.',
      'Rencana prioritas bulan ini untuk mengonversi prospek baru menjadi pertemuan terjadwal dan proposal.',
    ],
  },
  {
    id: 'segment_analysis',
    label: 'Analisis Segmen',
    placeholder:
      'Contoh: Bandingkan potensi komersial segmen Korporasi (HRD), Lembaga Keuangan (Pelatihan Analisis Kredit), dan Profesional Muda.',
    quickPrompts: [
      'Analisis segmen pelanggan mana yang paling cepat menghasilkan pendapatan untuk Pelatihan & Financial Wellness.',
      'Bedah kebutuhan masalah finansial utama segmen persiapan pensiun vs karyawan muda korporasi.',
    ],
  },
  {
    id: 'campaign_strategy',
    label: 'Strategi Kampanye',
    placeholder:
      'Contoh: Rancang arsitektur kampanye akuisisi B2B untuk layanan Financial Checkup Perusahaan (tanpa detail jadwal posting media sosial).',
    quickPrompts: [
      'Rancang konsep kampanye lead magnet Financial Checkup untuk akuisisi klien B2B & eksekutif.',
      'Strategi kampanye akuisisi mitra strategis untuk webinar literasi keuangan bersama bank/fintech.',
    ],
  },
  {
    id: 'opportunity_evaluation',
    label: 'Evaluasi Peluang',
    placeholder:
      'Contoh: Evaluasi kelayakan komersial menawarkan bundling Pelatihan Analisis Kredit untuk BPR/lembaga pembiayaan.',
    quickPrompts: [
      'Evaluasi peluang bundling Pelatihan Analisis Kredit dan Corporate Financial Wellness untuk institusi keuangan.',
      'Apakah fokus pada kemitraan universitas atau asosiasi profesi layak diprioritaskan kuartal ini?',
    ],
  },
];

const SEGMENT_OPTIONS = [
  'Semua Segmen (B2B & B2C)',
  'Korporasi & HRD (Corporate Financial Wellness & Training)',
  'Institusi Keuangan (Pelatihan Analisis Kredit & Literasi)',
  'Individu & Keluarga (Financial Checkup & Persiapan Pensiun)',
  'Mitra Strategis (Bank, Fintech, Komunitas, Kampus)',
];

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export const MarketingStrategyView: React.FC<MarketingStrategyViewProps> = ({
  dashboardData,
  geminiConfigured,
  onGenerateStrategy,
  onUpdateApproval,
  onDeleteBrief,
  onAddTaskFromAction,
}) => {
  const [mode, setMode] = useState<StrategyMode>('business_analysis');
  const [focusSegment, setFocusSegment] = useState<string>(SEGMENT_OPTIONS[0]);
  const [prompt, setPrompt] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(null);
  const [addedTaskKeys, setAddedTaskKeys] = useState<Record<string, boolean>>({});

  const briefs = dashboardData?.strategyBriefs ?? [];
  const activeBrief = useMemo(() => {
    if (briefs.length === 0) return null;
    return briefs.find((b) => b.id === selectedBriefId) ?? briefs[0];
  }, [briefs, selectedBriefId]);

  const currentModeConfig =
    MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (prompt.trim().length < 8) {
      setError('Tuliskan pertanyaan atau konteks strategis minimal 8 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onGenerateStrategy({
        mode,
        prompt: prompt.trim(),
        focusSegment,
      });
      setSelectedBriefId(created.id);
      setPrompt('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menjalankan analisis CMO melalui server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvertActionToTask = async (
    briefId: string,
    index: number,
    initiative: string
  ) => {
    const key = `${briefId}:${index}`;
    if (addedTaskKeys[key]) return;
    const due = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    try {
      await onAddTaskFromAction({
        title: initiative.slice(0, 140),
        module: 'Strategi Pemasaran',
        dueDate: due,
        priority: 'Tinggi',
      });
      setAddedTaskKeys((prev) => ({ ...prev, [key]: true }));
    } catch {
      // handled cleanly by state
    }
  };

  const kpis = dashboardData?.kpis;
  const totalLeads =
    (kpis?.totalTrainingLeads ?? 0) +
    (kpis?.totalConsultationLeads ?? 0) +
    (kpis?.totalPartnershipLeads ?? 0);

  return (
    <div className="space-y-6">
      {/* Header & Live Context Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 tracking-wide">
            Intelijen Eksekutif Gemini · Strategi, Pertumbuhan & Pengembangan Bisnis
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight mt-1 text-balance">
            Strategi Pemasaran & Analisis CMO
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Cuanza menjual solusi atas masalah keuangan dan hasil finansial yang lebih baik.
            Gunakan ruang kerja ini untuk menguji asumsi bisnis, memetakan segmen, dan
            memprioritaskan peluang pendapatan berbasis data aktual.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600 shrink-0">
          <p className="font-semibold text-[#0A192F]">Konteks Data Internal Aktif</p>
          <p className="mt-1 font-mono tabular-nums">
            Prospek: {totalLeads} · Pipeline:{' '}
            {formatIDR(kpis?.estimatedRevenuePipeline ?? 0)} · Tugas Aktif:{' '}
            {dashboardData?.priorityTasks.filter((t) => !t.completed).length ?? 0}
          </p>
        </div>
      </div>

      {/* Request Composer Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {/* Segmented Mode Selector */}
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2.5">
            Pilih Jenis Analisis Eksekutif
          </p>
          <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#F4F6F9] rounded-lg border border-slate-200">
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0A192F] text-[#FACC15]'
                      : 'text-slate-600 hover:text-[#0A192F] hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {!geminiConfigured && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Kunci Gemini API server belum terdeteksi pada pengaturan lingkungan. Pastikan
            GEMINI_API_KEY telah diatur di panel Settings &gt; Secrets agar analisis dapat berjalan.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4">
              <label
                htmlFor="cmo-segment"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Segmen & Lini Bisnis Fokus
              </label>
              <select
                id="cmo-segment"
                value={focusSegment}
                onChange={(e) => setFocusSegment(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                {SEGMENT_OPTIONS.map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
              </select>

              <div className="mt-3 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500">
                  Pemantik Analisis Cepat:
                </p>
                {currentModeConfig.quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => setPrompt(qp)}
                    className="w-full text-left text-xs text-[#0A192F] bg-[#F4F6F9] hover:bg-slate-200/70 border border-slate-200 rounded-lg px-3 py-2 transition-colors cursor-pointer"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col">
              <label
                htmlFor="cmo-prompt"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Arahan Strategis atau Hipotesis CEO untuk Diuji CMO
              </label>
              <textarea
                id="cmo-prompt"
                rows={6}
                required
                minLength={8}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={currentModeConfig.placeholder}
                className="flex-1 w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />

              <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs text-slate-500">
                  CMO memisahkan fakta terverifikasi dari asumsi dan tidak mengarang data pasar.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Menganalisis Strategi CMO...'
                      : 'Jalankan Analisis CMO'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </section>

      {/* Brief Archive + Structured CMO Brief Output */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Briefs Sidebar List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0A192F]">
                Arsip Brief Strategis
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Riwayat analisis CMO yang tersimpan
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {briefs.length} brief
            </span>
          </div>

          {briefs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Belum ada brief strategis tersimpan. Jalankan analisis pertama di atas untuk
              memulai.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
              {briefs.map((item) => {
                const isSelected = activeBrief?.id === item.id;
                const modeLabel =
                  MODE_OPTIONS.find((m) => m.id === item.mode)?.label ?? item.mode;
                return (
                  <li
                    key={item.id}
                    className={`p-4 transition-colors ${
                      isSelected ? 'bg-[#0A192F] text-white' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedBriefId(item.id)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p
                          className={`text-xs font-medium ${
                            isSelected ? 'text-[#FACC15]' : 'text-slate-500'
                          }`}
                        >
                          {modeLabel} · {formatDateTime(item.createdAt)}
                        </p>
                        <p
                          className={`text-sm font-semibold mt-1 line-clamp-2 ${
                            isSelected ? 'text-white' : 'text-[#0A192F]'
                          }`}
                        >
                          {item.analysis.headline}
                        </p>
                        <p
                          className={`text-xs mt-1 truncate ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {item.focusSegment}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteBrief(item.id)}
                        aria-label={`Hapus brief ${item.analysis.headline}`}
                        className={`p-1.5 rounded-md cursor-pointer shrink-0 ${
                          isSelected
                            ? 'text-slate-300 hover:text-white hover:bg-white/10'
                            : 'text-slate-400 hover:text-[#DC2626] hover:bg-red-50'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Active Brief Report */}
        <div className="lg:col-span-8">
          {!activeBrief ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
              <div className="w-11 h-11 rounded-xl bg-[#0A192F] text-[#FACC15] flex items-center justify-center mb-4">
                <Briefcase className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#0A192F]">
                Meja Kerja Chief Marketing Officer Cuanza
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-2xl">
                Mesin intelijen ini terhubung langsung ke data pipeline dan tugas aktual Anda
                melalui server Gemini. Setiap brief strategis dirancang untuk membantu CEO
                mengambil keputusan komersial yang disiplin.
              </p>

              <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                  <p className="font-semibold text-[#0A192F]">Fokus Komersial CMO</p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    Pertumbuhan B2B/B2C, pengembangan bisnis pelatihan, kemitraan strategis, dan
                    konversi solusi masalah finansial.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                  <p className="font-semibold text-[#0A192F]">
                    Batas Eksekusi Media Sosial
                  </p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    Gemini bertanggung jawab atas strategi dan pertumbuhan; eksekusi taktis media
                    sosial tetap berada di jalur Social Media Manager (Claude).
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* Brief Header */}
              <div className="p-6 border-b border-slate-200 bg-[#0A192F] text-white">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span className="font-semibold text-[#FACC15]">
                    {MODE_OPTIONS.find((m) => m.id === activeBrief.mode)?.label ??
                      activeBrief.mode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeBrief.focusSegment}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatDateTime(activeBrief.createdAt)}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold mt-2 text-balance">
                  {activeBrief.analysis.headline}
                </h2>
                <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                  Arahan CEO: &ldquo;{activeBrief.prompt}&rdquo;
                </p>
              </div>

              <div className="p-6 space-y-6">
                {/* CEO Approval Gate */}
                <CeoApprovalBar
                  status={activeBrief.approvalStatus}
                  ceoNote={activeBrief.ceoNote}
                  approvedAt={activeBrief.approvedAt}
                  onUpdateApproval={(status, note) =>
                    onUpdateApproval(activeBrief.id, status, note)
                  }
                />

                {/* Executive Summary */}
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0A192F]">
                    Ringkasan Eksekutif CMO
                  </h3>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                    {activeBrief.analysis.executiveSummary}
                  </p>
                </div>

                {/* Challenged Assumptions */}
                {activeBrief.analysis.challengedAssumptions.length > 0 && (
                  <div className="p-4 rounded-lg bg-amber-50/70 border border-amber-200">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                      <h3>Asumsi Lemah yang Perlu Dikoreksi</h3>
                    </div>
                    <ul className="mt-2.5 space-y-1.5 text-sm text-amber-950">
                      {activeBrief.analysis.challengedAssumptions.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono text-xs mt-1">—</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Verified Facts vs Critical Assumptions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0A192F]">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                      <h3>Fakta Terverifikasi</h3>
                    </div>
                    <ul className="mt-2.5 space-y-2 text-xs text-slate-700 leading-relaxed">
                      {activeBrief.analysis.verifiedFacts.map((fact, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono text-slate-400 mt-0.5">•</span>
                          <span>{fact}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0A192F]">
                      <HelpCircle className="w-4 h-4 text-[#D97706]" />
                      <h3>Asumsi Kritis untuk Divalidasi</h3>
                    </div>
                    <ul className="mt-2.5 space-y-2 text-xs text-slate-700 leading-relaxed">
                      {activeBrief.analysis.criticalAssumptionsToTest.map((assump, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono text-slate-400 mt-0.5">?</span>
                          <span>{assump}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Revenue Opportunities */}
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0A192F] mb-3">
                    <TrendingUp className="w-4 h-4 text-[#0A192F]" />
                    <h3>Prioritas Peluang Pendapatan</h3>
                  </div>
                  <div className="space-y-3">
                    {activeBrief.analysis.revenueOpportunities.map((opp, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-lg border border-slate-200 bg-white"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#0A192F]">
                            {opp.opportunityTitle}
                          </h4>
                          <span
                            className={`text-xs font-semibold ${
                              opp.priorityLevel === 'Tinggi'
                                ? 'text-[#16A34A]'
                                : 'text-[#D97706]'
                            }`}
                          >
                            Prioritas {opp.priorityLevel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Segmen: {opp.targetSegment} · Solusi Cuanza: {opp.cuanzaService}
                        </p>
                        <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                          {opp.revenueRationale}
                        </p>
                        {(opp.feasibility ||
                          opp.estimatedCostLevel ||
                          opp.timeToConversion) && (
                          <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-100 text-[11px]">
                            <div>
                              <span className="text-slate-400 block">Kelayakan</span>
                              <span className="font-semibold text-[#0A192F]">
                                {opp.feasibility || '-'}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Estimasi Biaya</span>
                              <span className="font-semibold text-[#0A192F]">
                                {opp.estimatedCostLevel || '-'}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Waktu Konversi</span>
                              <span className="font-semibold text-[#0A192F]">
                                {opp.timeToConversion || '-'}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {activeBrief.analysis.recommendations &&
                  activeBrief.analysis.recommendations.length > 0 && (
                    <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                      <h3 className="font-display text-xs font-bold text-[#0A192F] mb-2">
                        Rekomendasi Utama CMO
                      </h3>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {activeBrief.analysis.recommendations.map((rec, idx) => (
                          <li key={idx}>→ {rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* Actionable Plan Table */}
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0A192F] mb-3">
                    Rencana Tindakan Nyata
                  </h3>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3.5">Inisiatif Strategis</th>
                          <th className="py-2.5 px-3.5">Penanggung Jawab</th>
                          <th className="py-2.5 px-3.5">Metrik Keberhasilan</th>
                          <th className="py-2.5 px-3.5">Target Waktu</th>
                          <th className="py-2.5 px-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {activeBrief.analysis.actionPlan.map((act, idx) => {
                          const key = `${activeBrief.id}:${idx}`;
                          const alreadyAdded = Boolean(addedTaskKeys[key]);
                          return (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="py-3 px-3.5 font-medium text-[#0A192F]">
                                {act.initiative}
                              </td>
                              <td className="py-3 px-3.5 text-slate-600 whitespace-nowrap">
                                {act.ownerRole}
                              </td>
                              <td className="py-3 px-3.5 text-slate-600">
                                {act.successMetric}
                              </td>
                              <td className="py-3 px-3.5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                                {act.targetTimeline}
                              </td>
                              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  disabled={alreadyAdded}
                                  onClick={() =>
                                    handleConvertActionToTask(
                                      activeBrief.id,
                                      idx,
                                      act.initiative
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                    alreadyAdded
                                      ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200 cursor-default'
                                      : 'bg-[#0A192F] hover:bg-[#132B54] text-white'
                                  }`}
                                >
                                  {alreadyAdded ? (
                                    <span>Masuk Tugas</span>
                                  ) : (
                                    <>
                                      <Plus className="w-3 h-3" />
                                      <span>Jadikan Tugas</span>
                                    </>
                                  )}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Exportable Marketing Brief for Claude */}
                {activeBrief.analysis.claudeMarketingBrief && (
                  <ClaudeBriefExport
                    brief={activeBrief.analysis.claudeMarketingBrief}
                    approvalStatus={activeBrief.approvalStatus}
                  />
                )}

                {/* Role Separation Boundary Note */}
                <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200 flex items-start gap-3 text-xs text-slate-600">
                  <Shield className="w-4 h-4 text-[#0A192F] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#0A192F]">
                      Pemisahan Tanggung Jawab Eksekusi
                    </p>
                    <p className="mt-1 leading-relaxed">
                      {activeBrief.analysis.socialMediaBoundaryNote}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
