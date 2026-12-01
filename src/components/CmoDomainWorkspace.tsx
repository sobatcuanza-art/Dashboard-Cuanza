import React, { useMemo, useState } from 'react';
import {
  Globe2,
  Search,
  ExternalLink,
  Trash2,
  Plus,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  TrendingUp,
  BriefcaseBusiness,
  GraduationCap,
  Handshake,
  BarChart3,
} from 'lucide-react';
import type {
  CeoApprovalStatus,
  CmoDomainId,
  CmoReportRecord,
  DashboardSummary,
  LeadCategory,
  PipelineStage,
} from '../types.ts';
import { CeoApprovalBar, ClaudeBriefExport } from './ClaudeBriefExport.tsx';

interface DomainConfig {
  domain: CmoDomainId;
  title: string;
  subtitle: string;
  defaultUseSearch: boolean;
  allowSearchToggle: boolean;
  focusAreas: string[];
  quickQueries: string[];
  leadCategoryFilter?: LeadCategory;
  leadSectionTitle?: string;
}

const DOMAIN_CONFIGS: Record<CmoDomainId, DomainConfig> = {
  market_intelligence: {
    domain: 'market_intelligence',
    title: 'Intelijen Pasar & Kompetitor',
    subtitle:
      'Riset tren financial wellness Indonesia, kompetitor, kebutuhan pasar, dan sumber terverifikasi melalui Google Search.',
    defaultUseSearch: true,
    allowSearchToggle: true,
    focusAreas: [
      'Pasar Financial Wellness & Literasi Keuangan Indonesia',
      'Kompetitor Perencanaan Keuangan & Edukasi Finansial di Indonesia',
      'Kebutuhan HRD Terkait Kesejahteraan Finansial Karyawan',
      'Tren Persiapan Pensiun & Dana Pendidikan Keluarga Indonesia',
    ],
    quickQueries: [
      'Riset tren program corporate financial wellness di Indonesia dan penyedia utamanya saat ini.',
      'Analisis masalah keuangan terbesar generasi sandwich dan keluarga muda di Indonesia beserta celah pasar yang belum terlayani.',
    ],
  },
  b2b_partnership: {
    domain: 'b2b_partnership',
    title: 'Pengembangan Bisnis B2B & Kemitraan Strategis',
    subtitle:
      'Identifikasi perusahaan, HRD, universitas, komunitas, dan lembaga keuangan di Indonesia serta model kolaborasi saling menguntungkan.',
    defaultUseSearch: true,
    allowSearchToggle: true,
    focusAreas: [
      'Perusahaan & Departemen HR/HRD (Corporate Financial Wellness)',
      'Lembaga Keuangan, Bank & Multifinance (Pelatihan Analisis Kredit)',
      'Universitas & Komunitas Profesional',
      'Komunitas Parenting & Keluarga Indonesia',
    ],
    quickQueries: [
      'Identifikasi jenis organisasi, komunitas parenting/keluarga, dan asosiasi profesional aktif di Indonesia yang cocok untuk kemitraan webinar literasi keuangan.',
      'Rancang model kemitraan B2B saling menguntungkan dengan perusahaan dan lembaga keuangan untuk program Financial Checkup dan Pelatihan Analisis Kredit.',
    ],
    leadCategoryFilter: 'partnership',
    leadSectionTitle: 'Prospek Kemitraan Tercatat di Database',
  },
  training_strategy: {
    domain: 'training_strategy',
    title: 'Strategi Akuisisi Prospek Pelatihan',
    subtitle:
      'Strategi akuisisi peserta dan klien institusional untuk pelatihan literasi keuangan, corporate wellness, persiapan pensiun, dan analisis kredit.',
    defaultUseSearch: false,
    allowSearchToggle: true,
    focusAreas: [
      'Corporate Financial Wellness & Literasi Keuangan Karyawan',
      'Pelatihan Analisis Kredit untuk Lembaga Keuangan',
      'Program Persiapan Masa Pensiun (Pra-Purnabakti)',
      'Workshop Publik & Komunitas Profesional',
    ],
    quickQueries: [
      'Susun strategi akuisisi klien HRD untuk program Corporate Financial Wellness yang menekankan produktivitas karyawan dan solusi masalah finansial.',
      'Rancang strategi penawaran dan akuisisi klien institusional untuk Pelatihan Analisis Kredit di Indonesia.',
    ],
    leadCategoryFilter: 'training',
    leadSectionTitle: 'Prospek Pelatihan Tercatat di Database',
  },
  b2c_consultation: {
    domain: 'b2c_consultation',
    title: 'Strategi Akuisisi B2C & Prospek Konsultasi',
    subtitle:
      'Akuisisi segmen B2C (generasi sandwich, keluarga muda, pensiunan, orang tua) dengan menjual solusi masalah & hasil finansial nyata.',
    defaultUseSearch: false,
    allowSearchToggle: true,
    focusAreas: [
      'Generasi Sandwich & Keluarga Muda',
      'Individu Menghadapi Kesulitan Arus Kas & Utang',
      'Persiapan Masa Pensiun & Orang Tua Dana Pendidikan Anak',
      'Masyarakat Membutuhkan Financial Checkup & Panduan Finansial',
    ],
    quickQueries: [
      'Susun strategi akuisisi B2C untuk generasi sandwich yang memosisikan Financial Checkup sebagai solusi kebebasan arus kas, bukan sekadar konsultasi.',
      'Rancang alur penawaran layanan untuk orang tua yang merencanakan dana pendidikan anak dan persiapan pensiun.',
    ],
    leadCategoryFilter: 'consultation',
    leadSectionTitle: 'Prospek Konsultasi Tercatat di Database',
  },
  performance_analysis: {
    domain: 'performance_analysis',
    title: 'Evaluasi Kinerja Bisnis & Pipeline',
    subtitle:
      'Analisis berbasis data aktual dari database CUANZA CMO untuk mengevaluasi konversi, hambatan pipeline, dan prioritas perbaikan pendapatan.',
    defaultUseSearch: false,
    allowSearchToggle: false,
    focusAreas: [
      'Audit Menyeluruh KPI, Pipeline & Aktivitas Aktual',
      'Evaluasi Konversi Prospek Pelatihan, Konsultasi & Kemitraan',
      'Prioritas Percepatan Pendapatan 30 Hari ke Depan',
    ],
    quickQueries: [
      'Audit kinerja pipeline aktual saat ini berdasarkan data database dan tentukan langkah paling krusial untuk mempercepat konversi pendapatan.',
      'Evaluasi keseimbangan antara prospek Training, Konsultasi, dan Kemitraan yang tercatat serta tantang asumsi prioritas kami saat ini.',
    ],
  },
};

interface CmoDomainWorkspaceProps {
  domain: CmoDomainId;
  dashboardData: DashboardSummary | null;
  geminiConfigured: boolean;
  onGenerateReport: (payload: {
    domain: CmoDomainId;
    query: string;
    focusArea: string;
    useSearchGrounding: boolean;
  }) => Promise<CmoReportRecord>;
  onUpdateReportApproval: (
    id: string,
    status: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onCreateLead: (payload: {
    organization: string;
    contactName: string;
    category: LeadCategory;
    stage: PipelineStage;
    estimatedValue: number;
    notes: string;
  }) => Promise<void>;
  onOpenAddLead: () => void;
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

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export const CmoDomainWorkspace: React.FC<CmoDomainWorkspaceProps> = ({
  domain,
  dashboardData,
  geminiConfigured,
  onGenerateReport,
  onUpdateReportApproval,
  onDeleteReport,
  onCreateLead,
  onOpenAddLead,
}) => {
  const config = DOMAIN_CONFIGS[domain];
  const [focusArea, setFocusArea] = useState(config.focusAreas[0]);
  const [query, setQuery] = useState('');
  const [useSearch, setUseSearch] = useState(config.defaultUseSearch);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [savedOppKeys, setSavedOppKeys] = useState<Record<string, boolean>>({});

  // Sync focusArea/useSearch defaults when switching between domains
  React.useEffect(() => {
    setFocusArea(DOMAIN_CONFIGS[domain].focusAreas[0]);
    setUseSearch(DOMAIN_CONFIGS[domain].defaultUseSearch);
    setQuery('');
    setError(null);
    setSelectedReportId(null);
  }, [domain]);

  const domainReports = useMemo(() => {
    return (dashboardData?.cmoReports ?? []).filter((r) => r.domain === domain);
  }, [dashboardData, domain]);

  const activeReport = useMemo(() => {
    if (domainReports.length === 0) return null;
    return domainReports.find((r) => r.id === selectedReportId) ?? domainReports[0];
  }, [domainReports, selectedReportId]);

  const categoryLeads = useMemo(() => {
    if (!config.leadCategoryFilter) return [];
    return (dashboardData?.leads ?? []).filter(
      (l) => l.category === config.leadCategoryFilter
    );
  }, [dashboardData, config.leadCategoryFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (query.trim().length < 6) {
      setError('Masukkan arahan atau topik riset minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onGenerateReport({
        domain,
        query: query.trim(),
        focusArea,
        useSearchGrounding: useSearch,
      });
      setSelectedReportId(created.id);
      setQuery('');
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

  const handlePromoteOpportunityToLead = async (
    reportId: string,
    index: number,
    name: string,
    offer: string,
    sourceUrl?: string
  ) => {
    const key = `${reportId}:${index}`;
    if (savedOppKeys[key]) return;

    const category: LeadCategory =
      domain === 'training_strategy'
        ? 'training'
        : domain === 'b2c_consultation'
          ? 'consultation'
          : 'partnership';

    try {
      await onCreateLead({
        organization: name.slice(0, 120),
        contactName: 'Perlu Verifikasi PIC (Disetujui CEO)',
        category,
        stage: 'Baru',
        estimatedValue: 0,
        notes: `Solusi: ${offer}${sourceUrl ? ` | Sumber: ${sourceUrl}` : ''}`,
      });
      setSavedOppKeys((prev) => ({ ...prev, [key]: true }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan peluang ke CRM (kemungkinan duplikasi).'
      );
    }
  };

  const HeaderIcon =
    domain === 'market_intelligence'
      ? Globe2
      : domain === 'b2b_partnership'
        ? Handshake
        : domain === 'training_strategy'
          ? GraduationCap
          : domain === 'b2c_consultation'
            ? BriefcaseBusiness
            : BarChart3;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 tracking-wide flex items-center gap-1.5">
            <HeaderIcon className="w-3.5 h-3.5 text-[#0A192F]" />
            <span>Modul Intelijen CMO · Cuanza Indonesia</span>
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight mt-1 text-balance">
            {config.title}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">{config.subtitle}</p>
        </div>

        {config.leadCategoryFilter && (
          <button
            type="button"
            onClick={onOpenAddLead}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Catat Prospek Manual</span>
          </button>
        )}
      </div>

      {/* Query / Research Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {!geminiConfigured && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            GEMINI_API_KEY belum terkonfigurasi di server. Pastikan kunci tersedia di panel
            Settings &gt; Secrets.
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

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-3">
            <div>
              <label
                htmlFor="domain-focus"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Area Fokus
              </label>
              <select
                id="domain-focus"
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                {config.focusAreas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            {config.allowSearchToggle && (
              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F4F6F9] border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSearch}
                  onChange={(e) => setUseSearch(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span className="text-xs text-slate-700">
                  <strong className="block text-[#0A192F]">
                    Aktifkan Google Search Grounding
                  </strong>
                  Mengambil sumber web aktual & tautan rujukan terverifikasi tanpa mengarang data.
                </span>
              </label>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500">Contoh Arahan CEO:</p>
              {config.quickQueries.map((qq) => (
                <button
                  key={qq}
                  type="button"
                  onClick={() => setQuery(qq)}
                  className="w-full text-left text-xs text-[#0A192F] bg-[#F4F6F9] hover:bg-slate-200/70 border border-slate-200 rounded-lg px-3 py-2 transition-colors cursor-pointer"
                >
                  {qq}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 flex flex-col">
            <label
              htmlFor="domain-query"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Topik Riset atau Permintaan Analisis CMO
            </label>
            <textarea
              id="domain-query"
              rows={6}
              required
              minLength={6}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tuliskan pertanyaan bisnis, target organisasi/segmen, atau hipotesis yang ingin dianalisis oleh CMO Gemini..."
              className="flex-1 w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />

            <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-500">
                {domain === 'performance_analysis'
                  ? 'Menggunakan data database aktual Cuanza tanpa data buatan.'
                  : 'Semua rekomendasi berstatus Menunggu Persetujuan CEO Ade.'}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4" />
                <span>{submitting ? 'Menjalankan Riset CMO...' : 'Jalankan Analisis CMO'}</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Recorded Leads Table for Training / Consultation / Partnership */}
      {config.leadCategoryFilter && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0A192F]">
                {config.leadSectionTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hanya menampilkan prospek nyata yang telah tercatat atau disetujui CEO Ade
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {categoryLeads.length} prospek
            </span>
          </div>

          {categoryLeads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Belum ada prospek tercatat pada kategori ini. Prospek hanya masuk setelah dicatat
              manual atau disetujui oleh CEO Ade.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Organisasi / Klien</th>
                    <th className="py-2.5 px-4">Kontak PIC</th>
                    <th className="py-2.5 px-4">Tahap</th>
                    <th className="py-2.5 px-4 text-right">Estimasi Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {categoryLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-[#0A192F]">
                        {lead.organization}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{lead.contactName}</td>
                      <td className="py-3 px-4 font-medium text-[#0A192F]">{lead.stage}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A192F]">
                        {formatIDR(lead.estimatedValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Report Archive + Active Report */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0A192F]">
                Riwayat Riset & Laporan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Tersimpan di database internal</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {domainReports.length}
            </span>
          </div>

          {domainReports.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Belum ada laporan tersimpan untuk modul ini.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {domainReports.map((item) => {
                const isSelected = activeReport?.id === item.id;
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
                        onClick={() => setSelectedReportId(item.id)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p
                          className={`text-[11px] font-medium ${
                            isSelected ? 'text-[#FACC15]' : 'text-slate-500'
                          }`}
                        >
                          {item.approvalStatus} · {formatDateTime(item.researchedAt)}
                        </p>
                        <p
                          className={`text-sm font-semibold mt-1 line-clamp-2 ${
                            isSelected ? 'text-white' : 'text-[#0A192F]'
                          }`}
                        >
                          {item.report.title}
                        </p>
                        <p
                          className={`text-xs mt-1 truncate ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {item.focusArea}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteReport(item.id)}
                        aria-label={`Hapus laporan ${item.report.title}`}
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

        <div className="lg:col-span-8">
          {!activeReport ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm font-semibold text-[#0A192F]">
                Belum Ada Laporan Dipilih
              </p>
              <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto">
                Jalankan analisis CMO melalui formulir di atas untuk melihat hasil riset, fakta vs
                asumsi, skor prioritas peluang, serta Marketing Brief untuk Claude.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-slate-200 bg-[#0A192F] text-white">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span className="font-semibold text-[#FACC15]">
                    {activeReport.approvalStatus}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Tanggal Riset: {formatDateTime(activeReport.researchedAt)}</span>
                  {activeReport.useSearchGrounding && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Google Search Grounding Aktif</span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-xl font-bold mt-2 text-balance">
                  {activeReport.report.title}
                </h2>
                <p className="mt-1.5 text-xs text-slate-300">
                  Topik: &ldquo;{activeReport.query}&rdquo;
                </p>
              </div>

              <div className="p-6 space-y-6">
                {/* CEO Approval Gate */}
                <CeoApprovalBar
                  status={activeReport.approvalStatus}
                  ceoNote={activeReport.ceoNote}
                  approvedAt={activeReport.approvedAt}
                  onUpdateApproval={(status, note) =>
                    onUpdateReportApproval(activeReport.id, status, note)
                  }
                />

                {/* Executive Summary */}
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0A192F]">
                    Ringkasan Eksekutif
                  </h3>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {activeReport.report.executiveSummary}
                  </p>
                </div>

                {/* Grounding Source Links */}
                {activeReport.sourceLinks.length > 0 && (
                  <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0A192F]">
                        Sumber Riset Web Terverifikasi (Google Search)
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {activeReport.sourceLinks.length} tautan
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {activeReport.sourceLinks.map((src, idx) => (
                        <li key={idx}>
                          <a
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#0A192F] hover:underline break-all"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                            <span>{src.title}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Challenged Assumptions */}
                {activeReport.report.challengedAssumptions.length > 0 && (
                  <div className="p-4 rounded-lg bg-amber-50/70 border border-amber-200">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                      <h3>Asumsi Lemah yang Ditantang CMO</h3>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-amber-950">
                      {activeReport.report.challengedAssumptions.map((c, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono">—</span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Facts vs Assumptions vs Recommendations */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A192F]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                      <h3>Fakta Terverifikasi</h3>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                      {activeReport.report.verifiedFacts.map((f, idx) => (
                        <li key={idx}>• {f}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A192F]">
                      <HelpCircle className="w-3.5 h-3.5 text-[#D97706]" />
                      <h3>Asumsi</h3>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                      {activeReport.report.assumptions.map((a, idx) => (
                        <li key={idx}>? {a}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A192F]">
                      <TrendingUp className="w-3.5 h-3.5 text-[#0A192F]" />
                      <h3>Rekomendasi</h3>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                      {activeReport.report.recommendations.map((r, idx) => (
                        <li key={idx}>→ {r}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Prioritized Opportunities */}
                {activeReport.report.opportunities.length > 0 && (
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#0A192F] mb-3">
                      Peluang Terprioritas (Pendapatan, Kelayakan, Biaya & Waktu Konversi)
                    </h3>
                    <div className="space-y-3">
                      {activeReport.report.opportunities.map((opp, idx) => {
                        const savedKey = `${activeReport.id}:${idx}`;
                        const alreadySaved = Boolean(savedOppKeys[savedKey]);
                        const canPromote =
                          Boolean(config.leadCategoryFilter) &&
                          activeReport.approvalStatus === 'Disetujui CEO';

                        return (
                          <div
                            key={idx}
                            className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold text-[#0A192F]">
                                  {opp.name}
                                </h4>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {opp.typeOrSegment} · Solusi Cuanza: {opp.recommendedOffer}
                                </p>
                              </div>

                              {config.leadCategoryFilter && (
                                <button
                                  type="button"
                                  disabled={!canPromote || alreadySaved}
                                  onClick={() =>
                                    handlePromoteOpportunityToLead(
                                      activeReport.id,
                                      idx,
                                      opp.name,
                                      opp.recommendedOffer,
                                      opp.publicSourceUrl
                                    )
                                  }
                                  title={
                                    canPromote
                                      ? 'Simpan ke pipeline prospek aktif'
                                      : 'Memerlukan persetujuan CEO Ade terlebih dahulu'
                                  }
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                                    alreadySaved
                                      ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200'
                                      : canPromote
                                        ? 'bg-[#0A192F] hover:bg-[#132B54] text-white cursor-pointer'
                                        : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                  }`}
                                >
                                  {alreadySaved
                                    ? 'Tersimpan di Pipeline'
                                    : canPromote
                                      ? '+ Masukkan ke Pipeline'
                                      : 'Perlu Persetujuan CEO'}
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              <div>
                                <span className="font-semibold text-slate-700">
                                  Masalah Pelanggan:{' '}
                                </span>
                                <span className="text-slate-600">{opp.problemSolved}</span>
                              </div>
                              <div>
                                <span className="font-semibold text-slate-700">
                                  Hasil Finansial (Outcome):{' '}
                                </span>
                                <span className="text-slate-600">{opp.desiredOutcome}</span>
                              </div>
                            </div>

                            <p className="text-xs text-slate-700">
                              <span className="font-semibold text-[#0A192F]">
                                Skema Akuisisi / Kolaborasi:{' '}
                              </span>
                              {opp.collaborationOrAcquisitionModel}
                            </p>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                              <div>
                                <span className="text-slate-400 block">Potensi Pendapatan</span>
                                <span className="font-semibold text-[#0A192F]">
                                  {opp.priorityScore.revenuePotential}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Kelayakan</span>
                                <span className="font-semibold text-[#0A192F]">
                                  {opp.priorityScore.feasibility}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Estimasi Biaya</span>
                                <span className="font-semibold text-[#0A192F]">
                                  {opp.priorityScore.estimatedCost}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Waktu Konversi</span>
                                <span className="font-semibold text-[#0A192F]">
                                  {opp.priorityScore.timeToConversion}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Exportable Marketing Brief for Claude */}
                <ClaudeBriefExport
                  brief={activeReport.report.claudeMarketingBrief}
                  approvalStatus={activeReport.approvalStatus}
                />
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
