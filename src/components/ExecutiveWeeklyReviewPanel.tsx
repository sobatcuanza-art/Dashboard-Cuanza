import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CeoApprovalStatus,
  CeoAssistantRecord,
  DashboardSummary,
  ExecutiveReportCadence,
  ExecutiveReviewRecord,
  HealthIndicatorStatus,
} from '../types.ts';
import {
  computeBusinessHealthIndicators,
  computeBusinessPerformance,
} from '../utils/executiveAnalytics.ts';
import {
  exportExecutiveReviewToExcelCsv,
  exportExecutiveReviewToPdf,
} from '../utils/biExport.ts';

interface ExecutiveWeeklyReviewPanelProps {
  section: 'performance-health' | 'weekly-review' | 'ceo-assistant';
  dashboardData: DashboardSummary | null;
  geminiConfigured: boolean;
  onGenerateReview: (payload: {
    cadence: ExecutiveReportCadence;
    periodStart: string;
    periodEnd: string;
    includeAi: boolean;
  }) => Promise<ExecutiveReviewRecord>;
  onApproveReview: (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
  onDeleteReview: (id: string) => Promise<void>;
  onAskCeoAssistant: (question: string) => Promise<CeoAssistantRecord>;
  onDeleteCeoAssistant: (id: string) => Promise<void>;
  onUpdateAutomation: (payload: {
    enabled?: boolean;
    hourLocal?: number;
  }) => Promise<void>;
  onRunAutomationNow: () => Promise<{
    status: 'success' | 'skipped' | 'error';
    message: string;
  }>;
}

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function healthBadgeStyle(status: HealthIndicatorStatus): string {
  switch (status) {
    case 'Sehat':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Perlu Perhatian':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Kritis':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

function approvalBadgeStyle(status: CeoApprovalStatus): string {
  switch (status) {
    case 'Disetujui CEO':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Perlu Revisi':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

const QUICK_CEO_QUESTIONS = [
  'Bagaimana performa bisnis Cuanza bulan ini dibanding pipeline yang ada?',
  'Di mana peluang pendapatan terbesar Cuanza saat ini berdasarkan data aktual?',
  'Prospek mana yang paling prioritas untuk dikejar minggu ini?',
  'Apa kendala terbesar yang menahan closing deal di pipeline saat ini?',
  'Produk Cuanza mana yang paling perlu difokuskan bulan depan?',
  'Apa 3 langkah prioritas utama yang harus diputuskan CEO untuk minggu depan?',
  'Bagaimana efektivitas pemasaran dan kampanye konten sosial kita sejauh ini?',
];

export const ExecutiveWeeklyReviewPanel: React.FC<
  ExecutiveWeeklyReviewPanelProps
> = ({
  section,
  dashboardData,
  geminiConfigured,
  onGenerateReview,
  onApproveReview,
  onDeleteReview,
  onAskCeoAssistant,
  onDeleteCeoAssistant,
  onUpdateAutomation,
  onRunAutomationNow,
}) => {
  const [comparisonMode, setComparisonMode] = useState<'monthly' | 'quarterly'>(
    'monthly'
  );

  // Weekly Review generator state
  const [cadence, setCadence] = useState<ExecutiveReportCadence>('Mingguan');
  const [periodStart, setPeriodStart] = useState<string>(() => daysAgoIso(6));
  const [periodEnd, setPeriodEnd] = useState<string>(() => todayIso());
  const [includeAi, setIncludeAi] = useState<boolean>(true);
  const [generatingReview, setGeneratingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [archiveFilter, setArchiveFilter] = useState<'Semua' | ExecutiveReportCadence>(
    'Semua'
  );
  const [selectedReviewId, setSelectedReviewId] = useState<string>('');
  const [ceoNoteDraft, setCeoNoteDraft] = useState<string>('');
  const [savingApproval, setSavingApproval] = useState(false);

  // Automation state
  const [automationBusy, setAutomationBusy] = useState(false);
  const [automationFeedback, setAutomationFeedback] = useState<string | null>(null);

  // CEO Assistant state
  const [question, setQuestion] = useState('');
  const [askingAssistant, setAskingAssistant] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  const leads = dashboardData?.leads ?? [];
  const performance = useMemo(
    () => computeBusinessPerformance(leads),
    [leads]
  );
  const healthIndicators = useMemo(
    () => (dashboardData ? computeBusinessHealthIndicators(dashboardData) : []),
    [dashboardData]
  );

  const allReviews = useMemo(
    () => [...(dashboardData?.executiveReviews ?? [])].reverse(),
    [dashboardData?.executiveReviews]
  );

  const filteredReviews = useMemo(() => {
    if (archiveFilter === 'Semua') return allReviews;
    return allReviews.filter((r) => r.cadence === archiveFilter);
  }, [allReviews, archiveFilter]);

  const activeReview: ExecutiveReviewRecord | null = useMemo(() => {
    if (filteredReviews.length === 0) return null;
    const found = filteredReviews.find((r) => r.id === selectedReviewId);
    return found ?? filteredReviews[0];
  }, [filteredReviews, selectedReviewId]);

  const assistantHistory = useMemo(
    () => [...(dashboardData?.ceoAssistantHistory ?? [])].reverse(),
    [dashboardData?.ceoAssistantHistory]
  );

  const automation = dashboardData?.weeklyAutomation;

  const handleCadenceChange = (next: ExecutiveReportCadence) => {
    setCadence(next);
    const end = todayIso();
    setPeriodEnd(end);
    if (next === 'Mingguan') {
      setPeriodStart(daysAgoIso(6));
    } else if (next === 'Bulanan') {
      setPeriodStart(`${end.slice(0, 7)}-01`);
    } else {
      const m = Number(end.slice(5, 7));
      const qStart = Math.floor((m - 1) / 3) * 3 + 1;
      setPeriodStart(`${end.slice(0, 4)}-${String(qStart).padStart(2, '0')}-01`);
    }
  };

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setGeneratingReview(true);
    try {
      const created = await onGenerateReview({
        cadence,
        periodStart,
        periodEnd,
        includeAi: includeAi && geminiConfigured,
      });
      setSelectedReviewId(created.id);
      setCeoNoteDraft('');
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Gagal membuat Tinjauan CMO.'
      );
    } finally {
      setGeneratingReview(false);
    }
  };

  const handleApprovalAction = async (
    reviewId: string,
    status: CeoApprovalStatus
  ) => {
    setSavingApproval(true);
    try {
      await onApproveReview(reviewId, status, ceoNoteDraft);
    } finally {
      setSavingApproval(false);
    }
  };

  const handleToggleAutomation = async () => {
    if (!automation) return;
    setAutomationBusy(true);
    setAutomationFeedback(null);
    try {
      await onUpdateAutomation({ enabled: !automation.enabled });
    } catch (err) {
      setAutomationFeedback(
        err instanceof Error ? err.message : 'Gagal mengubah status otomasi.'
      );
    } finally {
      setAutomationBusy(false);
    }
  };

  const handleRunAutomationNow = async () => {
    setAutomationBusy(true);
    setAutomationFeedback(null);
    try {
      const res = await onRunAutomationNow();
      setAutomationFeedback(res.message);
    } catch (err) {
      setAutomationFeedback(
        err instanceof Error ? err.message : 'Gagal menjalankan proses terjadwal.'
      );
    } finally {
      setAutomationBusy(false);
    }
  };

  const handleSubmitAssistant = async (promptText: string) => {
    const clean = promptText.trim();
    if (clean.length < 5) {
      setAssistantError('Masukkan pertanyaan minimal 5 karakter.');
      return;
    }
    setAssistantError(null);
    setAskingAssistant(true);
    try {
      await onAskCeoAssistant(clean);
      setQuestion('');
    } catch (err) {
      setAssistantError(
        err instanceof Error
          ? err.message
          : 'Gagal mendapatkan jawaban Asisten CEO AI.'
      );
    } finally {
      setAskingAssistant(false);
    }
  };

  if (section === 'performance-health') {
    const comparisonRows =
      comparisonMode === 'monthly'
        ? performance.monthlyComparison
        : performance.quarterlyComparison;

    return (
      <div className="space-y-6">
        {/* Product Line Performance */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                Performa Bisnis per Lini Layanan Cuanza
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pelatihan, Konsultasi Perencanaan Keuangan Personal, Corporate Financial Wellness, Kemitraan, dan Produk Lainnya
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {leads.length} total prospek CRM
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F6F9] text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Lini Layanan Cuanza</th>
                  <th className="py-3 px-4 text-right">Prospek</th>
                  <th className="py-3 px-4 text-right">Terkualifikasi</th>
                  <th className="py-3 px-4 text-right">Deal Berhasil</th>
                  <th className="py-3 px-4 text-right">Closing Rate</th>
                  <th className="py-3 px-4 text-right">Pendapatan Terkontrak</th>
                  <th className="py-3 px-4 text-right">Pendapatan Tertagih</th>
                  <th className="py-3 px-4 text-right">Weighted Pipeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {performance.productLines.map((row) => (
                  <tr key={row.productLine} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-[#0A192F]">
                      {row.productLine}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.totalLeads}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.qualifiedLeads}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.wonDeals}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.closingRatePercent}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                      {formatIDR(row.contractedRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatIDR(row.collectedRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A192F]">
                      {formatIDR(row.weightedPipeline)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Monthly & Quarterly Comparison */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                Perbandingan Kinerja Bulanan & Kuartalan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Memisahkan pendapatan aktual terkontrak, tertagih, dan weighted pipeline per periode
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-[#F4F6F9]">
              <button
                type="button"
                onClick={() => setComparisonMode('monthly')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  comparisonMode === 'monthly'
                    ? 'bg-[#0A192F] text-white'
                    : 'text-slate-600 hover:text-[#0A192F]'
                }`}
              >
                Perbandingan Bulanan
              </button>
              <button
                type="button"
                onClick={() => setComparisonMode('quarterly')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  comparisonMode === 'quarterly'
                    ? 'bg-[#0A192F] text-white'
                    : 'text-slate-600 hover:text-[#0A192F]'
                }`}
              >
                Perbandingan Kuartalan
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F6F9] text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4 text-right">Total Prospek</th>
                  <th className="py-3 px-4 text-right">Terkualifikasi</th>
                  <th className="py-3 px-4 text-right">Deal Berhasil</th>
                  <th className="py-3 px-4 text-right">Pendapatan Terkontrak</th>
                  <th className="py-3 px-4 text-right">Pendapatan Tertagih</th>
                  <th className="py-3 px-4 text-right">Weighted Pipeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {comparisonRows.map((row) => (
                  <tr key={row.periodKey} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-[#0A192F] font-mono tabular-nums">
                      {row.periodLabel}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.totalLeads}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.qualifiedLeads}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.wonDeals}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                      {formatIDR(row.contractedRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatIDR(row.collectedRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A192F]">
                      {formatIDR(row.weightedPipeline)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 6 Business Health Indicators */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#0A192F]" />
                <span>Indikator Kesehatan Bisnis Cuanza (6 Dimensi)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Penilaian transparan berbasis ambang terukur; menampilkan &ldquo;Data Belum Memadai&rdquo; jika bukti belum mencukupi
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {healthIndicators.map((ind) => (
              <div
                key={ind.id}
                className="rounded-xl border border-slate-200 p-4 bg-[#F4F6F9]/40 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#0A192F]">
                      {ind.label}
                    </h3>
                    <span
                      className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap shrink-0 ${healthBadgeStyle(
                        ind.status
                      )}`}
                    >
                      {ind.status}
                    </span>
                  </div>
                  <p className="font-mono tabular-nums text-base font-bold text-[#0A192F]">
                    {ind.metricValue}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {ind.evidence}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-200">
                  <span className="font-semibold text-slate-600">Ambang: </span>
                  {ind.thresholdRule}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (section === 'ceo-assistant') {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#0A192F]" />
                <span>Asisten CEO AI — Tanya Jawab Eksekutif Berbasis Data Nyata</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Semua jawaban memisahkan Data Terverifikasi, Interpretasi CMO, Asumsi/Keterbatasan Data, dan Rekomendasi Nyata.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold ${
                geminiConfigured
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {geminiConfigured ? 'Gemini CMO Siap' : 'GEMINI_API_KEY Belum Terpasang'}
            </span>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600">
              Pertanyaan Cepat CEO:
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_CEO_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={askingAssistant || !geminiConfigured}
                  onClick={() => void handleSubmitAssistant(q)}
                  className="text-left px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6F9] hover:bg-slate-200/70 text-xs text-[#0A192F] font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmitAssistant(question);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Tanyakan performa bulan ini, peluang pendapatan terbesar, kendala closing, atau prioritas minggu depan..."
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:border-[#0A192F]"
            />
            <button
              type="submit"
              disabled={askingAssistant || !geminiConfigured}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              {askingAssistant ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{askingAssistant ? 'Menganalisis...' : 'Tanya Asisten CEO'}</span>
            </button>
          </form>

          {assistantError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {assistantError}
            </div>
          )}
        </section>

        {/* Persisted Q&A History */}
        <section className="space-y-4">
          {assistantHistory.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm font-semibold text-[#0A192F]">
                Belum Ada Riwayat Tanya Jawab CEO
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Pilih salah satu pertanyaan cepat di atas atau tulis pertanyaan spesifik Anda untuk mendapatkan analisis berbasis catatan aktual Cuanza.
              </p>
            </div>
          ) : (
            assistantHistory.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-[#0A192F]">
                      {item.question}
                    </h3>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                      {item.periodLabel} · Dijawab {formatDateTime(item.askedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteCeoAssistant(item.id)}
                    aria-label="Hapus riwayat pertanyaan"
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-slate-200 bg-[#F4F6F9]/60 p-4 space-y-2">
                    <p className="text-xs font-bold text-[#0A192F]">
                      Data Terverifikasi
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                      {item.verifiedData.map((v, i) => (
                        <li key={i}>{v}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                    <p className="text-xs font-bold text-[#0A192F]">
                      Interpretasi Strategis CMO
                    </p>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {item.interpretation}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                    <p className="text-xs font-bold text-amber-900">
                      Asumsi & Batasan Data
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-amber-900/90">
                      {item.assumptions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 space-y-2">
                    <p className="text-xs font-bold text-emerald-900">
                      Rekomendasi Keputusan CEO
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-emerald-900">
                      {item.recommendations.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    );
  }

  // section === 'weekly-review'
  return (
    <div className="space-y-6">
      {/* Automation Banner + Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#0A192F]" />
              <span>Otomasi Tinjauan Mingguan Senin Pagi (Server-Side)</span>
            </h2>
            <p className="text-xs text-slate-600">
              Jadwal server setiap hari Senin pukul{' '}
              <span className="font-mono font-semibold">
                {String(automation?.hourLocal ?? 7).padStart(2, '0')}:00 WIB
              </span>{' '}
              ({automation?.timezone ?? 'Asia/Jakarta'}). Hanya berstatus berhasil jika proses server benar-benar menyimpan laporan baru.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={automationBusy}
              onClick={() => void handleToggleAutomation()}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                automation?.enabled
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {automation?.enabled ? 'Jadwal Aktif (Nonaktifkan)' : 'Jadwal Nonaktif (Aktifkan)'}
            </button>
            <button
              type="button"
              disabled={automationBusy}
              onClick={() => void handleRunAutomationNow()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {automationBusy ? 'Menjalankan...' : 'Jalankan Proses Terjadwal Sekarang'}
              </span>
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#F4F6F9]/70 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-slate-500 block">Status Eksekusi Terakhir</span>
            <span className="font-semibold text-[#0A192F]">
              {automation?.lastStatus === 'success'
                ? 'Berhasil'
                : automation?.lastStatus === 'error'
                  ? 'Gagal'
                  : automation?.lastStatus === 'skipped'
                    ? 'Dilewati'
                    : 'Menunggu Jadwal Pertama'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Percobaan / Sukses Terakhir</span>
            <span className="font-mono tabular-nums text-[#0A192F]">
              {formatDateTime(automation?.lastAttemptAt)} / {formatDateTime(automation?.lastSuccessAt)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Catatan Proses Server</span>
            <span className="text-slate-700">
              {automationFeedback || automation?.lastStatusMessage || '-'}
            </span>
          </div>
        </div>
      </section>

      {/* Manual Review Generator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="font-display text-base font-bold text-[#0A192F]">
            Buat Tinjauan Eksekutif CMO (On-Demand)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih periode laporan Mingguan, Bulanan, atau Kuartalan untuk analisis mendalam atas data aktual Cuanza
          </p>
        </div>

        <form
          onSubmit={handleCreateReview}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Periode Laporan
            </label>
            <select
              value={cadence}
              onChange={(e) =>
                handleCadenceChange(e.target.value as ExecutiveReportCadence)
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-[#0A192F] bg-white"
            >
              <option value="Mingguan">Mingguan</option>
              <option value="Bulanan">Bulanan</option>
              <option value="Kuartalan">Kuartalan</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tanggal Mulai
            </label>
            <input
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono text-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tanggal Akhir
            </label>
            <input
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono text-[#0A192F]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAi && geminiConfigured}
              disabled={!geminiConfigured}
              onChange={(e) => setIncludeAi(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>
              {geminiConfigured
                ? 'Sertakan Analisis AI Gemini'
                : 'Mode Data Terverifikasi (Tanpa Gemini)'}
            </span>
          </label>

          <button
            type="submit"
            disabled={generatingReview}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${generatingReview ? 'animate-spin' : ''}`}
            />
            <span>
              {generatingReview ? 'Menyusun Laporan...' : 'Buat Tinjauan Sekarang'}
            </span>
          </button>
        </form>

        {reviewError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {reviewError}
          </div>
        )}
      </section>

      {/* Historical Archive + Selected Report Viewer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Archive Sidebar */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="font-display text-sm font-bold text-[#0A192F]">
              Arsip Tinjauan ({filteredReviews.length})
            </h3>
            <select
              value={archiveFilter}
              onChange={(e) =>
                setArchiveFilter(
                  e.target.value as 'Semua' | ExecutiveReportCadence
                )
              }
              className="px-2.5 py-1 rounded border border-slate-300 text-xs text-[#0A192F]"
            >
              <option value="Semua">Semua</option>
              <option value="Mingguan">Mingguan</option>
              <option value="Bulanan">Bulanan</option>
              <option value="Kuartalan">Kuartalan</option>
            </select>
          </div>

          {filteredReviews.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Belum ada tinjauan tersimpan untuk filter ini. Buat laporan pertama di atas.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredReviews.map((rev) => {
                const isSelected = activeReview?.id === rev.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => {
                      setSelectedReviewId(rev.id);
                      setCeoNoteDraft(rev.ceoNote || '');
                    }}
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'border-[#0A192F] bg-[#0A192F]/5'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded border border-slate-300 bg-white text-[10px] font-bold text-[#0A192F]">
                        {rev.cadence}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${approvalBadgeStyle(
                          rev.approvalStatus
                        )}`}
                      >
                        {rev.approvalStatus}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#0A192F] line-clamp-2">
                      {rev.title}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500">
                      {rev.periodStart} s/d {rev.periodEnd} · {rev.generationMode}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Review Detail */}
        <div className="lg:col-span-8">
          {!activeReview ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-[#0A192F]">
                Belum Ada Tinjauan Eksekutif Dipilih
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Buat Tinjauan Mingguan, Bulanan, atau Kuartalan CMO untuk melihat ringkasan eksekutif, 3 rekomendasi prioritas, dan ekspor PDF/Excel.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              {/* Review Header & Exports */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-slate-200">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded border border-[#0A192F]/20 bg-[#0A192F] text-white text-[11px] font-semibold">
                      {activeReview.cadence}
                    </span>
                    <span className="px-2 py-0.5 rounded border border-slate-300 bg-[#F4F6F9] text-[#0A192F] text-[11px] font-semibold">
                      {activeReview.generationMode}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${approvalBadgeStyle(
                        activeReview.approvalStatus
                      )}`}
                    >
                      {activeReview.approvalStatus}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#0A192F]">
                    {activeReview.title}
                  </h3>
                  <p className="text-xs font-mono tabular-nums text-slate-500">
                    Periode: {activeReview.periodStart} s/d {activeReview.periodEnd} · Dibuat:{' '}
                    {formatDateTime(activeReview.generatedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => exportExecutiveReviewToPdf(activeReview)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Ekspor PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportExecutiveReviewToExcelCsv(activeReview)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0A192F] text-xs font-semibold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Ekspor Excel (CSV)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteReview(activeReview.id)}
                    aria-label="Hapus tinjauan"
                    className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Snapshot Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg border border-slate-200 bg-[#F4F6F9]/60">
                  <span className="text-[11px] text-slate-500 block">
                    Pendapatan Terkontrak
                  </span>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#16A34A]">
                    {formatIDR(activeReview.snapshotSummary.actualRevenue)}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-[#F4F6F9]/60">
                  <span className="text-[11px] text-slate-500 block">
                    Pendapatan Tertagih
                  </span>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#0A192F]">
                    {formatIDR(activeReview.snapshotSummary.collectedRevenue)}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-[#0A192F] bg-[#0A192F] text-white">
                  <span className="text-[11px] text-slate-300 block">
                    Weighted Pipeline
                  </span>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#FACC15]">
                    {formatIDR(activeReview.snapshotSummary.weightedPipeline)}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-[#F4F6F9]/60">
                  <span className="text-[11px] text-slate-500 block">
                    Prospek / Deal Berhasil
                  </span>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#0A192F]">
                    {activeReview.snapshotSummary.totalLeads} /{' '}
                    {activeReview.snapshotSummary.wonDeals}
                  </span>
                </div>
              </div>

              {/* Executive Summary */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Ringkasan Eksekutif
                </h4>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {activeReview.executiveSummary.businessCondition}
                </p>
                <p className="text-xs font-medium text-[#0A192F] bg-[#F4F6F9] p-3 rounded-lg border border-slate-200">
                  {activeReview.executiveSummary.revenueProgress}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/40 space-y-1.5">
                    <p className="text-xs font-bold text-emerald-900">
                      Pencapaian Periode Ini
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-emerald-900">
                      {activeReview.executiveSummary.achievements.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/40 space-y-1.5">
                    <p className="text-xs font-bold text-amber-900">
                      Tantangan Utama
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-amber-900">
                      {activeReview.executiveSummary.challenges.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Marketing, Sales, Partnership */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 space-y-1.5">
                  <h4 className="text-xs font-bold text-[#0A192F]">
                    2. Performa Pemasaran
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {activeReview.marketingPerformanceSummary}
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 space-y-1.5">
                  <h4 className="text-xs font-bold text-[#0A192F]">
                    3. Performa Penjualan
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {activeReview.salesPerformanceSummary}
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 space-y-1.5">
                  <h4 className="text-xs font-bold text-[#0A192F]">
                    4. Performa Kemitraan
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {activeReview.partnershipPerformanceSummary}
                  </p>
                </div>
              </div>

              {/* Business Opportunities */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  5. Peluang Bisnis Berpotensi Tinggi
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                  {activeReview.businessOpportunities.map((opp, i) => (
                    <li key={i}>{opp}</li>
                  ))}
                </ul>
              </div>

              {/* 3 Strategic Recommendations */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  6. 3 Rekomendasi Prioritas Minggu Berikutnya
                </h4>
                <div className="grid grid-cols-1 gap-3">
                  {activeReview.strategicRecommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-[#F4F6F9]/50 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#0A192F]">
                          {rec.priority}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-600">
                          <span className="px-2 py-0.5 rounded border border-slate-300 bg-white">
                            PJ: {rec.responsiblePerson}
                          </span>
                          <span className="px-2 py-0.5 rounded border border-slate-300 bg-white">
                            Tenggat: {rec.deadline}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-800 font-medium">
                        Tindakan: {rec.action}
                      </p>
                      <p className="text-xs text-slate-600">
                        Alasan: {rec.rationale}
                      </p>
                      <p className="text-xs text-emerald-700 font-medium">
                        Hasil Diharapkan: {rec.expectedOutcome}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verified Data vs Interpretation vs Assumptions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                <div className="p-3.5 rounded-lg border border-slate-200 bg-[#F4F6F9]/50 space-y-1.5">
                  <p className="text-xs font-bold text-[#0A192F]">
                    Data Terverifikasi
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-700">
                    {activeReview.verifiedData.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5">
                  <p className="text-xs font-bold text-[#0A192F]">
                    Interpretasi CMO
                  </p>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    {activeReview.interpretation}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/40 space-y-1.5">
                  <p className="text-xs font-bold text-amber-900">
                    Asumsi & Batasan
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-900">
                    {activeReview.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* CEO Approval Gate */}
              <div className="rounded-xl border border-slate-200 bg-[#F4F6F9]/70 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0A192F]" />
                  <h4 className="text-xs font-bold text-[#0A192F]">
                    Persetujuan Akhir CEO Ade
                  </h4>
                </div>
                <textarea
                  rows={2}
                  value={ceoNoteDraft}
                  onChange={(e) => setCeoNoteDraft(e.target.value)}
                  placeholder="Catatan atau arahan CEO Ade atas laporan tinjauan ini..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingApproval}
                    onClick={() =>
                      void handleApprovalAction(activeReview.id, 'Disetujui CEO')
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Setujui Tinjauan (CEO)</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingApproval}
                    onClick={() =>
                      void handleApprovalAction(activeReview.id, 'Perlu Revisi')
                    }
                    className="px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Minta Revisi
                  </button>
                  {activeReview.ceoNote && (
                    <span className="text-xs text-slate-600 ml-2">
                      Catatan tersimpan: &ldquo;{activeReview.ceoNote}&rdquo;
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
