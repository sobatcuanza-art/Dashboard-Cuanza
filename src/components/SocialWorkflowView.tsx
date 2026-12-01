import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Edit3,
  FileCode2,
  FileText,
  History,
  MessageSquareWarning,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  BarChart3,
  Bot,
} from 'lucide-react';
import type {
  CampaignRecord,
  CustomerSegment,
  DashboardSummary,
  GeminiSocialFeedbackRecord,
  MarketingBriefRecord,
  SocialContentDraftRecord,
  SocialContentFormat,
  SocialContentStatus,
  SocialPlatform,
} from '../types.ts';
import {
  ALL_SOCIAL_FORMATS,
  ALL_SOCIAL_PLATFORMS,
  buildClaudeBriefJson,
  buildClaudeBriefMarkdown,
  buildClaudeInstructionsText,
  parseClaudeContentInput,
  triggerTextDownload,
} from '../utils/socialWorkflowFormats.ts';
import {
  SOCIAL_STATUS_LIST,
  SocialContentCalendarPanel,
  SocialPerformanceAndFeedbackPanel,
  statusBadgeClasses,
} from './SocialCalendarAndFeedbackPanel.tsx';

interface SocialWorkflowViewProps {
  dashboardData: DashboardSummary | null;
  geminiConfigured: boolean;
  anthropicConfigured: boolean;
  onGenerateBrief: (payload: {
    existingCampaignId?: string;
    campaignName: string;
    goalInput: string;
    targetSegment: CustomerSegment | 'Keduanya';
    productService: string;
    budgetHint: string;
    preferredPlatforms: SocialPlatform[];
  }) => Promise<MarketingBriefRecord>;
  onCreateManualBrief: (payload: Record<string, unknown>) => Promise<MarketingBriefRecord>;
  onDeleteBrief: (id: string) => Promise<void>;
  onImportDrafts: (payload: {
    importSource: 'JSON' | 'Markdown' | 'Manual';
    items: Array<Record<string, unknown>>;
    initialStatus?: 'Draf' | 'Diajukan Persetujuan';
  }) => Promise<void>;
  onGenerateViaClaudeApi: (payload: {
    briefId: string;
    platform: SocialPlatform;
    format: SocialContentFormat;
    count: number;
    startDate?: string;
  }) => Promise<void>;
  onEditDraft: (id: string, payload: Record<string, unknown>) => Promise<void>;
  onUpdateDraftStatus: (
    id: string,
    status: SocialContentStatus,
    ceoNote: string
  ) => Promise<void>;
  onDeleteDraft: (id: string) => Promise<void>;
  onImportPerformance: (rows: Array<Record<string, unknown>>) => Promise<void>;
  onDeletePerformance: (id: string) => Promise<void>;
  onRunGeminiFeedback: (
    campaignId: string | 'ALL'
  ) => Promise<GeminiSocialFeedbackRecord>;
  onDeleteFeedback: (id: string) => Promise<void>;
}

const CUANZA_SERVICES = [
  'Konsultasi Perencanaan Keuangan Personal',
  'Financial Checkup',
  'Pelatihan Literasi Keuangan',
  'Corporate Financial Wellness',
  'Program Persiapan Pensiun',
  'Pelatihan Analisis Kredit',
  'Perangkat Perencanaan Keuangan',
  'Kemitraan Strategis',
];

type SubTabId = 'brief' | 'import-review' | 'calendar' | 'performance';

export const SocialWorkflowView: React.FC<SocialWorkflowViewProps> = ({
  dashboardData,
  geminiConfigured,
  anthropicConfigured,
  onGenerateBrief,
  onCreateManualBrief,
  onDeleteBrief,
  onImportDrafts,
  onGenerateViaClaudeApi,
  onEditDraft,
  onUpdateDraftStatus,
  onDeleteDraft,
  onImportPerformance,
  onDeletePerformance,
  onRunGeminiFeedback,
  onDeleteFeedback,
}) => {
  const briefs = dashboardData?.marketingBriefs ?? [];
  const drafts = dashboardData?.socialDrafts ?? [];
  const performance = dashboardData?.socialPerformance ?? [];
  const feedbackHistory = dashboardData?.geminiSocialFeedback ?? [];
  const campaigns: CampaignRecord[] = dashboardData?.campaigns ?? [];

  const [activeTab, setActiveTab] = useState<SubTabId>('brief');

  // Brief state
  const [briefMode, setBriefMode] = useState<'gemini' | 'manual'>('gemini');
  const [existingCampaignId, setExistingCampaignId] = useState<string>('');
  const [campaignName, setCampaignName] = useState('');
  const [goalInput, setGoalInput] = useState('');
  const [targetSegment, setTargetSegment] = useState<CustomerSegment | 'Keduanya'>('B2C');
  const [productService, setProductService] = useState(CUANZA_SERVICES[1]);
  const [budgetHint, setBudgetHint] = useState('');
  const [preferredPlatforms, setPreferredPlatforms] = useState<SocialPlatform[]>([
    'Instagram',
    'TikTok',
  ]);
  // Extra manual brief fields
  const [manualProblem, setManualProblem] = useState('');
  const [manualOutcome, setManualOutcome] = useState('');
  const [manualKeyMsg, setManualKeyMsg] = useState('');
  const [manualCta, setManualCta] = useState('');
  const [manualTimeline, setManualTimeline] = useState('4 Minggu');

  const [briefBusy, setBriefBusy] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [selectedBriefId, setSelectedBriefId] = useState<string>('');
  const [copiedType, setCopiedType] = useState<string | null>(null);

  // Optional Claude API generation state
  const [claudePlatform, setClaudePlatform] = useState<SocialPlatform>('Instagram');
  const [claudeFormat, setClaudeFormat] = useState<SocialContentFormat>('Carousel');
  const [claudeCount, setClaudeCount] = useState<number>(2);
  const [claudeStartDate, setClaudeStartDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [claudeBusy, setClaudeBusy] = useState(false);
  const [claudeStatusMsg, setClaudeStatusMsg] = useState<string | null>(null);
  const [claudeError, setClaudeError] = useState<string | null>(null);

  // Import & Review state
  const [importTab, setImportTab] = useState<'JSON' | 'Markdown' | 'Manual'>('JSON');
  const [rawImportText, setRawImportText] = useState('');
  const [importFallbackCampaignId, setImportFallbackCampaignId] = useState('');
  const [importInitialStatus, setImportInitialStatus] = useState<
    'Draf' | 'Diajukan Persetujuan'
  >('Diajukan Persetujuan');
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  // Manual draft import form
  const [mCampaignId, setMCampaignId] = useState('');
  const [mTitle, setMTitle] = useState('');
  const [mPlatform, setMPlatform] = useState<SocialPlatform>('Instagram');
  const [mFormat, setMFormat] = useState<SocialContentFormat>('Carousel');
  const [mCaption, setMCaption] = useState('');
  const [mSlidesText, setMSlidesText] = useState('');
  const [mVideoScript, setMVideoScript] = useState('');
  const [mVisualDirection, setMVisualDirection] = useState('');
  const [mHashtags, setMHashtags] = useState('#Cuanza #KesehatanFinansial');
  const [mCta, setMCta] = useState('');
  const [mPublishDate, setMPublishDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [mPublishTime, setMPublishTime] = useState('19:00');

  // Review / Filter / Edit / Approval state
  const [reviewCampaignFilter, setReviewCampaignFilter] = useState('all');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<'all' | SocialContentStatus>('all');
  const [expandedDraftId, setExpandedDraftId] = useState<string | null>(null);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Record<string, unknown>>({});
  const [revisionNoteById, setRevisionNoteById] = useState<Record<string, string>>({});
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const selectedBrief =
    briefs.find((b) => b.id === selectedBriefId) ?? briefs[0] ?? null;

  const uniqueBriefCampaigns = useMemo(() => {
    const map = new Map<string, MarketingBriefRecord>();
    briefs.forEach((b) => {
      const prev = map.get(b.campaignId);
      if (!prev || b.version > prev.version) {
        map.set(b.campaignId, b);
      }
    });
    return Array.from(map.values());
  }, [briefs]);

  const parsedImportPreview = useMemo(() => {
    if (importTab === 'Manual' || !rawImportText.trim()) {
      return { items: [], warnings: [], error: null as string | null };
    }
    try {
      const res = parseClaudeContentInput(
        rawImportText,
        importTab,
        importFallbackCampaignId || selectedBrief?.campaignId || ''
      );
      return { items: res.items, warnings: res.warnings, error: null as string | null };
    } catch (err) {
      return {
        items: [],
        warnings: [],
        error: err instanceof Error ? err.message : 'Format belum valid.',
      };
    }
  }, [importTab, rawImportText, importFallbackCampaignId, selectedBrief]);

  const filteredDrafts = useMemo(() => {
    return drafts.filter((d) => {
      if (reviewCampaignFilter !== 'all' && d.campaignId !== reviewCampaignFilter) {
        return false;
      }
      if (reviewStatusFilter !== 'all' && d.status !== reviewStatusFilter) {
        return false;
      }
      return true;
    });
  }, [drafts, reviewCampaignFilter, reviewStatusFilter]);

  const togglePreferredPlatform = (p: SocialPlatform) => {
    setPreferredPlatforms((prev) =>
      prev.includes(p)
        ? prev.length > 1
          ? prev.filter((x) => x !== p)
          : prev
        : [...prev, p]
    );
  };

  const handleCreateBriefSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBriefError(null);
    setBriefBusy(true);
    try {
      const created =
        briefMode === 'gemini'
          ? await onGenerateBrief({
              existingCampaignId: existingCampaignId || undefined,
              campaignName,
              goalInput,
              targetSegment,
              productService,
              budgetHint,
              preferredPlatforms,
            })
          : await onCreateManualBrief({
              existingCampaignId: existingCampaignId || undefined,
              campaignName,
              businessObjective: goalInput,
              marketingObjective: goalInput,
              segment: targetSegment,
              targetAudience:
                targetSegment === 'B2B'
                  ? 'HR/HRD & Pengambil Keputusan Institusi Indonesia'
                  : 'Generasi Sandwich & Keluarga Muda Indonesia',
              customerProblem: manualProblem,
              desiredOutcome: manualOutcome,
              cuanzaService: productService,
              valueProposition:
                'Solusi kesehatan finansial Cuanza berbasis perbaikan arus kas & hasil terukur.',
              positioning: 'Mitra solusi finansial praktis, objektif, dan bebas produk tersembunyi',
              keyMessage: manualKeyMsg,
              theme: campaignName,
              platforms: preferredPlatforms,
              formats: ['Carousel', 'Video Pendek / Reels'],
              cta: manualCta || 'Mulai Financial Checkup bersama Cuanza',
              timeline: manualTimeline,
              successMetrics: ['Jumlah prospek terkualifikasi', 'Klik ke halaman Financial Checkup'],
              budgetRecommendation: budgetHint || 'Disesuaikan bertahap oleh CEO',
              claudeInstructions: goalInput,
            });
      setSelectedBriefId(created.id);
      setCampaignName('');
      setGoalInput('');
    } catch (err) {
      setBriefError(
        err instanceof Error ? err.message : 'Gagal membuat Marketing Brief.'
      );
    } finally {
      setBriefBusy(false);
    }
  };

  const handleCopyText = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedType(label);
    setTimeout(() => setCopiedType(null), 2200);
  };

  const handleClaudeApiGenerate = async () => {
    if (!selectedBrief) return;
    setClaudeError(null);
    setClaudeStatusMsg(null);
    setClaudeBusy(true);
    try {
      await onGenerateViaClaudeApi({
        briefId: selectedBrief.id,
        platform: claudePlatform,
        format: claudeFormat,
        count: claudeCount,
        startDate: claudeStartDate,
      });
      setClaudeStatusMsg(
        `${claudeCount} draf konten berhasil dihasilkan dari Claude API untuk kampanye ${selectedBrief.campaignId}. Buka tab Impor & Tinjau Konten untuk meninjau.`
      );
    } catch (err) {
      setClaudeError(
        err instanceof Error ? err.message : 'Gagal menghasilkan draf melalui Claude API.'
      );
    } finally {
      setClaudeBusy(false);
    }
  };

  const handleImportParsedSubmit = async () => {
    setImportError(null);
    setImportSuccess(null);
    if (importTab === 'Manual') return;
    if (parsedImportPreview.error) {
      setImportError(parsedImportPreview.error);
      return;
    }
    if (parsedImportPreview.items.length === 0) {
      setImportError('Tidak ada item konten valid untuk diimpor.');
      return;
    }
    setImportBusy(true);
    try {
      await onImportDrafts({
        importSource: importTab,
        items: parsedImportPreview.items as unknown as Array<Record<string, unknown>>,
        initialStatus: importInitialStatus,
      });
      setImportSuccess(
        `${parsedImportPreview.items.length} konten dari Claude (${importTab}) berhasil diimpor dan ditautkan ke Marketing Brief.`
      );
      setRawImportText('');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Gagal mengimpor konten.'
      );
    } finally {
      setImportBusy(false);
    }
  };

  const handleManualDraftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImportSuccess(null);
    const chosenCampaign =
      mCampaignId || uniqueBriefCampaigns[0]?.campaignId || '';
    if (!chosenCampaign) {
      setImportError('Buat Marketing Brief terlebih dahulu agar konten memiliki Campaign ID.');
      return;
    }
    setImportBusy(true);
    try {
      await onImportDrafts({
        importSource: 'Manual',
        initialStatus: importInitialStatus,
        items: [
          {
            campaignId: chosenCampaign,
            title: mTitle,
            platform: mPlatform,
            format: mFormat,
            caption: mCaption,
            carouselSlides: mSlidesText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean),
            videoScript: mVideoScript,
            visualDirection: mVisualDirection,
            hashtags: mHashtags,
            cta: mCta,
            proposedPublishDate: mPublishDate,
            proposedPublishTime: mPublishTime,
          },
        ],
      });
      setImportSuccess('Konten manual berhasil ditambahkan ke antrean tinjauan.');
      setMTitle('');
      setMCaption('');
      setMSlidesText('');
      setMVideoScript('');
      setMVisualDirection('');
      setMCta('');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Gagal menyimpan konten manual.'
      );
    } finally {
      setImportBusy(false);
    }
  };

  const beginEditDraft = (d: SocialContentDraftRecord) => {
    setEditingDraftId(d.id);
    setExpandedDraftId(d.id);
    setEditForm({
      title: d.title,
      platform: d.platform,
      format: d.format,
      caption: d.caption,
      carouselSlidesText: d.carouselSlides.join('\n'),
      videoScript: d.videoScript,
      visualDirection: d.visualDirection,
      hashtagsText: d.hashtags.join(' '),
      cta: d.cta,
      proposedPublishDate: d.proposedPublishDate,
      proposedPublishTime: d.proposedPublishTime || '',
      editNote: '',
    });
  };

  const handleSaveDraftEdit = async (draftId: string) => {
    setReviewError(null);
    setReviewBusyId(draftId);
    try {
      await onEditDraft(draftId, {
        title: editForm.title,
        platform: editForm.platform,
        format: editForm.format,
        caption: editForm.caption,
        carouselSlides: String(editForm.carouselSlidesText ?? '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        videoScript: editForm.videoScript,
        visualDirection: editForm.visualDirection,
        hashtags: String(editForm.hashtagsText ?? ''),
        cta: editForm.cta,
        proposedPublishDate: editForm.proposedPublishDate,
        proposedPublishTime: editForm.proposedPublishTime,
        editNote: editForm.editNote,
      });
      setEditingDraftId(null);
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan draf.'
      );
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleTransitionStatus = async (
    draftId: string,
    status: SocialContentStatus
  ) => {
    setReviewError(null);
    setReviewBusyId(draftId);
    try {
      await onUpdateDraftStatus(draftId, status, revisionNoteById[draftId] || '');
      if (status === 'Perlu Revisi') {
        setRevisionNoteById((prev) => ({ ...prev, [draftId]: '' }));
      }
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Gagal mengubah status konten.'
      );
    } finally {
      setReviewBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Role Separation Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight">
              Alur Kerja Konten: Gemini CMO ↔ Claude Social Media Manager
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Pemisahan peran strategis dan eksekusi konten dengan persetujuan akhir di tangan CEO Ade.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center shrink-0">
            <div className="px-3 py-2 rounded-lg bg-[#F4F6F9] border border-slate-200">
              <p className="text-[10px] font-semibold text-slate-500">Brief</p>
              <p className="font-mono tabular-nums text-base font-bold text-[#0A192F]">
                {briefs.length}
              </p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F4F6F9] border border-slate-200">
              <p className="text-[10px] font-semibold text-slate-500">Konten</p>
              <p className="font-mono tabular-nums text-base font-bold text-[#0A192F]">
                {drafts.length}
              </p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F4F6F9] border border-slate-200">
              <p className="text-[10px] font-semibold text-slate-500">Metrik</p>
              <p className="font-mono tabular-nums text-base font-bold text-[#16A34A]">
                {performance.length}
              </p>
            </div>
          </div>
        </div>

        {/* Role Separation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-slate-200">
          <div className="p-3.5 rounded-lg bg-[#0A192F] text-white space-y-1">
            <p className="text-[11px] font-bold text-[#FACC15]">
              1. GEMINI — CHIEF MARKETING OFFICER
            </p>
            <p className="text-xs text-slate-200 leading-relaxed">
              Riset pasar, strategi bisnis, segmentasi, tujuan kampanye, positioning,
              rekomendasi anggaran, brief kampanye, & evaluasi performa.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-1">
            <p className="text-[11px] font-bold text-[#0A192F]">
              2. CLAUDE — SOCIAL MEDIA MANAGER
            </p>
            <p className="text-xs text-slate-700 leading-relaxed">
              Perencanaan konten, copywriting, teks carousel, skrip video pendek/Reels/TikTok,
              arahan visual, kalender konten, & laporan metrik sosial.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
            <p className="text-[11px] font-bold text-emerald-900">
              3. ADE — CEO CUANZA (FINAL APPROVAL)
            </p>
            <p className="text-xs text-emerald-900 leading-relaxed">
              Meninjau, mengoreksi, meminta revisi, menyetujui konten, serta menentukan jadwal
              dan pencatatan publikasi manual.
            </p>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex flex-wrap gap-2 pt-2">
          {[
            { id: 'brief', label: '1. Brief Pemasaran & Ekspor ke Claude', icon: Sparkles },
            { id: 'import-review', label: '2. Impor Konten Claude & Persetujuan CEO', icon: Upload },
            { id: 'calendar', label: '3. Kalender Konten (Bulanan & Mingguan)', icon: Calendar },
            { id: 'performance', label: '4. Performa Sosial & Umpan Balik Gemini', icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as SubTabId)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: BRIEF GENERATOR & EXPORT TO CLAUDE */}
      {activeTab === 'brief' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                Buat Marketing Brief
              </h2>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setBriefMode('gemini')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                    briefMode === 'gemini'
                      ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  Gemini CMO
                </button>
                <button
                  type="button"
                  onClick={() => setBriefMode('manual')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                    briefMode === 'manual'
                      ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  Manual CEO
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateBriefSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                  Kampanye Terhubung (Opsional — untuk versi revisi brief)
                </label>
                <select
                  value={existingCampaignId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setExistingCampaignId(id);
                    const found = campaigns.find((c) => c.id === id);
                    if (found && !campaignName) setCampaignName(found.name);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                >
                  <option value="">Buat Campaign ID Baru Otomatis</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                  Nama Kampanye *
                </label>
                <input
                  type="text"
                  required
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="mis. Kampanye Anti Bocor Arus Kas Generasi Sandwich"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0A192F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                    Segmen Target
                  </label>
                  <select
                    value={targetSegment}
                    onChange={(e) =>
                      setTargetSegment(e.target.value as CustomerSegment | 'Keduanya')
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                  >
                    <option value="B2C">B2C</option>
                    <option value="B2B">B2B</option>
                    <option value="Keduanya">Keduanya (B2B & B2C)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                    Layanan Cuanza
                  </label>
                  <select
                    value={productService}
                    onChange={(e) => setProductService(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                  >
                    {CUANZA_SERVICES.map((svc) => (
                      <option key={svc} value={svc}>
                        {svc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                  Platform Prioritas
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_SOCIAL_PLATFORMS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePreferredPlatform(p)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                        preferredPlatforms.includes(p)
                          ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                          : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                  Tujuan Bisnis, Masalah Pelanggan & Arahan Kampanye *
                </label>
                <textarea
                  rows={4}
                  required
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  placeholder="Jelaskan masalah finansial audiens yang ingin diselesaikan dan target hasil bisnis kampanye ini..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0A192F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                  Indikasi Anggaran / Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={budgetHint}
                  onChange={(e) => setBudgetHint(e.target.value)}
                  placeholder="mis. Organik + boost Rp 3.000.000/bulan"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0A192F]"
                />
              </div>

              {briefMode === 'manual' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    value={manualProblem}
                    onChange={(e) => setManualProblem(e.target.value)}
                    placeholder="Masalah utama pelanggan..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    value={manualOutcome}
                    onChange={(e) => setManualOutcome(e.target.value)}
                    placeholder="Hasil finansial yang diinginkan..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    value={manualKeyMsg}
                    onChange={(e) => setManualKeyMsg(e.target.value)}
                    placeholder="Pesan kunci..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={manualCta}
                      onChange={(e) => setManualCta(e.target.value)}
                      placeholder="CTA..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                    <input
                      type="text"
                      value={manualTimeline}
                      onChange={(e) => setManualTimeline(e.target.value)}
                      placeholder="Linimasa..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>
              )}

              {briefError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {briefError}
                </div>
              )}

              <button
                type="submit"
                disabled={briefBusy || (briefMode === 'gemini' && !geminiConfigured)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-[#FACC15]" />
                <span>
                  {briefBusy
                    ? 'Menyusun Marketing Brief...'
                    : briefMode === 'gemini'
                      ? 'Buat Marketing Brief dengan Gemini CMO'
                      : 'Simpan Marketing Brief Manual'}
                </span>
              </button>
            </form>

            {/* Saved Briefs Selector */}
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <p className="text-xs font-bold text-[#0A192F]">
                Daftar Marketing Brief ({briefs.length})
              </p>
              {briefs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada Marketing Brief. Buat brief pertama untuk memulai alur kerja dengan Claude.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {briefs.map((b) => (
                    <div
                      key={b.id}
                      className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        selectedBrief?.id === b.id
                          ? 'bg-[#0A192F] text-white border-[#0A192F]'
                          : 'bg-[#F4F6F9] text-[#0A192F] border-slate-200 hover:bg-slate-100'
                      }`}
                      onClick={() => setSelectedBriefId(b.id)}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{b.campaignName}</p>
                        <p
                          className={`font-mono text-[10px] ${
                            selectedBrief?.id === b.id ? 'text-[#FACC15]' : 'text-slate-500'
                          }`}
                        >
                          {b.campaignId} · v{b.version} · {b.createdBy}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteBrief(b.id);
                        }}
                        aria-label="Hapus brief"
                        className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Brief Details + Export to Claude + Optional Claude API */}
          <div className="lg:col-span-7 space-y-5">
            {!selectedBrief ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                Pilih atau buat Marketing Brief di panel kiri untuk melihat detail lengkap serta
                opsi Ekspor ke Claude (JSON, Markdown, Clipboard, Instruksi Kampanye).
              </div>
            ) : (
              <>
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-slate-200">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#0A192F] text-[#FACC15] font-mono text-xs font-bold">
                          {selectedBrief.campaignId}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-xs font-semibold text-[#0A192F]">
                          Brief v{selectedBrief.version}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-semibold text-slate-700">
                          {selectedBrief.segment} · {selectedBrief.createdBy}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#0A192F] mt-2">
                        {selectedBrief.campaignName}
                      </h3>
                    </div>
                  </div>

                  {/* Export to Claude Toolbar */}
                  <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#0A192F]">
                        Ekspor Marketing Brief ke Claude (Skema Konsisten: cuanza-brief-v1)
                      </p>
                      {copiedType && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A]">
                          <Check className="w-3.5 h-3.5" />
                          Disalin ({copiedType})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText('JSON', buildClaudeBriefJson(selectedBrief))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:border-[#0A192F] text-xs font-semibold text-[#0A192F] cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5" />
                        <span>Salin JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          triggerTextDownload(
                            `${selectedBrief.campaignId}-v${selectedBrief.version}.json`,
                            buildClaudeBriefJson(selectedBrief),
                            'application/json'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:border-[#0A192F] text-xs font-semibold text-[#0A192F] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh .JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            'Markdown',
                            buildClaudeBriefMarkdown(selectedBrief)
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:border-[#0A192F] text-xs font-semibold text-[#0A192F] cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Salin Markdown</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          triggerTextDownload(
                            `${selectedBrief.campaignId}-v${selectedBrief.version}.md`,
                            buildClaudeBriefMarkdown(selectedBrief),
                            'text/markdown'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:border-[#0A192F] text-xs font-semibold text-[#0A192F] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh .MD</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            'Instruksi Claude',
                            buildClaudeInstructionsText(selectedBrief)
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-[#FACC15] text-xs font-semibold cursor-pointer"
                      >
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        <span>Salin Instruksi Kampanye untuk Claude</span>
                      </button>
                    </div>
                  </div>

                  {/* Brief Details Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {[
                      ['Tujuan Bisnis', selectedBrief.businessObjective],
                      ['Tujuan Pemasaran', selectedBrief.marketingObjective],
                      ['Audiens Target', selectedBrief.targetAudience],
                      ['Masalah Pelanggan', selectedBrief.customerProblem],
                      ['Hasil yang Diinginkan', selectedBrief.desiredOutcome],
                      ['Layanan Cuanza', selectedBrief.cuanzaService],
                      ['Proposisi Nilai', selectedBrief.valueProposition],
                      ['Positioning', selectedBrief.positioning],
                      ['Pesan Kunci', selectedBrief.keyMessage],
                      ['Tema Kampanye', selectedBrief.theme],
                      ['Call-to-Action (CTA)', selectedBrief.cta],
                      ['Linimasa & Anggaran', `${selectedBrief.timeline} · ${selectedBrief.budgetRecommendation}`],
                    ].map(([label, value]) => (
                      <div
                        key={String(label)}
                        className="p-3 rounded-lg border border-slate-200 bg-white space-y-1"
                      >
                        <p className="text-[11px] font-bold text-slate-500">{String(label)}</p>
                        <p className="text-slate-800 leading-relaxed">{value || '-'}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg border border-slate-200 space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-500">
                        Platform, Format & Metrik Keberhasilan
                      </p>
                      <p className="text-[#0A192F] font-semibold">
                        {selectedBrief.platforms.join(', ')} · {selectedBrief.formats.join(', ')}
                      </p>
                      <ul className="list-disc list-inside text-slate-700 space-y-0.5">
                        {selectedBrief.successMetrics.map((m, idx) => (
                          <li key={idx}>{m}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200 space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-500">
                        Instruksi Eksekusi untuk Claude
                      </p>
                      <p className="text-slate-700 leading-relaxed">
                        {selectedBrief.claudeInstructions}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Optional Server-Side Anthropic API Panel */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bot className="w-4 h-4 text-[#0A192F]" />
                      <h4 className="text-sm font-bold text-[#0A192F]">
                        Integrasi Opsional Claude API (Server-Side)
                      </h4>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                        anthropicConfigured
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                          : 'bg-slate-100 text-slate-600 border-slate-300'
                      }`}
                    >
                      {anthropicConfigured
                        ? 'Aktif di Server'
                        : 'Opsional · Tidak Terpasang (Gunakan Ekspor/Impor)'}
                    </span>
                  </div>

                  {!anthropicConfigured ? (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Kunci Anthropic API bersifat opsional dan tidak diperlukan untuk menjalankan
                      alur kerja ini. Anda dapat langsung menyalin/mengunduh Brief di atas ke
                      Claude, lalu mengimpor hasilnya di tab{' '}
                      <span className="font-semibold">2. Impor Konten Claude & Persetujuan CEO</span>.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Platform
                          </label>
                          <select
                            value={claudePlatform}
                            onChange={(e) =>
                              setClaudePlatform(e.target.value as SocialPlatform)
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          >
                            {ALL_SOCIAL_PLATFORMS.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Format
                          </label>
                          <select
                            value={claudeFormat}
                            onChange={(e) =>
                              setClaudeFormat(e.target.value as SocialContentFormat)
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          >
                            {ALL_SOCIAL_FORMATS.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Jumlah Draf
                          </label>
                          <select
                            value={claudeCount}
                            onChange={(e) => setClaudeCount(Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n} Konten
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Tanggal Mulai
                          </label>
                          <input
                            type="date"
                            value={claudeStartDate}
                            onChange={(e) => setClaudeStartDate(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={claudeBusy}
                        onClick={() => void handleClaudeApiGenerate()}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <Bot className="w-4 h-4 text-[#FACC15]" />
                        <span>
                          {claudeBusy
                            ? 'Menghasilkan Draf via Claude...'
                            : 'Hasilkan Draf Konten via Claude API'}
                        </span>
                      </button>

                      {claudeError && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                          {claudeError}
                        </div>
                      )}
                      {claudeStatusMsg && (
                        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                          {claudeStatusMsg}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CLAUDE CONTENT IMPORT + CEO APPROVAL QUEUE */}
      {activeTab === 'import-review' && (
        <div className="space-y-6">
          {/* Import Box */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A192F]">
                  Impor Konten dari Claude (JSON / Markdown / Input Manual)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Setiap konten divalidasi terhadap Campaign ID dan ditautkan ke Marketing Brief aslinya.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(['JSON', 'Markdown', 'Manual'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setImportTab(tab);
                      setImportError(null);
                      setImportSuccess(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      importTab === tab
                        ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {uniqueBriefCampaigns.length === 0 ? (
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Belum ada Marketing Brief terdaftar. Buat minimal 1 Marketing Brief di tab
                pertama agar konten Claude dapat ditautkan ke Campaign ID.
              </div>
            ) : importTab !== 'Manual' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Campaign ID Cadangan (jika blok {importTab} tidak mencantumkan campaignId)
                    </label>
                    <select
                      value={importFallbackCampaignId || selectedBrief?.campaignId || ''}
                      onChange={(e) => setImportFallbackCampaignId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                    >
                      {uniqueBriefCampaigns.map((b) => (
                        <option key={b.id} value={b.campaignId}>
                          {b.campaignId} — {b.campaignName} (v{b.version})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Status Awal Setelah Impor
                    </label>
                    <select
                      value={importInitialStatus}
                      onChange={(e) =>
                        setImportInitialStatus(
                          e.target.value as 'Draf' | 'Diajukan Persetujuan'
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                    >
                      <option value="Diajukan Persetujuan">
                        Diajukan Persetujuan CEO Ade
                      </option>
                      <option value="Draf">Draf</option>
                    </select>
                  </div>
                </div>

                <textarea
                  rows={8}
                  value={rawImportText}
                  onChange={(e) => setRawImportText(e.target.value)}
                  placeholder={
                    importTab === 'JSON'
                      ? `{\n  "campaignId": "${selectedBrief?.campaignId || 'CMP-202611-XXXX'}",\n  "items": [\n    {\n      "title": "3 Tanda Arus Kas Bocor di Keluarga Muda",\n      "platform": "Instagram",\n      "format": "Carousel",\n      "caption": "...",\n      "carouselSlides": ["Slide 1...", "Slide 2..."],\n      "visualDirection": "Navy #0A192F dan Kuning #FACC15",\n      "hashtags": ["#Cuanza", "#FinancialCheckup"],\n      "cta": "Cek kesehatan finansial Anda sekarang",\n      "proposedPublishDate": "${new Date().toISOString().slice(0, 10)}",\n      "proposedPublishTime": "19:00"\n    }\n  ]\n}`
                      : `# Konten 1: 3 Tanda Arus Kas Bocor\n- Campaign ID: ${selectedBrief?.campaignId || 'CMP-202611-XXXX'}\n- Platform: Instagram\n- Format: Carousel\n- Tanggal Usulan: ${new Date().toISOString().slice(0, 10)}\n- CTA: Mulai Financial Checkup\n- Hashtags: #Cuanza #KesehatanFinansial\n\n### Caption\nTulis caption di sini...\n\n### Slide Carousel\n- Slide 1: Hook\n- Slide 2: Solusi Cuanza\n\n### Arahan Visual\nDominan Navy #0A192F & Kuning #FACC15`
                  }
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs text-[#0A192F]"
                />

                {/* Parse Preview */}
                {rawImportText.trim() && (
                  <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-2 text-xs">
                    <p className="font-bold text-[#0A192F]">
                      Pratinjau Hasil Parsing ({parsedImportPreview.items.length} item)
                    </p>
                    {parsedImportPreview.error ? (
                      <p className="text-red-600">{parsedImportPreview.error}</p>
                    ) : (
                      <ul className="space-y-1">
                        {parsedImportPreview.items.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex flex-wrap items-center gap-2 text-slate-700"
                          >
                            <span className="font-mono font-bold text-[#0A192F]">
                              {item.campaignId || '(tanpa campaignId)'}
                            </span>
                            <span>·</span>
                            <span className="font-semibold">{item.title}</span>
                            <span className="text-slate-500">
                              ({item.platform} / {item.format} / {item.proposedPublishDate})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={importBusy || !rawImportText.trim() || Boolean(parsedImportPreview.error)}
                  onClick={() => void handleImportParsedSubmit()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4 text-[#FACC15]" />
                  <span>
                    {importBusy ? 'Mengimpor...' : 'Impor & Tautkan ke Brief Kampanye'}
                  </span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleManualDraftSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Kampanye *
                    </label>
                    <select
                      value={mCampaignId || uniqueBriefCampaigns[0]?.campaignId || ''}
                      onChange={(e) => setMCampaignId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      {uniqueBriefCampaigns.map((b) => (
                        <option key={b.id} value={b.campaignId}>
                          {b.campaignId} — {b.campaignName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Platform
                    </label>
                    <select
                      value={mPlatform}
                      onChange={(e) => setMPlatform(e.target.value as SocialPlatform)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      {ALL_SOCIAL_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Format
                    </label>
                    <select
                      value={mFormat}
                      onChange={(e) => setMFormat(e.target.value as SocialContentFormat)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      {ALL_SOCIAL_FORMATS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Judul Konten *
                    </label>
                    <input
                      type="text"
                      required
                      value={mTitle}
                      onChange={(e) => setMTitle(e.target.value)}
                      placeholder="Judul konten sosial..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                        Tanggal Usulan
                      </label>
                      <input
                        type="date"
                        value={mPublishDate}
                        onChange={(e) => setMPublishDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                        Jam
                      </label>
                      <input
                        type="text"
                        value={mPublishTime}
                        onChange={(e) => setMPublishTime(e.target.value)}
                        placeholder="19:00"
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Caption / Copywriting
                    </label>
                    <textarea
                      rows={4}
                      value={mCaption}
                      onChange={(e) => setMCaption(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Teks Slide Carousel (1 baris per slide)
                    </label>
                    <textarea
                      rows={4}
                      value={mSlidesText}
                      onChange={(e) => setMSlidesText(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Skrip Video / Reels / TikTok
                    </label>
                    <textarea
                      rows={3}
                      value={mVideoScript}
                      onChange={(e) => setMVideoScript(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                      Arahan Visual
                    </label>
                    <textarea
                      rows={3}
                      value={mVisualDirection}
                      onChange={(e) => setMVisualDirection(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={mCta}
                    onChange={(e) => setMCta(e.target.value)}
                    placeholder="Call-to-Action (CTA)..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    value={mHashtags}
                    onChange={(e) => setMHashtags(e.target.value)}
                    placeholder="#Cuanza #KesehatanFinansial"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={importBusy}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4 text-[#FACC15]" />
                  <span>{importBusy ? 'Menyimpan...' : 'Simpan Konten Manual'}</span>
                </button>
              </form>
            )}

            {importError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {importError}
              </div>
            )}
            {importSuccess && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {importSuccess}
              </div>
            )}
          </div>

          {/* Review, Edit & CEO Approval Queue */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0A192F]" />
                  <span>Antrean Tinjauan, Koreksi & Persetujuan CEO Ade ({filteredDrafts.length})</span>
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={reviewCampaignFilter}
                  onChange={(e) => setReviewCampaignFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="all">Semua Kampanye</option>
                  {uniqueBriefCampaigns.map((b) => (
                    <option key={b.id} value={b.campaignId}>
                      {b.campaignId} — {b.campaignName}
                    </option>
                  ))}
                </select>
                <select
                  value={reviewStatusFilter}
                  onChange={(e) =>
                    setReviewStatusFilter(e.target.value as 'all' | SocialContentStatus)
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="all">Semua Status</option>
                  {SOCIAL_STATUS_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {reviewError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {reviewError}
              </div>
            )}

            {filteredDrafts.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada draf konten pada filter ini.
              </p>
            ) : (
              <div className="space-y-4">
                {filteredDrafts.map((draft) => {
                  const isExpanded = expandedDraftId === draft.id;
                  const isEditing = editingDraftId === draft.id;
                  const busy = reviewBusyId === draft.id;

                  return (
                    <div
                      key={draft.id}
                      className="border border-slate-200 rounded-xl p-5 bg-white space-y-4"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-bold ${statusBadgeClasses(
                                draft.status
                              )}`}
                            >
                              {draft.status}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#0A192F] text-[#FACC15] font-mono text-[11px] font-semibold">
                              {draft.campaignId}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-slate-700">
                              Brief v{draft.briefVersion} · Revisi v{draft.revisionVersion}
                            </span>
                            <span className="text-xs font-semibold text-slate-600">
                              {draft.platform} · {draft.format} · Sumber: {draft.importSource}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-[#0A192F]">{draft.title}</h4>
                          <p className="font-mono text-xs text-slate-500">
                            Usulan Tayang: {draft.proposedPublishDate}
                            {draft.proposedPublishTime ? ` pukul ${draft.proposedPublishTime}` : ''}
                            {draft.approvedBy ? ` · Disetujui oleh ${draft.approvedBy}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDraftId(isExpanded ? null : draft.id)
                            }
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A192F] cursor-pointer"
                          >
                            {isExpanded ? 'Tutup Detail' : 'Lihat Detail & Riwayat'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingDraftId(null) : beginEditDraft(draft)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A192F] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{isEditing ? 'Batal Edit' : 'Koreksi / Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteDraft(draft.id)}
                            aria-label="Hapus draf"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {!isEditing && (
                        <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 text-xs text-slate-800 whitespace-pre-line">
                          {draft.caption || '(Tidak ada caption tertulis)'}
                        </div>
                      )}

                      {draft.ceoNote && (
                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                          <span className="font-bold">Catatan CEO Ade:</span> {draft.ceoNote}
                        </div>
                      )}

                      {isEditing && (
                        <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-300 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              value={String(editForm.title ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({ ...f, title: e.target.value }))
                              }
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:col-span-2"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="date"
                                value={String(editForm.proposedPublishDate ?? '')}
                                onChange={(e) =>
                                  setEditForm((f) => ({
                                    ...f,
                                    proposedPublishDate: e.target.value,
                                  }))
                                }
                                className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                              />
                              <input
                                type="text"
                                value={String(editForm.proposedPublishTime ?? '')}
                                onChange={(e) =>
                                  setEditForm((f) => ({
                                    ...f,
                                    proposedPublishTime: e.target.value,
                                  }))
                                }
                                placeholder="HH:MM"
                                className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            <textarea
                              rows={4}
                              value={String(editForm.caption ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({ ...f, caption: e.target.value }))
                              }
                              placeholder="Caption..."
                              className="p-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <textarea
                              rows={4}
                              value={String(editForm.carouselSlidesText ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({
                                  ...f,
                                  carouselSlidesText: e.target.value,
                                }))
                              }
                              placeholder="Slide carousel (1 baris per slide)..."
                              className="p-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <textarea
                              rows={3}
                              value={String(editForm.videoScript ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({
                                  ...f,
                                  videoScript: e.target.value,
                                }))
                              }
                              placeholder="Skrip video..."
                              className="p-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <textarea
                              rows={3}
                              value={String(editForm.visualDirection ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({
                                  ...f,
                                  visualDirection: e.target.value,
                                }))
                              }
                              placeholder="Arahan visual..."
                              className="p-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              value={String(editForm.cta ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({ ...f, cta: e.target.value }))
                              }
                              placeholder="CTA..."
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={String(editForm.hashtagsText ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({
                                  ...f,
                                  hashtagsText: e.target.value,
                                }))
                              }
                              placeholder="#Hashtag..."
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={String(editForm.editNote ?? '')}
                              onChange={(e) =>
                                setEditForm((f) => ({ ...f, editNote: e.target.value }))
                              }
                              placeholder="Catatan perubahan..."
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSaveDraftEdit(draft.id)}
                            className="px-4 py-2 rounded-lg bg-[#0A192F] text-[#FACC15] text-xs font-semibold cursor-pointer"
                          >
                            {busy ? 'Menyimpan...' : 'Simpan Koreksi Konten'}
                          </button>
                        </div>
                      )}

                      {isExpanded && !isEditing && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200">
                          {draft.carouselSlides.length > 0 && (
                            <div className="p-3 rounded-lg border border-slate-200 space-y-1">
                              <p className="font-bold text-[#0A192F]">Slide Carousel</p>
                              <ol className="list-decimal list-inside space-y-1 text-slate-700">
                                {draft.carouselSlides.map((s, idx) => (
                                  <li key={idx}>{s}</li>
                                ))}
                              </ol>
                            </div>
                          )}
                          {draft.videoScript && (
                            <div className="p-3 rounded-lg border border-slate-200 space-y-1">
                              <p className="font-bold text-[#0A192F]">Skrip Video</p>
                              <p className="text-slate-700 whitespace-pre-line">
                                {draft.videoScript}
                              </p>
                            </div>
                          )}
                          {draft.visualDirection && (
                            <div className="p-3 rounded-lg border border-slate-200 space-y-1">
                              <p className="font-bold text-[#0A192F]">Arahan Visual</p>
                              <p className="text-slate-700">{draft.visualDirection}</p>
                            </div>
                          )}
                          <div className="p-3 rounded-lg border border-slate-200 space-y-1">
                            <p className="font-bold text-[#0A192F]">CTA & Tagar</p>
                            <p className="text-slate-700">CTA: {draft.cta || '-'}</p>
                            <p className="font-mono text-slate-500">
                              {draft.hashtags.join(' ') || '-'}
                            </p>
                          </div>

                          <div className="md:col-span-2 p-3 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-2">
                            <p className="font-bold text-[#0A192F] flex items-center gap-1.5">
                              <History className="w-3.5 h-3.5" />
                              <span>Riwayat Persetujuan & Revisi</span>
                            </p>
                            <div className="space-y-1.5">
                              {draft.approvalHistory.map((h) => (
                                <div
                                  key={h.id}
                                  className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700"
                                >
                                  <span className="font-mono text-slate-500">
                                    {new Date(h.timestamp).toLocaleString('id-ID')}
                                  </span>
                                  <span className="font-semibold text-[#0A192F]">
                                    {h.actor}
                                  </span>
                                  <span>
                                    ({h.fromStatus} → {h.toStatus} · v{h.revisionVersion})
                                  </span>
                                  <span className="text-slate-600">— {h.note}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* CEO Ade Workflow Actions */}
                      <div className="pt-3 border-t border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                        <input
                          type="text"
                          value={revisionNoteById[draft.id] ?? ''}
                          onChange={(e) =>
                            setRevisionNoteById((prev) => ({
                              ...prev,
                              [draft.id]: e.target.value,
                            }))
                          }
                          placeholder="Catatan CEO Ade (wajib diisi saat memilih Perlu Revisi)..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-[#0A192F]"
                        />
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {draft.status === 'Draf' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleTransitionStatus(
                                  draft.id,
                                  'Diajukan Persetujuan'
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>Ajukan Persetujuan</span>
                            </button>
                          )}
                          {draft.status !== 'Diarsipkan' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleTransitionStatus(draft.id, 'Perlu Revisi')
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                            >
                              <MessageSquareWarning className="w-3 h-3" />
                              <span>Minta Revisi</span>
                            </button>
                          )}
                          {draft.status !== 'Disetujui' &&
                            draft.status !== 'Terjadwal' &&
                            draft.status !== 'Dipublikasikan' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleTransitionStatus(draft.id, 'Disetujui')
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Setujui (CEO Ade)</span>
                              </button>
                            )}
                          {draft.status === 'Disetujui' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleTransitionStatus(draft.id, 'Terjadwal')
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Calendar className="w-3 h-3" />
                              <span>Jadwalkan</span>
                            </button>
                          )}
                          {(draft.status === 'Disetujui' ||
                            draft.status === 'Terjadwal') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleTransitionStatus(draft.id, 'Dipublikasikan')
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-[#FACC15] text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>Tandai Dipublikasikan Manual</span>
                            </button>
                          )}
                          {draft.status !== 'Diarsipkan' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleTransitionStatus(draft.id, 'Diarsipkan')
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
                            >
                              Arsipkan
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CONTENT CALENDAR */}
      {activeTab === 'calendar' && (
        <SocialContentCalendarPanel
          drafts={drafts}
          briefs={briefs}
          onInspectDraft={(draft) => {
            setActiveTab('import-review');
            setExpandedDraftId(draft.id);
            setReviewCampaignFilter('all');
            setReviewStatusFilter('all');
          }}
          onUpdateStatus={onUpdateDraftStatus}
        />
      )}

      {/* TAB 4: PERFORMANCE IMPORT & GEMINI FEEDBACK LOOP */}
      {activeTab === 'performance' && (
        <SocialPerformanceAndFeedbackPanel
          briefs={briefs}
          drafts={drafts}
          performance={performance}
          feedbackHistory={feedbackHistory}
          geminiConfigured={geminiConfigured}
          onImportPerformance={onImportPerformance}
          onDeletePerformance={onDeletePerformance}
          onRunGeminiFeedback={onRunGeminiFeedback}
          onDeleteFeedback={onDeleteFeedback}
          onUseProposalForBrief={(proposalText) => {
            setGoalInput(proposalText);
            setExistingCampaignId('');
            setActiveTab('brief');
          }}
        />
      )}
    </div>
  );
};
