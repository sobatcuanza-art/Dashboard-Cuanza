import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Globe,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  BookmarkPlus,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  History,
  FileCheck2,
  Sparkles,
} from 'lucide-react';
import { LeadScorePanel } from './LeadScorePanel.tsx';
import type {
  DashboardSummary,
  DiscoveredLeadCandidate,
  LeadCategory,
  LeadSearchCriteria,
  LeadSearchRecord,
} from '../types.ts';

interface LeadGeneratorViewProps {
  generatorType: LeadCategory;
  dashboardData: DashboardSummary | null;
  geminiConfigured: boolean;
  onDiscoverLeads: (payload: {
    generatorType: LeadCategory;
    criteria: LeadSearchCriteria;
  }) => Promise<{ searchRecord: LeadSearchRecord; dashboard: DashboardSummary }>;
  onDeleteSearch: (id: string) => Promise<void>;
  onSaveCandidateToLead: (
    candidate: DiscoveredLeadCandidate,
    generatorType: LeadCategory
  ) => Promise<void>;
  onOpenAddLead: () => void;
}

interface GeneratorConfig {
  badge: string;
  title: string;
  subtitle: string;
  targetsHint: string;
  privacyNotice?: string;
  defaultCriteria: LeadSearchCriteria;
  productOptions: string[];
  orgTypeOptions: string[];
  sizeOptions: string[];
  presets: { label: string; criteria: LeadSearchCriteria }[];
}

const GENERATOR_CONFIGS: Record<LeadCategory, GeneratorConfig> = {
  training: {
    badge: 'Akuisisi Pelatihan B2B & Institusi',
    title: 'Generator Prospek Pelatihan',
    subtitle:
      'Temukan perusahaan, bank, lembaga keuangan, universitas, koperasi, asosiasi profesi, serta departemen HR & Learning & Development yang membutuhkan pelatihan Cuanza.',
    targetsHint:
      'Layanan: Pelatihan Analisis Kredit, Literasi Finansial, Corporate Financial Wellness, Persiapan Pensiun, dan Lokakarya Perencanaan Keuangan.',
    defaultCriteria: {
      targetIndustry: 'Perbankan, Multifinance & Korporasi',
      organizationType: 'Perusahaan / Departemen HR & L&D',
      location: 'Jabodetabek & Surabaya, Indonesia',
      productService: 'Corporate Financial Wellness & Literasi Finansial',
      organizationSize: 'Menengah – Besar (100–5.000 karyawan)',
      keywords: 'HRD employee wellness training kredit literasi keuangan',
    },
    productOptions: [
      'Pelatihan Analisis Kredit',
      'Pelatihan Literasi Finansial',
      'Corporate Financial Wellness',
      'Program Persiapan Pensiun (MPP)',
      'Lokakarya Perencanaan Keuangan',
    ],
    orgTypeOptions: [
      'Perusahaan / Departemen HR & L&D',
      'Bank & Lembaga Keuangan',
      'Universitas & Perguruan Tinggi',
      'Koperasi Karyawan / Koperasi Kredit',
      'Asosiasi Profesi',
    ],
    sizeOptions: [
      'Semua Ukuran',
      'Kecil (< 100 anggota/karyawan)',
      'Menengah (100–500 anggota/karyawan)',
      'Besar (> 500 anggota/karyawan)',
    ],
    presets: [
      {
        label: 'Bank & Multifinance (Analisis Kredit)',
        criteria: {
          targetIndustry: 'Perbankan, BPR & Lembaga Pembiayaan',
          organizationType: 'Bank & Lembaga Keuangan',
          location: 'Jakarta, Bandung & Surabaya',
          productService: 'Pelatihan Analisis Kredit',
          organizationSize: 'Menengah (100–500 anggota/karyawan)',
          keywords: 'pelatihan analis kredit perbankan BPR multifinance L&D',
        },
      },
      {
        label: 'Korporasi HR & L&D (Financial Wellness)',
        criteria: {
          targetIndustry: 'Manufaktur, Teknologi & FMCG',
          organizationType: 'Perusahaan / Departemen HR & L&D',
          location: 'Jabodetabek & Kawasan Industri',
          productService: 'Corporate Financial Wellness',
          organizationSize: 'Besar (> 500 anggota/karyawan)',
          keywords: 'program kesejahteraan finansial karyawan HRD corporate training',
        },
      },
      {
        label: 'Program Persiapan Pensiun & Koperasi',
        criteria: {
          targetIndustry: 'BUMN, Energi & Koperasi Karyawan',
          organizationType: 'Koperasi Karyawan / Koperasi Kredit',
          location: 'Indonesia',
          productService: 'Program Persiapan Pensiun (MPP)',
          organizationSize: 'Besar (> 500 anggota/karyawan)',
          keywords: 'masa persiapan pensiun MPP pelatihan keuangan koperasi karyawan',
        },
      },
    ],
  },
  consultation: {
    badge: 'Akuisisi Komunitas & Kanal Konsultasi Publik',
    title: 'Generator Prospek Konsultasi',
    subtitle:
      'Temukan organisasi, komunitas, dan kanal akuisisi publik untuk layanan Perencanaan Keuangan Pribadi, Financial Checkup, Manajemen Utang, Keluarga, Pensiun, dan Dana Pendidikan.',
    targetsHint:
      'Target Kanal Publik: Komunitas Sandwich Generation, Parenting, Keluarga Muda, Persiapan Pensiun, Keuangan Pribadi, serta Kesehatan Mental & Keluarga.',
    privacyNotice:
      'Aturan Privasi Ketat: Sistem hanya mencari organisasi, komunitas, media, dan kanal akuisisi yang terlihat secara publik. Sistem TIDAK memprofilkan individu pribadi ataupun menyimpulkan kondisi finansial maupun kesehatan perorangan.',
    defaultCriteria: {
      targetIndustry: 'Komunitas Keluarga, Parenting & Kesehatan Mental',
      organizationType: 'Komunitas & Kanal Edukasi Publik',
      location: 'Indonesia (Nasional & Kota Besar)',
      productService: 'Financial Checkup & Perencanaan Keuangan Keluarga',
      organizationSize: 'Komunitas Aktif (> 1.000 anggota)',
      keywords: 'komunitas sandwich generation parenting keluarga muda literasi finansial',
    },
    productOptions: [
      'Perencanaan Keuangan Pribadi',
      'Financial Checkup',
      'Manajemen Utang & Arus Kas',
      'Perencanaan Keuangan Keluarga',
      'Perencanaan Dana Pensiun',
      'Perencanaan Dana Pendidikan Anak',
    ],
    orgTypeOptions: [
      'Komunitas Parenting & Keluarga Muda',
      'Komunitas Sandwich Generation',
      'Komunitas Kesehatan Mental & Kesejahteraan Keluarga',
      'Komunitas Persiapan Pensiun',
      'Komunitas & Media Keuangan Pribadi',
    ],
    sizeOptions: [
      'Semua Skala Komunitas',
      'Komunitas Lokal (200–1.000 anggota)',
      'Komunitas Menengah (1.000–10.000 anggota)',
      'Komunitas & Kanal Nasional (> 10.000 audiens)',
    ],
    presets: [
      {
        label: 'Komunitas Parenting & Keluarga Muda',
        criteria: {
          targetIndustry: 'Parenting, Keluarga & Pendidikan Anak',
          organizationType: 'Komunitas Parenting & Keluarga Muda',
          location: 'Jakarta, Tangerang, Bandung & Surabaya',
          productService: 'Perencanaan Dana Pendidikan Anak',
          organizationSize: 'Komunitas & Kanal Nasional (> 10.000 audiens)',
          keywords: 'komunitas parenting ibu muda keluarga dana pendidikan webinar',
        },
      },
      {
        label: 'Komunitas Sandwich Generation & Karier',
        criteria: {
          targetIndustry: 'Profesional Muda & Sandwich Generation',
          organizationType: 'Komunitas Sandwich Generation',
          location: 'Indonesia',
          productService: 'Financial Checkup',
          organizationSize: 'Komunitas Menengah (1.000–10.000 anggota)',
          keywords: 'komunitas sandwich generation manajemen utang perencanaan keuangan',
        },
      },
      {
        label: 'Kesejahteraan Mental & Keluarga',
        criteria: {
          targetIndustry: 'Kesehatan Mental & Family Wellness',
          organizationType: 'Komunitas Kesehatan Mental & Kesejahteraan Keluarga',
          location: 'Indonesia',
          productService: 'Perencanaan Keuangan Keluarga',
          organizationSize: 'Komunitas Menengah (1.000–10.000 anggota)',
          keywords: 'komunitas kesehatan mental family wellness stres finansial seminar',
        },
      },
    ],
  },
  partnership: {
    badge: 'Pengembangan Ekosistem & Kemitraan Strategis',
    title: 'Pipeline Kemitraan Strategis',
    subtitle:
      'Identifikasi mitra strategis potensial untuk model bagi hasil (revenue sharing), rujukan (referral), program co-branded, acara bersama, financial checkup, dan embedded financial planning.',
    targetsHint:
      'Target Mitra: Platform Parenting, Kesehatan Mental, Konsultan Pendidikan, Komunitas Pensiun, Komunitas Profesional, Penyedia Benefit Karyawan, Lembaga Keuangan, & Penyedia Pelatihan.',
    defaultCriteria: {
      targetIndustry: 'Employee Benefit, Edukasi & Kesejahteraan',
      organizationType: 'Platform Digital & Penyedia Benefit Karyawan',
      location: 'Indonesia',
      productService: 'Embedded Financial Planning & Program Co-Branded',
      organizationSize: 'Perusahaan / Platform Berkembang–Mapan',
      keywords: 'platform employee benefit parenting wellness konsultan pendidikan kemitraan',
    },
    productOptions: [
      'Program Co-Branded & Acara Bersama',
      'Financial Checkup Terintegrasi',
      'Embedded Financial Planning',
      'Skema Bagi Hasil (Revenue Sharing)',
      'Program Rujukan (Referral Partner)',
    ],
    orgTypeOptions: [
      'Penyedia Benefit Karyawan / HR Tech',
      'Platform Parenting & Keluarga',
      'Platform Kesehatan Mental',
      'Konsultan Pendidikan & Beasiswa',
      'Komunitas Pensiun & Profesional',
      'Lembaga Keuangan & Asuransi',
      'Penyedia Pelatihan & Sertifikasi',
    ],
    sizeOptions: [
      'Semua Skala Mitra',
      'Mitra Spesialis / Niche',
      'Platform Menengah (10rb–100rb pengguna)',
      'Ekosistem Besar (> 100rb pengguna)',
    ],
    presets: [
      {
        label: 'Penyedia Benefit Karyawan & HR Tech',
        criteria: {
          targetIndustry: 'HR Tech & Corporate Benefit',
          organizationType: 'Penyedia Benefit Karyawan / HR Tech',
          location: 'Indonesia',
          productService: 'Embedded Financial Planning',
          organizationSize: 'Platform Menengah (10rb–100rb pengguna)',
          keywords: 'employee benefit wellness platform HRIS Indonesia kemitraan',
        },
      },
      {
        label: 'Platform Parenting & Konsultan Pendidikan',
        criteria: {
          targetIndustry: 'Parenting & Konsultasi Pendidikan',
          organizationType: 'Platform Parenting & Keluarga',
          location: 'Indonesia',
          productService: 'Program Co-Branded & Acara Bersama',
          organizationSize: 'Ekosistem Besar (> 100rb pengguna)',
          keywords: 'platform parenting konsultan pendidikan perencanaan dana sekolah',
        },
      },
      {
        label: 'Platform Kesehatan Mental & Lembaga Keuangan',
        criteria: {
          targetIndustry: 'Mental Wellness & Jasa Keuangan',
          organizationType: 'Platform Kesehatan Mental',
          location: 'Indonesia',
          productService: 'Financial Checkup Terintegrasi',
          organizationSize: 'Platform Menengah (10rb–100rb pengguna)',
          keywords: 'platform kesehatan mental EAP employee assistance program Indonesia',
        },
      },
    ],
  },
};

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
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

export const LeadGeneratorView: React.FC<LeadGeneratorViewProps> = ({
  generatorType,
  dashboardData,
  geminiConfigured,
  onDiscoverLeads,
  onDeleteSearch,
  onSaveCandidateToLead,
  onOpenAddLead,
}) => {
  const config = GENERATOR_CONFIGS[generatorType];

  const [criteria, setCriteria] = useState<LeadSearchCriteria>(config.defaultCriteria);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeSearchId, setActiveSearchId] = useState<string | null>(null);
  const [savingCandidateId, setSavingCandidateId] = useState<string | null>(null);
  const [savedThisSession, setSavedThisSession] = useState<Record<string, boolean>>({});
  const [expandedScores, setExpandedScores] = useState<Record<string, boolean>>({});
  const [expandedDrafts, setExpandedDrafts] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setCriteria(GENERATOR_CONFIGS[generatorType].defaultCriteria);
    setError(null);
    setNotice(null);
    setActiveSearchId(null);
  }, [generatorType]);

  const searchesForType = useMemo(() => {
    const all = dashboardData?.leadSearches ?? [];
    return all.filter((s) => s.generatorType === generatorType);
  }, [dashboardData?.leadSearches, generatorType]);

  const activeSearch = useMemo(() => {
    if (searchesForType.length === 0) return null;
    if (activeSearchId) {
      return searchesForType.find((s) => s.id === activeSearchId) ?? searchesForType[0];
    }
    return searchesForType[0];
  }, [searchesForType, activeSearchId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSearching(true);
    try {
      const result = await onDiscoverLeads({
        generatorType,
        criteria,
      });
      setActiveSearchId(result.searchRecord.id);
      setNotice(
        `Riset selesai: ${result.searchRecord.candidates.length} kandidat ditemukan dan riwayat pencarian disimpan.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menjalankan pencarian prospek.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSaveCandidate = async (candidate: DiscoveredLeadCandidate) => {
    setError(null);
    setNotice(null);
    setSavingCandidateId(candidate.candidateId);
    try {
      await onSaveCandidateToLead(candidate, generatorType);
      setSavedThisSession((prev) => ({ ...prev, [candidate.candidateId]: true }));
      setNotice(
        `"${candidate.organizationName}" disimpan ke CRM Manajemen Prospek dengan skor ${candidate.leadScore.totalScore}/100.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan prospek.');
    } finally {
      setSavingCandidateId(null);
    }
  };

  const handleDeleteSearchClick = async (id: string) => {
    setError(null);
    try {
      await onDeleteSearch(id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus riwayat pencarian.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 tracking-wide">
            {config.badge}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight mt-1">
            {config.title}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">{config.subtitle}</p>
          <p className="text-xs text-slate-500 mt-1">{config.targetsHint}</p>
        </div>

        <button
          type="button"
          onClick={onOpenAddLead}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A192F] cursor-pointer whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Catat Prospek Manual</span>
        </button>
      </div>

      {/* Strict Privacy Compliance Banner for Consultation Lead Generator */}
      {config.privacyNotice && (
        <div className="rounded-xl bg-[#0A192F] text-white p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#FACC15] shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed text-slate-200">{config.privacyNotice}</p>
        </div>
      )}

      {!geminiConfigured && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800">
          Kunci API Gemini belum terpasang di sisi server. Konfigurasikan{' '}
          <span className="font-mono font-semibold">GEMINI_API_KEY</span> pada panel{' '}
          <span className="font-semibold">Settings &gt; Secrets</span> untuk mengaktifkan pencarian
          berbasis Google Search Grounding.
        </div>
      )}

      {/* Search Form Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0A192F]" />
              <span>Pencarian Prospek Berbasis Google Search & Skor CMO Gemini</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menggunakan penelusuran web real-time untuk menemukan organisasi nyata, kontak publik
              terbuka, dan skor 0–100 tanpa mengarang data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {config.presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setCriteria(preset.criteria)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6F9] hover:bg-slate-200/70 text-[11px] font-semibold text-[#0A192F] cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="lg-industry"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Industri / Sektor Target
              </label>
              <input
                id="lg-industry"
                type="text"
                required
                value={criteria.targetIndustry}
                onChange={(e) =>
                  setCriteria((prev) => ({ ...prev, targetIndustry: e.target.value }))
                }
                placeholder="Contoh: Perbankan & Multifinance"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label
                htmlFor="lg-orgtype"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Jenis Organisasi / Kanal
              </label>
              <input
                id="lg-orgtype"
                list="orgtype-suggestions"
                type="text"
                required
                value={criteria.organizationType}
                onChange={(e) =>
                  setCriteria((prev) => ({ ...prev, organizationType: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
              <datalist id="orgtype-suggestions">
                {config.orgTypeOptions.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="lg-location"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Lokasi / Cakupan Wilayah
              </label>
              <input
                id="lg-location"
                type="text"
                required
                value={criteria.location}
                onChange={(e) =>
                  setCriteria((prev) => ({ ...prev, location: e.target.value }))
                }
                placeholder="Contoh: Jakarta & Surabaya, Indonesia"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label
                htmlFor="lg-product"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Produk / Solusi Cuanza
              </label>
              <input
                id="lg-product"
                list="product-suggestions"
                type="text"
                required
                value={criteria.productService}
                onChange={(e) =>
                  setCriteria((prev) => ({ ...prev, productService: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
              <datalist id="product-suggestions">
                {config.productOptions.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="lg-size"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Ukuran Organisasi / Audiens
              </label>
              <select
                id="lg-size"
                value={criteria.organizationSize}
                onChange={(e) =>
                  setCriteria((prev) => ({ ...prev, organizationSize: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                {config.sizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                {!config.sizeOptions.includes(criteria.organizationSize) && (
                  <option value={criteria.organizationSize}>
                    {criteria.organizationSize}
                  </option>
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="lg-keywords"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kata Kunci Pencarian
              </label>
              <input
                id="lg-keywords"
                type="text"
                value={criteria.keywords}
                onChange={(e) =>
                  setCriteria((prev) => ({ ...prev, keywords: e.target.value }))
                }
                placeholder="Kata kunci program, topik, atau komunitas..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {notice}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500">
              Kontak pribadi tidak pernah dikarang. Jika kontak publik tidak ditemukan pada halaman
              resmi, sistem menandainya sebagai &ldquo;Tidak tersedia secara publik&rdquo;.
            </p>
            <button
              type="submit"
              disabled={searching || !geminiConfigured}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-bold text-[#0A192F] cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {searching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menelusuri & Menilai Prospek...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Cari Prospek via Google Search</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Results + Search History Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Saved Search History */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="font-display text-sm font-bold text-[#0A192F] flex items-center gap-2">
                <History className="w-4 h-4 text-[#0A192F]" />
                <span>Riwayat Riset Tersimpan</span>
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {searchesForType.length}
              </span>
            </div>

            {searchesForType.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada riwayat pencarian untuk kategori ini. Jalankan riset untuk menyimpan
                kandidat dan sumber web.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 mt-1">
                {searchesForType.map((s) => {
                  const isSelected = activeSearch?.id === s.id;
                  return (
                    <li
                      key={s.id}
                      className={`py-3 px-2 rounded-lg transition-colors ${
                        isSelected ? 'bg-[#0A192F] text-white mt-2' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveSearchId(s.id)}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <p
                            className={`text-xs font-semibold truncate ${
                              isSelected ? 'text-[#FACC15]' : 'text-[#0A192F]'
                            }`}
                          >
                            {s.criteria.productService || s.criteria.targetIndustry}
                          </p>
                          <p
                            className={`text-[11px] truncate mt-0.5 ${
                              isSelected ? 'text-slate-300' : 'text-slate-600'
                            }`}
                          >
                            {s.criteria.organizationType} · {s.criteria.location}
                          </p>
                          <p
                            className={`text-[11px] font-mono tabular-nums mt-1 ${
                              isSelected ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            {s.candidates.length} kandidat · {formatDateTime(s.researchedAt)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSearchClick(s.id)}
                          aria-label="Hapus riwayat riset"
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
        </aside>

        {/* Right: Active Search Results */}
        <div className="lg:col-span-8 space-y-5">
          {!activeSearch ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <div className="w-11 h-11 rounded-lg bg-[#F4F6F9] text-[#0A192F] flex items-center justify-center mx-auto mb-3">
                <Search className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-[#0A192F]">
                Belum Ada Hasil Pencarian Dipilih
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Isi parameter pencarian di atas lalu klik &ldquo;Cari Prospek via Google
                Search&rdquo; untuk menemukan organisasi nyata, skor kelayakan 0–100, dan draf
                pendekatan.
              </p>
            </div>
          ) : (
            <>
              {/* Grounding Metadata: Sources, Verified Facts, Assumptions */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#0A192F]">
                      Ringkasan Riset & Verifikasi Sumber Web
                    </h3>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                      Tanggal Riset: {formatDateTime(activeSearch.researchedAt)} ·{' '}
                      {activeSearch.candidates.length} kandidat ditemukan
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#0A192F] bg-[#FACC15]/30 px-2.5 py-1 rounded-md self-start">
                    Google Search Grounding Aktif
                  </span>
                </div>

                {/* Verified Facts vs Assumptions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Fakta Terverifikasi</span>
                    </p>
                    {activeSearch.verifiedFacts.length === 0 ? (
                      <p className="text-xs text-emerald-800">
                        Lihat fakta spesifik pada masing-masing kartu kandidat di bawah.
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs text-emerald-900 list-disc list-inside">
                        {activeSearch.verifiedFacts.map((fact, idx) => (
                          <li key={idx}>{fact}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Asumsi / Perlu Konfirmasi Lapangan</span>
                    </p>
                    {activeSearch.assumptions.length === 0 ? (
                      <p className="text-xs text-amber-800">
                        Kebutuhan spesifik tetap perlu dikonfirmasi saat pertemuan awal.
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs text-amber-900 list-disc list-inside">
                        {activeSearch.assumptions.map((assump, idx) => (
                          <li key={idx}>{assump}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Source Links */}
                <div>
                  <p className="text-xs font-semibold text-[#0A192F] mb-2">
                    Tautan Sumber Google Search ({activeSearch.sourceLinks.length})
                  </p>
                  {activeSearch.sourceLinks.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Tidak ada tautan sumber tambahan yang dikembalikan pada sesi riset ini.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeSearch.sourceLinks.map((src, idx) =>
                        isSafeHttpUrl(src.uri) ? (
                          <a
                            key={`${src.uri}-${idx}`}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-[#F4F6F9] hover:bg-slate-200/70 text-[11px] font-medium text-[#0A192F]"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[240px]">{src.title || src.uri}</span>
                          </a>
                        ) : null
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Candidate Cards */}
              {activeSearch.candidates.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                  <p className="text-sm font-semibold text-[#0A192F]">
                    Tidak Ada Kandidat Terverifikasi Ditemukan
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Coba perluas lokasi, kata kunci, atau jenis organisasi pada formulir pencarian.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {activeSearch.candidates.map((candidate) => {
                    const isSaved =
                      Boolean(candidate.isDuplicate) ||
                      Boolean(savedThisSession[candidate.candidateId]);
                    const isSaving = savingCandidateId === candidate.candidateId;
                    const showScore = expandedScores[candidate.candidateId] ?? true;
                    const showDraft = expandedDrafts[candidate.candidateId] ?? false;

                    return (
                      <article
                        key={candidate.candidateId}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                      >
                        {/* Top Header */}
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-slate-100">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-display text-base font-bold text-[#0A192F]">
                                {candidate.organizationName}
                              </h4>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                  candidate.verificationStatus === 'Terverifikasi Sumber Web'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {candidate.verificationStatus}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">
                              {[
                                candidate.organizationType,
                                candidate.industry,
                                candidate.location,
                                candidate.organizationSize,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <p className="text-[11px] text-slate-500">Skor Kelayakan</p>
                              <p className="font-mono tabular-nums text-lg font-bold text-[#0A192F]">
                                {candidate.leadScore.totalScore}/100
                              </p>
                            </div>

                            {isSaved ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-600">
                                <FileCheck2 className="w-3.5 h-3.5 text-[#16A34A]" />
                                <span>Sudah di CRM</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleSaveCandidate(candidate)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-xs font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
                              >
                                {isSaving ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <BookmarkPlus className="w-3.5 h-3.5 text-[#FACC15]" />
                                )}
                                <span>Simpan ke CRM Prospek</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Description & Key Metadata */}
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {candidate.description}
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-lg bg-[#F4F6F9] p-3 space-y-1">
                            <p className="font-semibold text-[#0A192F]">Potensi Kebutuhan</p>
                            <p className="text-slate-700 leading-relaxed">
                              {candidate.potentialNeeds}
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#F4F6F9] p-3 space-y-1">
                            <p className="font-semibold text-[#0A192F]">
                              Rekomendasi Solusi Cuanza
                            </p>
                            <p className="text-slate-700 leading-relaxed">
                              {candidate.recommendedCuanzaSolution}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border border-slate-200 rounded-lg p-3">
                          <div>
                            <p className="text-[11px] font-semibold text-slate-500">Situs Web</p>
                            {isSafeHttpUrl(candidate.website) ? (
                              <a
                                href={candidate.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#0A192F] font-medium hover:underline inline-flex items-center gap-1 mt-0.5 break-all"
                              >
                                <span>{candidate.website}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              <p className="text-slate-500 mt-0.5">Tidak tersedia secara publik</p>
                            )}
                          </div>

                          <div>
                            <p className="text-[11px] font-semibold text-slate-500">
                              Kontak Bisnis Publik
                            </p>
                            <p className="text-[#0A192F] mt-0.5 break-words">
                              {candidate.publicContact || 'Tidak tersedia secara publik'}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-semibold text-slate-500">
                              Sumber Riset & Tanggal
                            </p>
                            <div className="mt-0.5 space-y-0.5">
                              {isSafeHttpUrl(candidate.sourceUrl) ? (
                                <a
                                  href={candidate.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#0A192F] font-medium hover:underline inline-flex items-center gap-1 break-all"
                                >
                                  <span>Lihat Sumber Web</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              ) : (
                                <p className="text-slate-500">Riset pencarian web</p>
                              )}
                              <p className="text-[11px] font-mono tabular-nums text-slate-500">
                                {formatDateTime(candidate.researchDate)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Facts vs Assumptions per candidate */}
                        {(candidate.verifiedFacts.length > 0 ||
                          candidate.assumptions.length > 0) && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                              <p className="font-semibold text-emerald-900 mb-1">
                                Fakta Terverifikasi
                              </p>
                              <ul className="list-disc list-inside space-y-0.5 text-emerald-900">
                                {candidate.verifiedFacts.map((f, i) => (
                                  <li key={i}>{f}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
                              <p className="font-semibold text-amber-900 mb-1">
                                Asumsi yang Perlu Diverifikasi
                              </p>
                              <ul className="list-disc list-inside space-y-0.5 text-amber-900">
                                {candidate.assumptions.map((a, i) => (
                                  <li key={i}>{a}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}

                        {/* Toggle Buttons for Score Breakdown and AI Recommendation */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedScores((prev) => ({
                                ...prev,
                                [candidate.candidateId]: !showScore,
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F] hover:underline cursor-pointer"
                          >
                            {showScore ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {showScore
                                ? 'Sembunyikan Rincian Skor (0–100)'
                                : 'Lihat Rincian Skor (0–100)'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDrafts((prev) => ({
                                ...prev,
                                [candidate.candidateId]: !showDraft,
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F] hover:underline cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                            <span>
                              {showDraft
                                ? 'Tutup Rekomendasi & Draf Pendekatan AI'
                                : 'Lihat Rekomendasi & Draf Pendekatan AI'}
                            </span>
                          </button>
                        </div>

                        {showScore && <LeadScorePanel score={candidate.leadScore} />}

                        {showDraft && (
                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                              <span className="font-bold text-[#0A192F]">
                                Rekomendasi Pendekatan CMO Gemini
                              </span>
                              <span className="text-[11px] font-semibold text-[#D97706]">
                                Wajib Persetujuan CEO Ade Sebelum Dihubungi
                              </span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <p className="font-semibold text-slate-600">Relevansi</p>
                                <p className="text-[#0A192F] mt-0.5">
                                  {candidate.aiRecommendation.relevanceSummary}
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-600">Potensi Masalah</p>
                                <p className="text-[#0A192F] mt-0.5">
                                  {candidate.aiRecommendation.potentialProblem}
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-600">
                                  Model Penjualan / Kolaborasi
                                </p>
                                <p className="text-[#0A192F] mt-0.5">
                                  {candidate.aiRecommendation.salesOrCollaborationModel}
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-600">
                                  Langkah Pendekatan Awal
                                </p>
                                <p className="text-[#0A192F] mt-0.5">
                                  {candidate.aiRecommendation.firstApproach}
                                </p>
                              </div>
                            </div>
                            <div className="rounded-md bg-white border border-slate-200 p-3 space-y-1.5">
                              <p className="font-semibold text-[#0A192F]">
                                Draf {candidate.aiRecommendation.draftChannel}:{' '}
                                {candidate.aiRecommendation.draftSubject}
                              </p>
                              <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                                {candidate.aiRecommendation.draftMessage}
                              </p>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
