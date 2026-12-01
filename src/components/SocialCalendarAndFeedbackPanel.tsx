import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Sparkles,
  Trash2,
  Upload,
  AlertTriangle,
  ArrowRight,
  FileSpreadsheet,
  Plus,
} from 'lucide-react';
import type {
  GeminiSocialFeedbackRecord,
  MarketingBriefRecord,
  SocialContentDraftRecord,
  SocialContentStatus,
  SocialPerformanceRecord,
  SocialPlatform,
} from '../types.ts';
import {
  ALL_SOCIAL_PLATFORMS,
  parseSocialPerformanceInput,
} from '../utils/socialWorkflowFormats.ts';

export const SOCIAL_STATUS_LIST: SocialContentStatus[] = [
  'Draf',
  'Diajukan Persetujuan',
  'Perlu Revisi',
  'Disetujui',
  'Terjadwal',
  'Dipublikasikan',
  'Diarsipkan',
];

export function statusBadgeClasses(status: SocialContentStatus): string {
  switch (status) {
    case 'Draf':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    case 'Diajukan Persetujuan':
      return 'bg-amber-50 text-amber-800 border-amber-300';
    case 'Perlu Revisi':
      return 'bg-red-50 text-red-700 border-red-300';
    case 'Disetujui':
      return 'bg-emerald-50 text-emerald-700 border-emerald-300';
    case 'Terjadwal':
      return 'bg-sky-50 text-sky-800 border-sky-300';
    case 'Dipublikasikan':
      return 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]';
    case 'Diarsipkan':
      return 'bg-slate-200 text-slate-600 border-slate-300';
  }
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatIdr(val: number): string {
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`;
}

interface CalendarProps {
  drafts: SocialContentDraftRecord[];
  briefs: MarketingBriefRecord[];
  onInspectDraft: (draft: SocialContentDraftRecord) => void;
  onUpdateStatus: (
    id: string,
    status: SocialContentStatus,
    ceoNote: string
  ) => Promise<void>;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAY_NAMES_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const SocialContentCalendarPanel: React.FC<CalendarProps> = ({
  drafts,
  briefs,
  onInspectDraft,
  onUpdateStatus,
}) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly'>('monthly');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [platformFilter, setPlatformFilter] = useState<'all' | SocialPlatform>('all');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SocialContentStatus>('all');
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  const campaignOptions = useMemo(() => {
    const map = new Map<string, string>();
    briefs.forEach((b) => {
      if (!map.has(b.campaignId)) {
        map.set(b.campaignId, b.campaignName);
      }
    });
    drafts.forEach((d) => {
      if (!map.has(d.campaignId)) {
        map.set(d.campaignId, d.campaignId);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [briefs, drafts]);

  const filteredDrafts = useMemo(() => {
    return drafts.filter((d) => {
      if (platformFilter !== 'all' && d.platform !== platformFilter) return false;
      if (campaignFilter !== 'all' && d.campaignId !== campaignFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      return true;
    });
  }, [drafts, platformFilter, campaignFilter, statusFilter]);

  const draftsByDate = useMemo(() => {
    const map = new Map<string, SocialContentDraftRecord[]>();
    for (const d of filteredDrafts) {
      const key = d.proposedPublishDate || toIsoDate(new Date(d.createdAt));
      const existing = map.get(key) ?? [];
      existing.push(d);
      map.set(key, existing);
    }
    return map;
  }, [filteredDrafts]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + idx);
      return {
        date: d,
        iso: toIsoDate(d),
        inCurrentMonth: d.getMonth() === month,
      };
    });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const offset = (cursorDate.getDay() + 6) % 7;
    const monday = new Date(cursorDate);
    monday.setDate(cursorDate.getDate() - offset);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return {
        date: d,
        iso: toIsoDate(d),
      };
    });
  }, [cursorDate]);

  const todayIso = toIsoDate(new Date());

  const shiftPeriod = (direction: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'monthly') {
      next.setMonth(next.getMonth() + direction);
    } else {
      next.setDate(next.getDate() + direction * 7);
    }
    setCursorDate(next);
  };

  const handleQuickStatus = async (
    draft: SocialContentDraftRecord,
    nextStatus: SocialContentStatus
  ) => {
    setCalendarError(null);
    setStatusBusyId(draft.id);
    try {
      await onUpdateStatus(draft.id, nextStatus, '');
    } catch (err) {
      setCalendarError(
        err instanceof Error ? err.message : 'Gagal memperbarui status konten.'
      );
    } finally {
      setStatusBusyId(null);
    }
  };

  const periodLabel =
    viewMode === 'monthly'
      ? `${MONTH_NAMES_ID[cursorDate.getMonth()]} ${cursorDate.getFullYear()}`
      : `${weekDays[0].iso} s/d ${weekDays[6].iso}`;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0A192F] flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#0A192F]" />
              <span>Kalender Konten Media Sosial (Claude & Persetujuan CEO Ade)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Status <span className="font-semibold">Terjadwal</span> dan{' '}
              <span className="font-semibold">Dipublikasikan</span> hanya pencatatan status kerja.
              Aplikasi tidak mempublikasikan konten secara otomatis ke platform luar.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                viewMode === 'monthly'
                  ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Kalender Bulanan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                viewMode === 'weekly'
                  ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Kalender Mingguan
            </button>
          </div>
        </div>

        {/* Filters + Date Navigator */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label="Periode sebelumnya"
              className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 text-[#0A192F]" />
            </button>
            <div className="flex-1 text-center font-mono text-xs font-bold text-[#0A192F] bg-[#F4F6F9] py-2 px-3 rounded-lg border border-slate-200">
              {periodLabel}
            </div>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label="Periode berikutnya"
              className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 text-[#0A192F]" />
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date())}
              className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#0A192F] cursor-pointer"
            >
              Hari Ini
            </button>
          </div>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | SocialPlatform)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
          >
            <option value="all">Semua Platform</option>
            {ALL_SOCIAL_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
          >
            <option value="all">Semua Kampanye</option>
            {campaignOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} — {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | SocialContentStatus)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
          >
            <option value="all">Semua Status Konten</option>
            {SOCIAL_STATUS_LIST.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {calendarError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {calendarError}
          </div>
        )}
      </div>

      {viewMode === 'monthly' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 bg-[#0A192F] text-white text-xs font-semibold">
            {WEEKDAY_NAMES_ID.map((dayName) => (
              <div key={dayName} className="py-2.5 px-3 text-center border-r border-white/10 last:border-r-0">
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            {monthCells.map((cell) => {
              const dayItems = draftsByDate.get(cell.iso) ?? [];
              const isToday = cell.iso === todayIso;
              return (
                <div
                  key={cell.iso}
                  className={`min-h-[126px] p-2 border-b border-slate-200 flex flex-col gap-1.5 ${
                    cell.inCurrentMonth ? 'bg-white' : 'bg-[#F4F6F9]/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono text-xs font-semibold px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-[#FACC15] text-[#0A192F]'
                          : cell.inCurrentMonth
                            ? 'text-[#0A192F]'
                            : 'text-slate-400'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="font-mono text-[10px] text-slate-500">
                        {dayItems.length} item
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectDraft(item)}
                        className="w-full text-left p-1.5 rounded border border-slate-200 hover:border-[#0A192F] bg-[#F4F6F9] hover:bg-white transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-[#0A192F] truncate">
                            {item.platform}
                          </span>
                          <span
                            className={`text-[9px] font-semibold px-1 py-0.5 rounded border ${statusBadgeClasses(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-slate-800 truncate mt-0.5">
                          {item.title}
                        </p>
                        <p className="font-mono text-[9px] text-slate-500 truncate">
                          {item.proposedPublishTime ? `${item.proposedPublishTime} · ` : ''}
                          {item.campaignId}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day, idx) => {
            const dayItems = draftsByDate.get(day.iso) ?? [];
            const isToday = day.iso === todayIso;
            return (
              <div
                key={day.iso}
                className={`bg-white border rounded-xl p-3 flex flex-col gap-3 min-h-[280px] ${
                  isToday ? 'border-[#0A192F] ring-1 ring-[#FACC15]' : 'border-slate-200'
                }`}
              >
                <div className="pb-2 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#0A192F]">
                      {WEEKDAY_NAMES_ID[idx]}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">{day.iso}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-600">
                    {dayItems.length}
                  </span>
                </div>

                {dayItems.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Belum ada jadwal konten.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {dayItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg border border-slate-200 bg-[#F4F6F9] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-[#0A192F]">
                            {item.platform} · {item.format}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${statusBadgeClasses(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspectDraft(item)}
                          className="text-left text-xs font-semibold text-[#0A192F] hover:underline cursor-pointer block"
                        >
                          {item.title}
                        </button>
                        <p className="font-mono text-[10px] text-slate-500">
                          {item.campaignId} {item.proposedPublishTime ? `· ${item.proposedPublishTime}` : ''}
                        </p>

                        <div className="flex flex-wrap gap-1 pt-1">
                          {(item.status === 'Draf' ||
                            item.status === 'Diajukan Persetujuan' ||
                            item.status === 'Perlu Revisi') && (
                            <button
                              type="button"
                              disabled={statusBusyId === item.id}
                              onClick={() => void handleQuickStatus(item, 'Disetujui')}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Setujui CEO
                            </button>
                          )}
                          {item.status === 'Disetujui' && (
                            <button
                              type="button"
                              disabled={statusBusyId === item.id}
                              onClick={() => void handleQuickStatus(item, 'Terjadwal')}
                              className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-800 text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Jadwalkan
                            </button>
                          )}
                          {(item.status === 'Disetujui' || item.status === 'Terjadwal') && (
                            <button
                              type="button"
                              disabled={statusBusyId === item.id}
                              onClick={() => void handleQuickStatus(item, 'Dipublikasikan')}
                              className="px-2 py-1 rounded bg-[#0A192F] hover:bg-[#132B54] text-[#FACC15] text-[10px] font-semibold cursor-pointer"
                            >
                              Tandai Tayang
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface PerformanceAndFeedbackProps {
  briefs: MarketingBriefRecord[];
  drafts: SocialContentDraftRecord[];
  performance: SocialPerformanceRecord[];
  feedbackHistory: GeminiSocialFeedbackRecord[];
  geminiConfigured: boolean;
  onImportPerformance: (rows: Array<Record<string, unknown>>) => Promise<void>;
  onDeletePerformance: (id: string) => Promise<void>;
  onRunGeminiFeedback: (campaignId: string | 'ALL') => Promise<GeminiSocialFeedbackRecord>;
  onDeleteFeedback: (id: string) => Promise<void>;
  onUseProposalForBrief: (proposalText: string) => void;
}

export const SocialPerformanceAndFeedbackPanel: React.FC<PerformanceAndFeedbackProps> = ({
  briefs,
  drafts,
  performance,
  feedbackHistory,
  geminiConfigured,
  onImportPerformance,
  onDeletePerformance,
  onRunGeminiFeedback,
  onDeleteFeedback,
  onUseProposalForBrief,
}) => {
  const uniqueCampaigns = useMemo(() => {
    const map = new Map<string, string>();
    briefs.forEach((b) => {
      if (!map.has(b.campaignId)) map.set(b.campaignId, b.campaignName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [briefs]);

  const [importMode, setImportMode] = useState<'manual' | 'batch'>('manual');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    uniqueCampaigns[0]?.id ?? ''
  );
  const [selectedDraftId, setSelectedDraftId] = useState<string>('');
  const [platform, setPlatform] = useState<SocialPlatform>('Instagram');
  const [reportingPeriod, setReportingPeriod] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [reach, setReach] = useState('0');
  const [impressions, setImpressions] = useState('0');
  const [views, setViews] = useState('0');
  const [likes, setLikes] = useState('0');
  const [comments, setComments] = useState('0');
  const [shares, setShares] = useState('0');
  const [saves, setSaves] = useState('0');
  const [clicks, setClicks] = useState('0');
  const [leads, setLeads] = useState('0');
  const [attributableRevenue, setAttributableRevenue] = useState('0');
  const [notes, setNotes] = useState('');

  const [batchRaw, setBatchRaw] = useState('');
  const [savingPerf, setSavingPerf] = useState(false);
  const [perfMessage, setPerfMessage] = useState<string | null>(null);
  const [perfError, setPerfError] = useState<string | null>(null);

  const [feedbackScope, setFeedbackScope] = useState<string>('ALL');
  const [runningFeedback, setRunningFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const activeCampaignId = selectedCampaignId || uniqueCampaigns[0]?.id || '';

  const draftsForCampaign = useMemo(
    () => drafts.filter((d) => d.campaignId === activeCampaignId),
    [drafts, activeCampaignId]
  );

  const totals = useMemo(() => {
    return performance.reduce(
      (acc, p) => ({
        reach: acc.reach + p.reach,
        views: acc.views + p.views,
        engagement: acc.engagement + p.likes + p.comments + p.shares + p.saves,
        clicks: acc.clicks + p.clicks,
        leads: acc.leads + p.leads,
        revenue: acc.revenue + p.attributableRevenue,
      }),
      { reach: 0, views: 0, engagement: 0, clicks: 0, leads: 0, revenue: 0 }
    );
  }, [performance]);

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setPerfError(null);
    setPerfMessage(null);
    if (!activeCampaignId) {
      setPerfError('Buat atau pilih Marketing Brief terlebih dahulu agar metrik tertaut ke Campaign ID.');
      return;
    }
    setSavingPerf(true);
    try {
      await onImportPerformance([
        {
          campaignId: activeCampaignId,
          contentDraftId: selectedDraftId || undefined,
          platform,
          reportingPeriod,
          reach: Number(reach || 0),
          impressions: Number(impressions || 0),
          views: Number(views || 0),
          likes: Number(likes || 0),
          comments: Number(comments || 0),
          shares: Number(shares || 0),
          saves: Number(saves || 0),
          clicks: Number(clicks || 0),
          leads: Number(leads || 0),
          attributableRevenue: Number(attributableRevenue || 0),
          notes,
        },
      ]);
      setPerfMessage('Metrik performa media sosial berhasil disimpan.');
      setNotes('');
    } catch (err) {
      setPerfError(err instanceof Error ? err.message : 'Gagal menyimpan metrik performa.');
    } finally {
      setSavingPerf(false);
    }
  };

  const handleSubmitBatch = async () => {
    setPerfError(null);
    setPerfMessage(null);
    try {
      const parsed = parseSocialPerformanceInput(batchRaw, activeCampaignId);
      if (parsed.rows.length === 0) {
        setPerfError(parsed.warnings[0] || 'Tidak ada baris metrik yang terbaca.');
        return;
      }
      setSavingPerf(true);
      await onImportPerformance(parsed.rows as unknown as Array<Record<string, unknown>>);
      setPerfMessage(
        `${parsed.rows.length} catatan performa berhasil diimpor.${
          parsed.warnings.length > 0 ? ` (${parsed.warnings.join('; ')})` : ''
        }`
      );
      setBatchRaw('');
    } catch (err) {
      setPerfError(err instanceof Error ? err.message : 'Gagal memproses CSV/JSON performa.');
    } finally {
      setSavingPerf(false);
    }
  };

  const handleAnalyzeFeedback = async () => {
    setFeedbackError(null);
    setRunningFeedback(true);
    try {
      await onRunGeminiFeedback(feedbackScope || 'ALL');
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Gagal menjalankan evaluasi Gemini.'
      );
    } finally {
      setRunningFeedback(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Totals of Imported Social Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Total Reach</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0A192F] mt-1">
            {totals.reach.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Total Views</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0A192F] mt-1">
            {totals.views.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Total Engagement</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0A192F] mt-1">
            {totals.engagement.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Total Klik</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0A192F] mt-1">
            {totals.clicks.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Prospek Sosial</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#16A34A] mt-1">
            {totals.leads.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Pendapatan Terkait</p>
          <p className="font-mono tabular-nums text-lg font-bold text-[#0A192F] mt-1">
            {formatIdr(totals.revenue)}
          </p>
        </div>
      </div>

      {/* Import Form + Gemini Feedback Trigger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#0A192F]" />
                <span>Impor Metrik Performa Sosial Aktual</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Impor laporan hasil tayang dari Claude atau dashboard platform (tertaut ke Campaign ID).
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setImportMode('manual')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  importMode === 'manual'
                    ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                Input Manual
              </button>
              <button
                type="button"
                onClick={() => setImportMode('batch')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  importMode === 'batch'
                    ? 'bg-[#0A192F] text-[#FACC15] border-[#0A192F]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                Batch CSV / JSON
              </button>
            </div>
          </div>

          {uniqueCampaigns.length === 0 ? (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Belum ada Campaign ID terdaftar. Buat Marketing Brief terlebih dahulu di tab{' '}
              <span className="font-semibold">Brief Pemasaran (Gemini)</span> sebelum mengimpor performa.
            </div>
          ) : importMode === 'manual' ? (
            <form onSubmit={handleSubmitManual} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                    Kampanye (Campaign ID) *
                  </label>
                  <select
                    value={activeCampaignId}
                    onChange={(e) => {
                      setSelectedCampaignId(e.target.value);
                      setSelectedDraftId('');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-[#0A192F]"
                  >
                    {uniqueCampaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                    Tautkan ke Konten Spesifik (Opsional)
                  </label>
                  <select
                    value={selectedDraftId}
                    onChange={(e) => setSelectedDraftId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-[#0A192F]"
                  >
                    <option value="">Agregat Kampanye (Tanpa Konten Spesifik)</option>
                    {draftsForCampaign.map((d) => (
                      <option key={d.id} value={d.id}>
                        [{d.platform}] {d.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                    Platform
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-[#0A192F]"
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
                    Periode Pelaporan
                  </label>
                  <input
                    type="text"
                    value={reportingPeriod}
                    onChange={(e) => setReportingPeriod(e.target.value)}
                    placeholder="mis. 2026-11 atau Minggu 1 Nov"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0A192F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  ['Reach', reach, setReach],
                  ['Impressions', impressions, setImpressions],
                  ['Views', views, setViews],
                  ['Likes', likes, setLikes],
                  ['Comments', comments, setComments],
                  ['Shares', shares, setShares],
                  ['Saves', saves, setSaves],
                  ['Clicks', clicks, setClicks],
                  ['Leads (Prospek)', leads, setLeads],
                  ['Pendapatan (IDR)', attributableRevenue, setAttributableRevenue],
                ].map(([label, val, setter]) => (
                  <div key={String(label)}>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {String(label)}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={String(val)}
                      onChange={(e) =>
                        (setter as React.Dispatch<React.SetStateAction<string>>)(
                          e.target.value
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0A192F]"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1">
                  Catatan Kontekstual (Opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="mis. Carousel generasi sandwich mendapat banyak simpanan dari audiens 28-35 tahun"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0A192F]"
                />
              </div>

              <button
                type="submit"
                disabled={savingPerf}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4 text-[#FACC15]" />
                <span>{savingPerf ? 'Menyimpan...' : 'Simpan Metrik Performa'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Tempelkan JSON array atau CSV dengan urutan kolom:{' '}
                <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
                  campaignId,platform,reportingPeriod,reach,impressions,views,likes,comments,shares,saves,clicks,leads,attributableRevenue,notes
                </code>
              </p>
              <textarea
                rows={7}
                value={batchRaw}
                onChange={(e) => setBatchRaw(e.target.value)}
                placeholder={`${activeCampaignId},Instagram,2026-11-W4,14200,19800,6400,520,48,95,310,185,12,4500000,Reels checkup finansial`}
                className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs text-[#0A192F]"
              />
              <button
                type="button"
                disabled={savingPerf || !batchRaw.trim()}
                onClick={() => void handleSubmitBatch()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-4 h-4 text-[#FACC15]" />
                <span>{savingPerf ? 'Mengimpor...' : 'Impor Batch CSV / JSON'}</span>
              </button>
            </div>
          )}

          {perfError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {perfError}
            </div>
          )}
          {perfMessage && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {perfMessage}
            </div>
          )}
        </div>

        {/* Gemini Feedback Loop Control Panel */}
        <div className="lg:col-span-5 bg-[#0A192F] text-white rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#FACC15] text-xs font-bold tracking-wide">
              <Sparkles className="w-4 h-4" />
              <span>UMPAN BALIK GEMINI CMO (FEEDBACK LOOP)</span>
            </div>
            <h3 className="font-display text-lg font-bold">
              Evaluasi Kinerja Konten Sosial & Strategi Berikutnya
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Gemini CMO menganalisis metrik aktual yang diimpor bersama draf konten Claude
              untuk mengidentifikasi konten terbaik, segmen paling responsif, pesan paling efektif,
              kampanye penghasil prospek, serta rekomendasi perbaikan kampanye berikutnya.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                Cakupan Evaluasi Kampanye
              </label>
              <select
                value={feedbackScope}
                onChange={(e) => setFeedbackScope(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#132B54] border border-white/20 text-xs text-white"
              >
                <option value="ALL">Seluruh Kampanye dengan Data Performa</option>
                {uniqueCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            {!geminiConfigured && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  GEMINI_API_KEY belum terkonfigurasi di server sehingga analisis Gemini belum
                  dapat dijalankan.
                </span>
              </div>
            )}

            {feedbackError && (
              <div className="p-3 rounded-lg bg-red-500/20 border border-red-400/40 text-xs text-red-100">
                {feedbackError}
              </div>
            )}

            <button
              type="button"
              disabled={runningFeedback || !geminiConfigured || performance.length === 0}
              onClick={() => void handleAnalyzeFeedback()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {runningFeedback
                  ? 'Gemini Sedang Menganalisis...'
                  : 'Analisis Performa & Rekomendasi Gemini'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Imported Performance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0A192F]">
            Data Performa Sosial Tersimpan ({performance.length})
          </h3>
        </div>
        {performance.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Belum ada catatan performa media sosial yang diimpor.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F6F9] text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Campaign ID</th>
                  <th className="py-2.5 px-3 font-semibold">Platform</th>
                  <th className="py-2.5 px-3 font-semibold">Periode</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Reach</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Views</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Engage</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Klik</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Prospek</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Pendapatan</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {performance.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#0A192F]">
                      {row.campaignId}
                    </td>
                    <td className="py-2.5 px-3 font-medium">{row.platform}</td>
                    <td className="py-2.5 px-3 text-slate-600">{row.reportingPeriod}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.reach.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.views.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {(row.likes + row.comments + row.shares + row.saves).toLocaleString(
                        'id-ID'
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.clicks.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#16A34A]">
                      {row.leads.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0A192F]">
                      {formatIdr(row.attributableRevenue)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeletePerformance(row.id)}
                        aria-label="Hapus catatan performa"
                        className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Gemini Feedback Loop Reports */}
      {feedbackHistory.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-display text-base font-bold text-[#0A192F]">
            Hasil Evaluasi Umpan Balik Gemini CMO ({feedbackHistory.length})
          </h3>
          {feedbackHistory.map((fb) => (
            <div
              key={fb.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded bg-[#0A192F] text-[#FACC15] font-mono text-xs font-bold">
                    {fb.campaignId === 'ALL' ? 'SEMUA KAMPANYE' : fb.campaignId}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-mono">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(fb.analyzedAt).toLocaleString('id-ID')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteFeedback(fb.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-600 cursor-pointer self-start sm:self-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Evaluasi</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                    <span>Ringkasan Data Aktual Terverifikasi</span>
                  </p>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                    {fb.actualDataSummary.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-lg bg-amber-50/70 border border-amber-200 space-y-2">
                  <p className="text-xs font-bold text-[#0A192F]">
                    Interpretasi Strategis Gemini CMO & Asumsi
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {fb.aiInterpretation}
                  </p>
                  {fb.assumptions.length > 0 && (
                    <div className="pt-2 border-t border-amber-200">
                      <p className="text-[11px] font-semibold text-amber-900">
                        Asumsi / Batasan Sampel:
                      </p>
                      <ul className="mt-1 space-y-0.5 text-[11px] text-amber-900 list-disc list-inside">
                        {fb.assumptions.map((a, idx) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  ['Konten Berperforma Terbaik', fb.bestPerformingContent],
                  ['Segmen Paling Responsif', fb.responsiveSegments],
                  ['Pesan Paling Efektif', fb.effectiveMessages],
                  ['Kampanye Penghasil Prospek', fb.leadGeneratingCampaigns],
                ].map(([heading, list]) => (
                  <div
                    key={String(heading)}
                    className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5"
                  >
                    <p className="text-xs font-bold text-[#0A192F]">{String(heading)}</p>
                    <ul className="space-y-1 text-xs text-slate-600">
                      {(list as string[]).map((entry, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-[#0A192F] font-mono">—</span>
                          <span>{entry}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 space-y-1.5">
                  <p className="text-xs font-bold text-[#0A192F]">
                    Rekomendasi Perbaikan Eksekusi & Brief
                  </p>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                    {fb.recommendedImprovements.map((imp, idx) => (
                      <li key={idx}>{imp}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-lg bg-[#0A192F] text-white space-y-2.5 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#FACC15]">
                      Usulan Kampanye Berikutnya (Untuk Persetujuan CEO Ade)
                    </p>
                    <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">
                      {fb.nextCampaignProposal}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUseProposalForBrief(fb.nextCampaignProposal)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] text-xs font-bold cursor-pointer self-start"
                  >
                    <span>Buat Marketing Brief Baru dari Usulan Ini</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
