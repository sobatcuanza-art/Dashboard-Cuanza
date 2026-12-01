import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  Building2,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  GitBranch,
  Megaphone,
  RotateCcw,
  Share2,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ALL_LEAD_SOURCES,
  computeBiMetrics,
  defaultBiFilters,
  getCategoryProductLabel,
} from '../utils/biAnalytics.ts';
import {
  exportBiMetricsToExcelCsv,
  exportBiMetricsToPdf,
} from '../utils/biExport.ts';
import {
  AiBiAndReportsPanel,
  CampaignsAndPartnershipsTab,
} from './BiCampaignsAndReportsPanel.tsx';
import type {
  BiFilterState,
  BiInsightRecord,
  BiRevenueBreakdownItem,
  CampaignRecord,
  CampaignStatus,
  CeoApprovalStatus,
  DashboardSummary,
  LeadSourceChannel,
  ManagementReportRecord,
} from '../types.ts';

type BiSubTab =
  | 'overview-funnel'
  | 'revenue'
  | 'channels-segments'
  | 'campaigns-partners'
  | 'ai-bi'
  | 'management-reports';

type RevenueDimension =
  | 'byProduct'
  | 'bySegment'
  | 'byCustomer'
  | 'bySource'
  | 'byMonth'
  | 'byQuarter'
  | 'byPartner';

interface MarketingPerformanceBiViewProps {
  dashboardData: DashboardSummary | null;
  geminiConfigured: boolean;
  onCreateCampaign: (payload: {
    name: string;
    objective: string;
    audience: string;
    product: string;
    channel: LeadSourceChannel;
    segment: CampaignRecord['segment'];
    startDate: string;
    endDate: string;
    budget: number;
    actualSpend: number | null;
    status: CampaignStatus;
    notes: string;
  }) => Promise<void>;
  onUpdateCampaign: (
    id: string,
    payload: Partial<CampaignRecord>
  ) => Promise<void>;
  onDeleteCampaign: (id: string) => Promise<void>;
  onAskBi: (question: string, filters: BiFilterState) => Promise<BiInsightRecord>;
  onDeleteBiInsight: (id: string) => Promise<void>;
  onGenerateManagementReport: (payload: {
    reportType: 'Bulanan' | 'Kuartalan';
    title?: string;
    filters: BiFilterState;
    includeAiSummary: boolean;
  }) => Promise<ManagementReportRecord>;
  onApproveManagementReport: (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
  onDeleteManagementReport: (id: string) => Promise<void>;
}

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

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

const REVENUE_DIMENSIONS: { id: RevenueDimension; label: string }[] = [
  { id: 'byProduct', label: 'Per Produk / Layanan' },
  { id: 'bySegment', label: 'Per Segmen (B2B/B2C)' },
  { id: 'byCustomer', label: 'Per Pelanggan' },
  { id: 'bySource', label: 'Per Sumber Prospek' },
  { id: 'byMonth', label: 'Per Bulan' },
  { id: 'byQuarter', label: 'Per Kuartal' },
  { id: 'byPartner', label: 'Per Mitra' },
];

export const MarketingPerformanceBiView: React.FC<
  MarketingPerformanceBiViewProps
> = ({
  dashboardData,
  geminiConfigured,
  onCreateCampaign,
  onUpdateCampaign,
  onDeleteCampaign,
  onAskBi,
  onDeleteBiInsight,
  onGenerateManagementReport,
  onApproveManagementReport,
  onDeleteManagementReport,
}) => {
  const [subTab, setSubTab] = useState<BiSubTab>('overview-funnel');
  const [filters, setFilters] = useState<BiFilterState>(() => defaultBiFilters());
  const [revenueDimension, setRevenueDimension] =
    useState<RevenueDimension>('byProduct');

  const leads = useMemo(() => dashboardData?.leads ?? [], [dashboardData?.leads]);
  const proposals = useMemo(
    () => dashboardData?.proposals ?? [],
    [dashboardData?.proposals]
  );
  const campaigns = useMemo(
    () => dashboardData?.campaigns ?? [],
    [dashboardData?.campaigns]
  );
  const biInsights = useMemo(
    () => dashboardData?.biInsights ?? [],
    [dashboardData?.biInsights]
  );
  const managementReports = useMemo(
    () => dashboardData?.managementReports ?? [],
    [dashboardData?.managementReports]
  );

  // Derive available filter options from real records
  const availableOptions = useMemo(() => {
    const months = new Set<string>();
    const quarters = new Set<string>();
    const years = new Set<string>();
    const products = new Set<string>();

    for (const l of leads) {
      const ref = (
        l.stage === 'Berhasil'
          ? l.expectedClosingDate || l.updatedAt || l.createdAt
          : l.createdAt
      ).slice(0, 10);
      if (ref.length >= 7) {
        const yr = ref.slice(0, 4);
        const mo = Number(ref.slice(5, 7));
        years.add(yr);
        months.add(ref.slice(0, 7));
        if (Number.isFinite(mo) && mo >= 1 && mo <= 12) {
          quarters.add(`${yr}-Q${Math.ceil(mo / 3)}`);
        }
      }
      products.add(getCategoryProductLabel(l));
    }

    for (const p of proposals) {
      if (p.service) products.add(p.service);
    }

    return {
      months: Array.from(months).sort().reverse(),
      quarters: Array.from(quarters).sort().reverse(),
      years: Array.from(years).sort().reverse(),
      products: Array.from(products).sort(),
    };
  }, [leads, proposals]);

  const metrics = useMemo(
    () => computeBiMetrics({ leads, proposals, campaigns, filters }),
    [leads, proposals, campaigns, filters]
  );

  const revenueRows: BiRevenueBreakdownItem[] = metrics.revenue[revenueDimension];
  const maxFunnelCumulative = Math.max(
    1,
    metrics.funnel.steps[0]?.cumulativeReached ?? 0
  );

  const hasActiveFilter =
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    filters.month !== 'all' ||
    filters.quarter !== 'all' ||
    filters.year !== 'all' ||
    filters.product !== 'all' ||
    filters.segment !== 'all' ||
    filters.leadSource !== 'all' ||
    filters.campaignId !== 'all';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 tracking-wide flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[#0A192F]" />
            <span>
              Business Intelligence Terintegrasi · Sumber Data Tunggal CRM & Proposal
            </span>
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight mt-1">
            Performa Pemasaran & Business Intelligence
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#0A192F]" />
              <span>Periode Pelaporan:</span>
              <strong className="text-[#0A192F]">{metrics.periodLabel}</strong>
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500">
              Pembaruan Terakhir: {formatDateTime(metrics.lastUpdatedAt)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              exportBiMetricsToPdf(
                metrics,
                'Laporan Performa Pemasaran & BI Cuanza (Tampilan Aktif)'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Ekspor PDF</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportBiMetricsToExcelCsv(
                metrics,
                'Laporan Performa Pemasaran & BI Cuanza (Tampilan Aktif)'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0A192F] text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel (.csv)</span>
          </button>
        </div>
      </div>

      {/* Persistent Executive Filter Bar */}
      <section
        aria-label="Filter Periode dan Dimensi Business Intelligence"
        className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#0A192F]" />
            <span>Filter Dinamis Dasbor BI</span>
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => setFilters(defaultBiFilters())}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A192F] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Semua Filter</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters((p) => ({ ...p, dateFrom: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters((p) => ({ ...p, dateTo: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Bulan
            </label>
            <select
              value={filters.month}
              onChange={(e) =>
                setFilters((p) => ({ ...p, month: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="all">Semua Bulan</option>
              {availableOptions.months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Kuartal
            </label>
            <select
              value={filters.quarter}
              onChange={(e) =>
                setFilters((p) => ({ ...p, quarter: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="all">Semua Kuartal</option>
              {availableOptions.quarters.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Tahun
            </label>
            <select
              value={filters.year}
              onChange={(e) =>
                setFilters((p) => ({ ...p, year: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="all">Semua Tahun</option>
              {availableOptions.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Produk / Layanan
            </label>
            <select
              value={filters.product}
              onChange={(e) =>
                setFilters((p) => ({ ...p, product: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="all">Semua Produk & Layanan</option>
              {availableOptions.products.map((prod) => (
                <option key={prod} value={prod}>
                  {prod}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Segmen (B2B / B2C)
            </label>
            <select
              value={filters.segment}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  segment: e.target.value as BiFilterState['segment'],
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="all">Semua Segmen</option>
              <option value="B2B">B2B (Institusi / Korporasi)</option>
              <option value="B2C">B2C (Individu / Komunitas)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Sumber Prospek / Kanal
            </label>
            <select
              value={filters.leadSource}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  leadSource: e.target.value as BiFilterState['leadSource'],
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="all">Semua Kanal (11 Sumber)</option>
              {ALL_LEAD_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Kampanye
            </label>
            <select
              value={filters.campaignId}
              onChange={(e) =>
                setFilters((p) => ({ ...p, campaignId: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="all">Semua Kampanye</option>
              {campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.name} ({camp.channel})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Data Sufficiency Warnings */}
      {metrics.dataSufficiencyWarnings.length > 0 && (
        <div
          role="status"
          className="p-4 rounded-xl bg-amber-50/90 border border-amber-200 flex items-start gap-3"
        >
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-amber-900">
              Peringatan Kecukupan & Validasi Data Aktual
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-amber-800">
              {metrics.dataSufficiencyWarnings.map((warn, idx) => (
                <li key={idx}>{warn}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <nav
        aria-label="Submenu Business Intelligence"
        className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl"
      >
        {(
          [
            {
              id: 'overview-funnel',
              label: 'Ringkasan & Funnel',
              icon: <GitBranch className="w-3.5 h-3.5" />,
            },
            {
              id: 'revenue',
              label: 'Analisis Pendapatan',
              icon: <TrendingUp className="w-3.5 h-3.5" />,
            },
            {
              id: 'channels-segments',
              label: 'Kanal & B2B vs B2C',
              icon: <Share2 className="w-3.5 h-3.5" />,
            },
            {
              id: 'campaigns-partners',
              label: 'Kampanye & Kemitraan',
              icon: <Megaphone className="w-3.5 h-3.5" />,
            },
            {
              id: 'ai-bi',
              label: 'AI Business Intelligence',
              icon: <BrainCircuit className="w-3.5 h-3.5" />,
            },
            {
              id: 'management-reports',
              label: 'Laporan Manajemen',
              icon: <FileText className="w-3.5 h-3.5" />,
            },
          ] as { id: BiSubTab; label: string; icon: React.ReactNode }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                active
                  ? 'bg-[#0A192F] text-[#FACC15]'
                  : 'text-slate-600 hover:text-[#0A192F] hover:bg-slate-50'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: EXECUTIVE KPIs + LEAD FUNNEL */}
      {subTab === 'overview-funnel' && (
        <div className="space-y-6">
          {/* Executive KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              {
                label: 'Total Prospek',
                value: String(metrics.executiveKpis.totalLeads),
                sub: `Baru/Riset: ${metrics.executiveKpis.newLeads}`,
              },
              {
                label: 'Terkualifikasi',
                value: String(metrics.executiveKpis.qualifiedLeads),
                sub: `Rasio: ${metrics.executiveKpis.qualificationRatePercent}%`,
              },
              {
                label: 'Pertemuan',
                value: String(metrics.executiveKpis.meetingsCount),
                sub: 'Mencapai tahap pertemuan',
              },
              {
                label: 'Proposal Aktif/Terkirim',
                value: String(metrics.executiveKpis.proposalsCount),
                sub: formatIDR(metrics.executiveKpis.proposalValue),
              },
              {
                label: 'Deal Berhasil (Won)',
                value: String(metrics.executiveKpis.wonDeals),
                sub: `Closing: ${metrics.executiveKpis.overallClosingRatePercent}%`,
                accent: 'emerald',
              },
              {
                label: 'Tidak Lanjut (Lost)',
                value: String(metrics.executiveKpis.lostDeals),
                sub: 'Tercatat di CRM',
                accent: metrics.executiveKpis.lostDeals > 0 ? 'red' : undefined,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white border border-slate-200 rounded-xl p-4"
              >
                <p className="text-[11px] font-semibold text-slate-500">
                  {kpi.label}
                </p>
                <p
                  className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                    kpi.accent === 'emerald'
                      ? 'text-[#16A34A]'
                      : kpi.accent === 'red'
                        ? 'text-[#DC2626]'
                        : 'text-[#0A192F]'
                  }`}
                >
                  {kpi.value}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                  {kpi.sub}
                </p>
              </div>
            ))}
          </div>

          {/* Financial Headline Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <p className="text-xs font-bold text-emerald-900">
                Pendapatan Tertagih (Kas Masuk Aktual)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-900 mt-1">
                {formatIDR(metrics.executiveKpis.collectedRevenue)}
              </p>
              <p className="text-[11px] text-emerald-700 mt-1">
                Uang riil yang sudah dibayar klien pada deal Berhasil.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-bold text-[#0A192F]">
                Pendapatan Terkontrak (Deal Won)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#0A192F] mt-1">
                {formatIDR(metrics.executiveKpis.contractedRevenue)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Nilai kesepakatan kontrak final berstatus Berhasil.
              </p>
            </div>
            <div className="bg-[#0A192F] text-white rounded-xl p-4">
              <p className="text-xs font-bold text-[#FACC15]">
                Weighted Pipeline (Belum Direalisasi)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-white mt-1">
                {formatIDR(metrics.executiveKpis.weightedPipeline)}
              </p>
              <p className="text-[11px] text-slate-300 mt-1">
                Tidak dihitung sebagai pendapatan tertagih maupun terkontrak.
              </p>
            </div>
          </div>

          {/* Visual 8-Stage Lead Funnel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A192F]">
                  Funnel Prospek 8 Tahap & Analisis Drop-Off
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Menghitung prospek kumulatif yang mencapai tiap tahap serta mengidentifikasi
                  titik kebocoran terbesar.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums bg-[#F4F6F9] px-3 py-1.5 rounded-lg border border-slate-200 text-[#0A192F]">
                Drop-Off Terbesar:{' '}
                <strong className="text-[#DC2626]">
                  {metrics.funnel.biggestDropOffLabel} (
                  {metrics.funnel.biggestDropOffPercent}%)
                </strong>
              </div>
            </div>

            <div className="space-y-3">
              {metrics.funnel.steps.map((step, index) => {
                const widthPct = Math.max(
                  step.cumulativeReached > 0 ? 6 : 0,
                  Math.round((step.cumulativeReached / maxFunnelCumulative) * 100)
                );
                return (
                  <div
                    key={step.stage}
                    className="p-3.5 rounded-xl border border-slate-200 bg-[#F4F6F9]/40 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums text-[11px] font-bold px-2 py-0.5 rounded bg-[#0A192F] text-[#FACC15]">
                          {index + 1}
                        </span>
                        <span className="font-bold text-[#0A192F]">{step.stage}</span>
                        <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                          (Saat ini di tahap: {step.currentCount})
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-[11px]">
                        <span className="font-bold text-[#0A192F]">
                          Kumulatif: {step.cumulativeReached}
                        </span>
                        <span className="text-[#16A34A] font-semibold">
                          Konversi: {step.conversionFromPrevPercent}%
                        </span>
                        {index > 0 && (
                          <span
                            className={
                              step.dropOffPercent > 0
                                ? 'text-[#DC2626] font-semibold'
                                : 'text-slate-400'
                            }
                          >
                            Drop-Off: {step.dropOffCount} ({step.dropOffPercent}%)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="w-full h-2.5 bg-slate-200 rounded overflow-hidden">
                      <div
                        className="h-full bg-[#0A192F] transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>

                    <p className="text-[11px] text-slate-600">{step.improvementHint}</p>
                  </div>
                );
              })}
            </div>

            {metrics.funnel.recommendations.length > 0 && (
              <div className="p-4 rounded-xl bg-[#0A192F] text-white space-y-2">
                <p className="text-xs font-bold text-[#FACC15]">
                  Rekomendasi Perbaikan Konversi Funnel
                </p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-100">
                  {metrics.funnel.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REVENUE ANALYSIS */}
      {subTab === 'revenue' && (
        <div className="space-y-6">
          {/* 5 Strictly Separated Financial Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <p className="text-[11px] font-bold text-emerald-900">
                1. Pendapatan Tertagih
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-emerald-900 mt-1">
                {formatIDR(metrics.revenue.collectedRevenue)}
              </p>
              <p className="text-[11px] text-emerald-700 mt-1">
                Kas masuk aktual yang sudah dibayar klien.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] font-bold text-[#0A192F]">
                2. Pendapatan Terkontrak (Won)
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#0A192F] mt-1">
                {formatIDR(metrics.revenue.contractedRevenue)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Total nilai kontrak deal berstatus Berhasil.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] font-bold text-[#0A192F]">
                3. Nilai Proposal Aktif
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#0A192F] mt-1">
                {formatIDR(metrics.revenue.proposalValue)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Proposal dikirim/ditinjau & belum closing.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] font-bold text-[#D97706]">
                4. Weighted Pipeline
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#0A192F] mt-1">
                {formatIDR(metrics.revenue.weightedPipeline)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Estimasi deal aktif × probabilitas closing.
              </p>
            </div>
            <div className="bg-[#0A192F] text-white rounded-xl p-4">
              <p className="text-[11px] font-bold text-[#FACC15]">
                5. Proyeksi Total
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-white mt-1">
                {formatIDR(metrics.revenue.forecastTotal)}
              </p>
              <p className="text-[11px] text-slate-300 mt-1">
                Terkontrak + Weighted Pipeline (indikatif).
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A192F]">
                  Rincian Pendapatan & Pipeline Berdasarkan Dimensi
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Pilih dimensi untuk membandingkan kas tertagih, kontrak Won, dan
                  weighted pipeline secara terpisah.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {REVENUE_DIMENSIONS.map((dim) => (
                  <button
                    key={dim.id}
                    type="button"
                    onClick={() => setRevenueDimension(dim.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      revenueDimension === dim.id
                        ? 'bg-[#0A192F] text-[#FACC15]'
                        : 'bg-[#F4F6F9] text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    {dim.label}
                  </button>
                ))}
              </div>
            </div>

            {revenueRows.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-[#F4F6F9] border border-slate-200">
                <p className="text-sm font-semibold text-[#0A192F]">
                  Belum Ada Data untuk Dimensi Ini
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Tambahkan atau perbarui catatan prospek di CRM Pipeline Penjualan untuk
                  melihat rincian pendapatan.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-3 px-4">Dimensi</th>
                      <th className="py-3 px-4 text-center">Deal Won</th>
                      <th className="py-3 px-4 text-right">Pendapatan Tertagih (Kas)</th>
                      <th className="py-3 px-4 text-right">Pendapatan Terkontrak (Won)</th>
                      <th className="py-3 px-4 text-right">Weighted Pipeline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {revenueRows.map((row) => (
                      <tr key={row.label} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-[#0A192F]">
                          {row.label}
                        </td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums">
                          {row.dealCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatIDR(row.collectedRevenue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0A192F]">
                          {formatIDR(row.contractedRevenue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatIDR(row.weightedPipeline)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CHANNEL ANALYSIS + B2B VS B2C */}
      {subTab === 'channels-segments' && (
        <div className="space-y-6">
          {/* B2B vs B2C Comparison */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0A192F]" />
                <span>Perbandingan Kinerja Segmen B2B vs B2C</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Evaluasi volume prospek, rasio closing, rata-rata nilai deal, durasi siklus
                penjualan, dan pendapatan aktual kedua segmen.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  seg: metrics.b2bVsB2c.b2b,
                  title: 'Segmen B2B (Korporasi, Bank, Institusi, HRD)',
                  icon: <Building2 className="w-4 h-4 text-[#0A192F]" />,
                },
                {
                  seg: metrics.b2bVsB2c.b2c,
                  title: 'Segmen B2C (Individu, Keluarga, Komunitas)',
                  icon: <Users className="w-4 h-4 text-[#0A192F]" />,
                },
              ].map(({ seg, title, icon }) => (
                <div
                  key={seg.segment}
                  className="p-4 rounded-xl bg-[#F4F6F9]/70 border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <h3 className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
                      {icon}
                      <span>{title}</span>
                    </h3>
                    <span className="font-mono tabular-nums text-xs font-bold text-[#0A192F]">
                      Closing: {seg.closingRatePercent}%
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-500">Prospek</p>
                      <p className="font-bold font-mono tabular-nums text-[#0A192F]">
                        {seg.leads}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Terkualifikasi</p>
                      <p className="font-bold font-mono tabular-nums text-[#0A192F]">
                        {seg.qualifiedLeads}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Pertemuan / Prop</p>
                      <p className="font-bold font-mono tabular-nums text-[#0A192F]">
                        {seg.meetings} / {seg.proposals}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Deal Won</p>
                      <p className="font-bold font-mono tabular-nums text-[#16A34A]">
                        {seg.wonDeals}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Rata-rata Deal</p>
                      <p className="font-bold font-mono tabular-nums text-[#0A192F]">
                        {formatIDR(seg.averageDealValue)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Siklus Penjualan</p>
                      <p className="font-bold font-mono tabular-nums text-[#0A192F]">
                        {seg.averageSalesCycleDays !== null
                          ? `${seg.averageSalesCycleDays} hari`
                          : 'Belum ada'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                    <div>
                      <span className="text-slate-500 block">Tertagih (Kas)</span>
                      <strong className="text-emerald-700">
                        {formatIDR(seg.collectedRevenue)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Terkontrak</span>
                      <strong className="text-[#0A192F]">
                        {formatIDR(seg.contractedRevenue)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Weighted</span>
                      <strong className="text-slate-700">
                        {formatIDR(seg.weightedPipeline)}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-[#0A192F] text-white space-y-1">
              <p className="text-xs font-bold text-[#FACC15]">
                Rekomendasi Alokasi Sumber Daya Berbasis Bukti
              </p>
              <p className="text-xs text-slate-100 leading-relaxed">
                {metrics.b2bVsB2c.allocationRecommendation}
              </p>
            </div>
          </div>

          {/* 11-Channel Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                Analisis Kinerja 11 Kanal Akuisisi Prospek
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Melacak Instagram, TikTok, Facebook, LinkedIn, Website, WhatsApp,
                Referral, Kemitraan, Acara / Event, Direct Outreach, dan Lainnya.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-3 px-4">Kanal / Sumber</th>
                    <th className="py-3 px-4 text-center">Prospek</th>
                    <th className="py-3 px-4 text-center">Terkualifikasi</th>
                    <th className="py-3 px-4 text-center">Pertemuan</th>
                    <th className="py-3 px-4 text-center">Deal Won</th>
                    <th className="py-3 px-4 text-right">Pendapatan Terkontrak</th>
                    <th className="py-3 px-4 text-right">Kas Tertagih</th>
                    <th className="py-3 px-4 text-right">Kualifikasi %</th>
                    <th className="py-3 px-4 text-right">Closing %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {metrics.channels.map((ch) => (
                    <tr
                      key={ch.channel}
                      className={
                        ch.leads > 0
                          ? 'hover:bg-slate-50/70'
                          : 'text-slate-400 bg-slate-50/30'
                      }
                    >
                      <td className="py-3 px-4 font-semibold text-[#0A192F]">
                        {ch.channel}
                      </td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums">
                        {ch.leads}
                      </td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums">
                        {ch.qualifiedLeads}
                      </td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums">
                        {ch.meetings}
                      </td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums font-bold text-[#16A34A]">
                        {ch.wonDeals}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0A192F]">
                        {formatIDR(ch.contractedRevenue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {formatIDR(ch.collectedRevenue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {ch.qualificationRatePercent}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        {ch.closingRatePercent}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CAMPAIGNS & PARTNERSHIPS */}
      {subTab === 'campaigns-partners' && (
        <CampaignsAndPartnershipsTab
          metrics={metrics}
          onCreateCampaign={onCreateCampaign}
          onUpdateCampaign={onUpdateCampaign}
          onDeleteCampaign={onDeleteCampaign}
        />
      )}

      {/* TAB 5: AI BUSINESS INTELLIGENCE */}
      {subTab === 'ai-bi' && (
        <AiBiAndReportsPanel
          mode="ai-bi"
          metrics={metrics}
          filters={filters}
          geminiConfigured={geminiConfigured}
          biInsights={biInsights}
          managementReports={managementReports}
          onAskBi={onAskBi}
          onDeleteBiInsight={onDeleteBiInsight}
          onGenerateManagementReport={onGenerateManagementReport}
          onApproveManagementReport={onApproveManagementReport}
          onDeleteManagementReport={onDeleteManagementReport}
        />
      )}

      {/* TAB 6: MANAGEMENT REPORTS */}
      {subTab === 'management-reports' && (
        <AiBiAndReportsPanel
          mode="reports"
          metrics={metrics}
          filters={filters}
          geminiConfigured={geminiConfigured}
          biInsights={biInsights}
          managementReports={managementReports}
          onAskBi={onAskBi}
          onDeleteBiInsight={onDeleteBiInsight}
          onGenerateManagementReport={onGenerateManagementReport}
          onApproveManagementReport={onApproveManagementReport}
          onDeleteManagementReport={onDeleteManagementReport}
        />
      )}
    </div>
  );
};
