import React, { useMemo, useState } from 'react';
import {
  Plus,
  CheckSquare,
  Square,
  Trash2,
  ClipboardList,
  BarChart2,
  GitBranch,
  Percent,
  AlertTriangle,
  ArrowUpRight,
  Save,
} from 'lucide-react';
import type {
  CeoApprovalStatus,
  CeoAssistantRecord,
  DashboardSummary,
  ExecutiveReportCadence,
  ExecutiveReviewRecord,
  LeadCategory,
  ModuleId,
} from '../types.ts';
import {
  computeCeoPriorityCenterItems,
  computeExecutiveSnapshotForPeriod,
  type CeoPriorityCenterItem,
} from '../utils/executiveAnalytics.ts';
import { ExecutiveWeeklyReviewPanel } from './ExecutiveWeeklyReviewPanel.tsx';

interface ExecutiveDashboardProps {
  data: DashboardSummary | null;
  loading: boolean;
  geminiConfigured: boolean;
  onOpenAddLead: () => void;
  onOpenAddTask: () => void;
  onToggleTask: (id: string, completed: boolean) => void;
  onDeleteTask: (id: string) => void;
  onNavigateToModule: (moduleId: ModuleId) => void;
  onGenerateExecutiveReview: (payload: {
    cadence: ExecutiveReportCadence;
    periodStart: string;
    periodEnd: string;
    includeAi: boolean;
  }) => Promise<ExecutiveReviewRecord>;
  onApproveExecutiveReview: (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
  onDeleteExecutiveReview: (id: string) => Promise<void>;
  onAskCeoAssistant: (question: string) => Promise<CeoAssistantRecord>;
  onDeleteCeoAssistant: (id: string) => Promise<void>;
  onResolvePriorityItem: (payload: {
    itemKey: string;
    completed: boolean;
    ceoNote: string;
  }) => Promise<void>;
  onUpdateWeeklyAutomation: (payload: {
    enabled?: boolean;
    hourLocal?: number;
  }) => Promise<void>;
  onRunWeeklyAutomationNow: () => Promise<{
    status: 'success' | 'skipped' | 'error';
    message: string;
  }>;
}

type ExecutiveTabId =
  | 'overview'
  | 'performance-health'
  | 'weekly-review'
  | 'ceo-assistant';

const PRIORITY_GROUPS: Array<'Semua' | CeoPriorityCenterItem['group']> = [
  'Semua',
  'Tindak Lanjut Mendesak',
  'Prospek Bernilai Tinggi',
  'Pertemuan Mendatang',
  'Proposal Tertunda',
  'Persetujuan Kampanye & Konten',
  'Keputusan Kemitraan',
];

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
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatCategoryLabel(cat: LeadCategory | 'Umum'): string {
  switch (cat) {
    case 'training':
      return 'Pelatihan';
    case 'consultation':
      return 'Konsultasi';
    case 'partnership':
      return 'Kemitraan';
    default:
      return 'Umum';
  }
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  data,
  loading,
  geminiConfigured,
  onOpenAddLead,
  onOpenAddTask,
  onToggleTask,
  onDeleteTask,
  onNavigateToModule,
  onGenerateExecutiveReview,
  onApproveExecutiveReview,
  onDeleteExecutiveReview,
  onAskCeoAssistant,
  onDeleteCeoAssistant,
  onResolvePriorityItem,
  onUpdateWeeklyAutomation,
  onRunWeeklyAutomationNow,
}) => {
  const [activeTab, setActiveTab] = useState<ExecutiveTabId>('overview');
  const [priorityGroupFilter, setPriorityGroupFilter] = useState<
    'Semua' | CeoPriorityCenterItem['group']
  >('Semua');
  const [showCompletedPriorities, setShowCompletedPriorities] = useState(false);
  const [priorityNotesDraft, setPriorityNotesDraft] = useState<
    Record<string, string>
  >({});
  const [savingPriorityKey, setSavingPriorityKey] = useState<string | null>(
    null
  );

  const overallSnapshot = useMemo(
    () => (data ? computeExecutiveSnapshotForPeriod(data) : null),
    [data]
  );

  const priorityItems = useMemo(
    () => (data ? computeCeoPriorityCenterItems(data) : []),
    [data]
  );

  const pendingPriorityCount = useMemo(
    () => priorityItems.filter((item) => !item.completed).length,
    [priorityItems]
  );

  const visiblePriorityItems = useMemo(() => {
    return priorityItems.filter((item) => {
      if (!showCompletedPriorities && item.completed) return false;
      if (priorityGroupFilter !== 'Semua' && item.group !== priorityGroupFilter) {
        return false;
      }
      return true;
    });
  }, [priorityItems, priorityGroupFilter, showCompletedPriorities]);

  const kpis = data?.kpis ?? {
    totalLeadsDiscovered: 0,
    totalTrainingLeads: 0,
    totalConsultationLeads: 0,
    totalPartnershipLeads: 0,
    activeOpportunities: 0,
    qualifiedLeads: 0,
    highPriorityLeads: 0,
    meetingsScheduled: 0,
    proposalsSent: 0,
    negotiationsCount: 0,
    dealsWon: 0,
    dealsLost: 0,
    actualWonRevenue: 0,
    estimatedRevenuePipeline: 0,
    weightedPipelineValue: 0,
    overdueFollowUpsCount: 0,
  };

  const kpiCards = [
    {
      label: 'Peluang Aktif',
      value: String(kpis.activeOpportunities),
      hint: `${kpis.totalLeadsDiscovered} total unik (${kpis.totalTrainingLeads}P · ${kpis.totalConsultationLeads}K · ${kpis.totalPartnershipLeads}M)`,
    },
    {
      label: 'Prospek Terkualifikasi',
      value: String(kpis.qualifiedLeads),
      hint: `${kpis.highPriorityLeads} prioritas tinggi`,
    },
    {
      label: 'Pertemuan Terjadwal',
      value: String(kpis.meetingsScheduled),
      hint: 'Agenda presentasi aktif',
    },
    {
      label: 'Proposal Terkirim',
      value: String(kpis.proposalsSent),
      hint: 'Menunggu keputusan klien',
    },
    {
      label: 'Tahap Negosiasi',
      value: String(kpis.negotiationsCount),
      hint: 'Finalisasi ruang lingkup & harga',
    },
    {
      label: 'Kesepakatan Berhasil',
      value: String(kpis.dealsWon),
      hint: `${kpis.dealsLost} deal tidak lanjut`,
    },
    {
      label: 'Pendapatan Aktual',
      value: formatIDR(kpis.actualWonRevenue),
      hint: 'Hanya deal berstatus Berhasil',
      positive: true,
    },
    {
      label: 'Weighted Pipeline',
      value: formatIDR(kpis.weightedPipelineValue),
      hint: `Bruto aktif: ${formatIDR(kpis.estimatedRevenuePipeline)}`,
      highlight: true,
    },
    {
      label: 'Tindak Lanjut Terlambat',
      value: String(kpis.overdueFollowUpsCount),
      hint: 'Jadwal melewati hari ini',
      danger: kpis.overdueFollowUpsCount > 0,
    },
    {
      label: 'Distribusi Kategori Prospek',
      value: `${kpis.totalTrainingLeads} / ${kpis.totalConsultationLeads} / ${kpis.totalPartnershipLeads}`,
      hint: 'Pelatihan / Konsultasi / Kemitraan',
    },
    {
      label: 'Progres Kemitraan',
      value: `${overallSnapshot?.partnershipSigned ?? 0} Mitra · ${overallSnapshot?.partnershipNegotiation ?? 0} Nego`,
      hint: `${overallSnapshot?.partnershipNew ?? 0} baru · ${overallSnapshot?.partnerGeneratedLeads ?? 0} prospek dari mitra`,
    },
    {
      label: 'Performa Kampanye & Sosial',
      value: `${overallSnapshot?.activeCampaigns ?? 0} Aktif · ${overallSnapshot?.socialLeads ?? 0} Prospek`,
      hint: `Jangkauan sosial Claude: ${(overallSnapshot?.socialReach ?? 0).toLocaleString('id-ID')}`,
    },
  ];

  const monthlyLeads = data?.monthlyLeads ?? [];
  const maxMonthlyTotal = Math.max(1, ...monthlyLeads.map((m) => m.total));
  const hasAnyMonthlyLeads = monthlyLeads.some((m) => m.total > 0);

  const pipelineBreakdown = data?.pipelineBreakdown ?? [];
  const totalPipelineCount = pipelineBreakdown.reduce((acc, item) => acc + item.count, 0);
  const stageConversions = data?.stageConversionRates ?? [];

  const activities = data?.recentActivities ?? [];
  const tasks = data?.priorityTasks ?? [];

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-14 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight text-balance">
            Ringkasan Eksekutif CEO
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pemantauan menyeluruh prospek aktif, konversi tahapan CRM, pendapatan aktual, dan
            weighted pipeline Cuanza berbasis data nyata.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenAddTask}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A192F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Tugas</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddLead}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-semibold text-[#0A192F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Prospek</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <nav
        aria-label="Navigasi Dasbor Eksekutif"
        className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3"
      >
        {(
          [
            {
              id: 'overview',
              label: `Ringkasan & Pusat Prioritas (${pendingPriorityCount})`,
            },
            {
              id: 'performance-health',
              label: 'Performa Produk & Kesehatan Bisnis',
            },
            {
              id: 'weekly-review',
              label: `Tinjauan Mingguan CMO & Otomasi (${data?.executiveReviews?.length ?? 0})`,
            },
            {
              id: 'ceo-assistant',
              label: 'Asisten CEO AI',
            },
          ] as Array<{ id: ExecutiveTabId; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#0A192F] text-white border-[#0A192F]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-[#0A192F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab !== 'overview' ? (
        <ExecutiveWeeklyReviewPanel
          section={activeTab}
          dashboardData={data}
          geminiConfigured={geminiConfigured}
          onGenerateReview={onGenerateExecutiveReview}
          onApproveReview={onApproveExecutiveReview}
          onDeleteReview={onDeleteExecutiveReview}
          onAskCeoAssistant={onAskCeoAssistant}
          onDeleteCeoAssistant={onDeleteCeoAssistant}
          onUpdateAutomation={onUpdateWeeklyAutomation}
          onRunAutomationNow={onRunWeeklyAutomationNow}
        />
      ) : (
        <>
          {/* 12 KPI Cards Grid */}
          <section aria-label="Indikator Kinerja Utama">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {kpiCards.map((card) => (
                <div
                  key={card.label}
                  className={`rounded-xl border p-5 transition-colors ${
                    card.highlight
                      ? 'bg-[#0A192F] border-[#0A192F] text-white'
                      : 'bg-white border-slate-200 text-[#0A192F]'
                  }`}
                >
                  <p
                    className={`text-xs font-medium ${
                      card.highlight ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {card.label}
                  </p>
                  <p
                    className={`mt-2 font-mono text-xl font-semibold tabular-nums tracking-tight ${
                      card.highlight
                        ? 'text-[#FACC15]'
                        : card.positive
                          ? 'text-[#16A34A]'
                          : card.danger
                            ? 'text-[#DC2626]'
                            : 'text-[#0A192F]'
                    }`}
                  >
                    {card.value}
                  </p>
                  <p
                    className={`mt-2 text-[11px] ${
                      card.highlight ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {card.hint}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* CEO Priority Center */}
          <section
            aria-label="Pusat Prioritas CEO"
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                  <span>Pusat Prioritas CEO ({pendingPriorityCount} Perlu Tindakan)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Agregasi tindak lanjut mendesak, prospek bernilai tinggi, pertemuan mendatang, proposal tertunda, persetujuan kampanye/konten, dan keputusan kemitraan.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={showCompletedPriorities}
                  onChange={(e) => setShowCompletedPriorities(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Tampilkan yang sudah selesai</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRIORITY_GROUPS.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setPriorityGroupFilter(grp)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    priorityGroupFilter === grp
                      ? 'bg-[#0A192F] text-white border-[#0A192F]'
                      : 'bg-[#F4F6F9] text-slate-600 border-slate-200 hover:bg-slate-200/70'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>

            {visiblePriorityItems.length === 0 ? (
              <div className="p-8 rounded-lg border border-dashed border-slate-200 text-center">
                <p className="text-xs font-semibold text-[#0A192F]">
                  Tidak Ada Item Prioritas Tertunda pada Kategori Ini
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Semua item pada filter ini telah ditindaklanjuti atau belum terdapat antrean aktif di database.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {visiblePriorityItems.map((item) => {
                  const noteVal =
                    priorityNotesDraft[item.itemKey] ?? item.ceoNote ?? '';
                  const isSaving = savingPriorityKey === item.itemKey;
                  return (
                    <div
                      key={item.itemKey}
                      className={`rounded-lg border p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                        item.completed
                          ? 'bg-slate-50 border-slate-200 opacity-75'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={async () => {
                            setSavingPriorityKey(item.itemKey);
                            try {
                              await onResolvePriorityItem({
                                itemKey: item.itemKey,
                                completed: !item.completed,
                                ceoNote: noteVal,
                              });
                            } finally {
                              setSavingPriorityKey(null);
                            }
                          }}
                          aria-label={`Tandai selesai ${item.title}`}
                          className="mt-0.5 text-slate-500 hover:text-[#0A192F] cursor-pointer shrink-0"
                        >
                          {item.completed ? (
                            <CheckSquare className="w-4 h-4 text-[#16A34A]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                                item.urgency === 'Tinggi'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {item.urgency}
                            </span>
                            <span className="px-2 py-0.5 rounded border border-slate-200 bg-[#F4F6F9] text-[10px] font-semibold text-[#0A192F]">
                              {item.group}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              {item.dueDate}
                            </span>
                          </div>
                          <p
                            className={`text-xs font-bold ${
                              item.completed
                                ? 'line-through text-slate-400'
                                : 'text-[#0A192F]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            setPriorityNotesDraft((prev) => ({
                              ...prev,
                              [item.itemKey]: e.target.value,
                            }))
                          }
                          placeholder="Catatan keputusan CEO..."
                          className="w-full sm:w-52 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-[#0A192F]"
                        />
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={async () => {
                            setSavingPriorityKey(item.itemKey);
                            try {
                              await onResolvePriorityItem({
                                itemKey: item.itemKey,
                                completed: item.completed,
                                ceoNote: noteVal,
                              });
                            } finally {
                              setSavingPriorityKey(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A192F] cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3 h-3" />
                          <span>Simpan</span>
                        </button>
                        {item.targetModule && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateToModule(item.targetModule as ModuleId)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer"
                          >
                            <span>Buka</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Charts Row: Monthly Lead Chart + Pipeline Status Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Lead Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                Grafik Prospek Bulanan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Distribusi prospek 6 bulan terakhir berdasarkan lini layanan
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0A192F]" aria-hidden="true" />
                Pelatihan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3B82F6]" aria-hidden="true" />
                Konsultasi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#FACC15]" aria-hidden="true" />
                Kemitraan
              </span>
            </div>
          </div>

          <div className="relative flex-1 pt-6 min-h-[240px] flex flex-col justify-end">
            {!hasAnyMonthlyLeads && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 z-10">
                <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
                  <BarChart2 className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#0A192F]">
                  Belum Ada Data Prospek Bulanan
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Grafik ini menampilkan angka riil (0) hingga prospek pertama dicatat ke dalam sistem.
                </p>
              </div>
            )}

            <div
              className={`grid grid-cols-6 gap-3 items-end h-44 border-b border-slate-200 pb-2 ${
                !hasAnyMonthlyLeads ? 'opacity-25' : ''
              }`}
            >
              {monthlyLeads.map((bucket) => {
                const trainingH = Math.round((bucket.training / maxMonthlyTotal) * 100);
                const consultH = Math.round((bucket.consultation / maxMonthlyTotal) * 100);
                const partnerH = Math.round((bucket.partnership / maxMonthlyTotal) * 100);

                return (
                  <div key={bucket.month} className="flex flex-col items-center h-full justify-end">
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 mb-1.5">
                      {bucket.total}
                    </span>
                    <div className="w-full max-w-[44px] flex items-end justify-center gap-1 h-32">
                      <div
                        className="w-2.5 bg-[#0A192F] rounded-t-xs transition-all"
                        style={{ height: `${Math.max(trainingH, bucket.training > 0 ? 8 : 2)}%` }}
                        title={`Pelatihan: ${bucket.training}`}
                      />
                      <div
                        className="w-2.5 bg-[#3B82F6] rounded-t-xs transition-all"
                        style={{ height: `${Math.max(consultH, bucket.consultation > 0 ? 8 : 2)}%` }}
                        title={`Konsultasi: ${bucket.consultation}`}
                      />
                      <div
                        className="w-2.5 bg-[#FACC15] rounded-t-xs transition-all"
                        style={{ height: `${Math.max(partnerH, bucket.partnership > 0 ? 8 : 2)}%` }}
                        title={`Kemitraan: ${bucket.partnership}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-6 gap-3 pt-2 text-center">
              {monthlyLeads.map((bucket) => (
                <span
                  key={bucket.month}
                  className="text-xs font-mono tabular-nums text-slate-500"
                >
                  {bucket.month}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Pipeline Status Chart */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="font-display text-base font-bold text-[#0A192F]">
              Grafik Status Pipeline
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sebaran prospek & nilai tertimbang pada setiap tahapan konversi
            </p>
          </div>

          {totalPipelineCount === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
                <GitBranch className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#0A192F]">
                Pipeline Penjualan Masih Kosong
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Tambahkan prospek untuk memantau distribusi status dari tahap Baru hingga Berhasil.
              </p>
            </div>
          ) : (
            <div className="pt-4 space-y-2.5">
              {pipelineBreakdown.map((item) => {
                const pct =
                  totalPipelineCount > 0
                    ? Math.round((item.count / totalPipelineCount) * 100)
                    : 0;
                const barColor =
                  item.stage === 'Berhasil'
                    ? 'bg-[#16A34A]'
                    : item.stage === 'Proposal Terkirim' || item.stage === 'Negosiasi'
                      ? 'bg-[#FACC15]'
                      : item.stage === 'Pertemuan Terjadwal'
                        ? 'bg-[#3B82F6]'
                        : item.stage === 'Tidak Lanjut'
                          ? 'bg-slate-400'
                          : 'bg-[#0A192F]';

                return (
                  <div key={item.stage} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#0A192F]">{item.stage}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {item.count} prospek · {formatIDR(item.value)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${barColor} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Stage Conversion Rates Row */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
              <Percent className="w-4 h-4 text-[#0A192F]" />
              <span>Tingkat Konversi Tahap Pipeline</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dihitung murni dari catatan prospek aktual pada basis data CRM
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {stageConversions.map((conv) => (
            <div
              key={conv.label}
              className="rounded-lg border border-slate-200 bg-[#F4F6F9]/60 p-4 space-y-2"
            >
              <p className="text-xs font-semibold text-[#0A192F]">{conv.label}</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#0A192F]">
                {conv.ratePercent}%
              </p>
              <div className="w-full h-1.5 bg-slate-200 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#0A192F]"
                  style={{ width: `${Math.min(100, conv.ratePercent)}%` }}
                />
              </div>
              <p className="font-mono tabular-nums text-[11px] text-slate-500">
                {conv.toCount} dari {conv.fromCount} prospek
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Operations Row: Recent Activity Table + Priority Tasks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Activity Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                Aktivitas Terbaru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Log operasional dan pembaruan prospek terkini
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {activities.length} catatan
            </span>
          </div>

          {activities.length === 0 ? (
            <div className="p-10 flex flex-col items-center justify-center text-center">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
                <ClipboardList className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#0A192F]">
                Belum Ada Aktivitas Tercatat
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Setiap pencatatan prospek atau pembaruan tugas akan otomatis tercatat di tabel ini.
              </p>
              <button
                type="button"
                onClick={onOpenAddLead}
                className="mt-4 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Catat Prospek Pertama
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F4F6F9] text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Aktivitas</th>
                    <th className="py-2.5 px-4">Kategori</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {activities.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-medium text-[#0A192F]">
                        {act.title}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatCategoryLabel(act.category)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-medium">
                        <span
                          className={
                            act.status === 'Selesai'
                              ? 'text-[#16A34A]'
                              : act.status === 'Menunggu'
                                ? 'text-[#D97706]'
                                : 'text-[#0A192F]'
                          }
                        >
                          {act.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatDateTime(act.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Priority Tasks Section */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                Tugas Prioritas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar tindak lanjut eksekutif yang perlu diselesaikan
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAddTask}
              className="text-xs font-semibold text-[#0A192F] hover:underline cursor-pointer whitespace-nowrap"
            >
              + Baru
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="p-10 flex flex-col items-center justify-center text-center">
              <p className="text-sm font-semibold text-[#0A192F]">
                Belum Ada Tugas Prioritas
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Tambahkan agenda tindak lanjut agar fokus eksekusi harian tim tetap terjaga.
              </p>
              <button
                type="button"
                onClick={onOpenAddTask}
                className="mt-4 px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-[#0A192F] text-xs font-semibold cursor-pointer transition-colors"
              >
                Buat Tugas Pertama
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id, !task.completed)}
                      aria-label={
                        task.completed
                          ? `Tandai belum selesai: ${task.title}`
                          : `Tandai selesai: ${task.title}`
                      }
                      className="mt-0.5 text-slate-500 hover:text-[#0A192F] cursor-pointer shrink-0"
                    >
                      {task.completed ? (
                        <CheckSquare className="w-4 h-4 text-[#16A34A]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.completed
                            ? 'line-through text-slate-400'
                            : 'text-[#0A192F]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span>{task.module}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'Tinggi'
                              ? 'text-[#DC2626] font-medium'
                              : task.priority === 'Sedang'
                                ? 'text-[#D97706] font-medium'
                                : 'text-slate-500'
                          }
                        >
                          Prioritas {task.priority}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{task.dueDate}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Hapus tugas ${task.title}`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-[#DC2626] hover:bg-red-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
        </>
      )}
    </div>
  );
};
