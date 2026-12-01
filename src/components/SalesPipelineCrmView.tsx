import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Kanban,
  Download,
  Edit3,
  LayoutGrid,
  Table2,
  BellRing,
  TrendingUp,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { CrmFollowUpQueue } from './CrmFollowUpQueue.tsx';
import {
  CrmLeadDetailDrawer,
  type LeadUpdatePayload,
} from './CrmLeadDetailDrawer.tsx';
import { CrmProposalTracker } from './CrmProposalTracker.tsx';
import {
  CrmLostDealAnalysisPanel,
  CrmRevenueForecastPanel,
} from './CrmRevenueAndLostView.tsx';
import { LostReasonModal } from './Modals.tsx';
import type {
  CeoApprovalStatus,
  DashboardSummary,
  FollowUpRecord,
  LeadCategory,
  LeadPriority,
  LeadRecord,
  LostReason,
  PipelineStage,
  ProposalStatus,
} from '../types.ts';

export type { LeadUpdatePayload };

type CrmSubTab =
  | 'pipeline'
  | 'followup'
  | 'forecast'
  | 'proposals'
  | 'lost-analysis';

interface SalesPipelineCrmViewProps {
  dashboardData: DashboardSummary | null;
  geminiConfigured: boolean;
  authToken: string;
  onOpenAddLead: () => void;
  onUpdateLead: (id: string, payload: LeadUpdatePayload) => Promise<void>;
  onRecordFollowUp: (
    leadId: string,
    payload: {
      resultSummary: string;
      nextFollowUpDate: string;
      outcome: FollowUpRecord['outcome'];
      nextStage?: PipelineStage;
      lostReason?: LostReason;
      lostReasonNotes?: string;
    }
  ) => Promise<void>;
  onRunSalesAssistant: (leadId: string) => Promise<void>;
  onRecommendLead: (id: string) => Promise<void>;
  onApproveLeadDraft: (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
  onDeleteLead: (id: string) => Promise<void>;
  onCreateProposal: (payload: {
    leadId?: string;
    title: string;
    customerName: string;
    service: string;
    value: number;
    submissionDate: string;
    validUntil: string;
    status: ProposalStatus;
    notes: string;
  }) => Promise<void>;
  onUpdateProposal: (
    id: string,
    payload: {
      status?: ProposalStatus;
      value?: number;
      validUntil?: string;
      notes?: string;
      historyNote?: string;
    }
  ) => Promise<void>;
  onAddProposalAttachment: (
    proposalId: string,
    payload: {
      name: string;
      externalUrl?: string;
      mimeType?: string;
      contentBase64?: string;
      note?: string;
    }
  ) => Promise<void>;
  onDeleteProposal: (id: string) => Promise<void>;
  onAnalyzeLostDeals: () => Promise<void>;
}

export const ALL_STAGES: PipelineStage[] = [
  'Baru',
  'Riset',
  'Terkualifikasi',
  'Dihubungi',
  'Pertemuan Terjadwal',
  'Proposal Terkirim',
  'Negosiasi',
  'Berhasil',
  'Tidak Lanjut',
];

const PRIORITIES: LeadPriority[] = ['Tinggi', 'Sedang', 'Rendah'];

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCategory(cat: LeadCategory): string {
  switch (cat) {
    case 'training':
      return 'Pelatihan';
    case 'consultation':
      return 'Konsultasi';
    case 'partnership':
      return 'Kemitraan';
  }
}

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safeFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeFormula.replace(/"/g, '""')}"`;
}

function exportLeadsToCsv(leads: LeadRecord[]): void {
  const headers = [
    'ID',
    'Organisasi',
    'Kontak PIC',
    'Sumber Verifikasi Kontak',
    'Email Terverifikasi',
    'Telepon Terverifikasi',
    'Kategori',
    'Tahap Pipeline',
    'Prioritas',
    'Skor (0-100)',
    'Estimasi Nilai (IDR)',
    'Probabilitas (%)',
    'Weighted Pipeline (IDR)',
    'Target Tanggal Closing',
    'Pendapatan Aktual (IDR)',
    'PIC Sales',
    'Jadwal Tindak Lanjut',
    'Alasan Tidak Lanjut',
    'Situs Web',
    'Kontak Publik',
    'Industri',
    'Lokasi',
    'Sumber Asli',
    'Tautan Sumber',
    'Tanggal Riset',
    'Catatan',
  ];

  const rows = leads.map((lead) => {
    const weighted =
      lead.stage !== 'Berhasil' && lead.stage !== 'Tidak Lanjut'
        ? Math.round((lead.estimatedValue * lead.closingProbability) / 100)
        : 0;
    return [
      lead.id,
      lead.organization,
      lead.contactName,
      lead.contactVerificationSource,
      lead.verifiedEmail || '-',
      lead.verifiedPhone || '-',
      formatCategory(lead.category),
      lead.stage,
      lead.priority,
      lead.leadScore?.totalScore ?? '-',
      lead.estimatedValue,
      lead.closingProbability,
      weighted,
      lead.expectedClosingDate || '-',
      lead.stage === 'Berhasil' ? lead.actualRevenue : 0,
      lead.salesOwner,
      lead.followUpDate || '-',
      lead.lostReason || '-',
      lead.website || '-',
      lead.publicContact || 'Tidak tersedia secara publik',
      lead.industry || '-',
      lead.location || '-',
      lead.sourceLabel || '-',
      lead.sourceUrl || '-',
      lead.researchDate || lead.createdAt,
      lead.notes || '-',
    ];
  });

  const csvContent =
    '\uFEFF' +
    [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `cuanza-crm-pipeline-${today}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const SalesPipelineCrmView: React.FC<SalesPipelineCrmViewProps> = ({
  dashboardData,
  geminiConfigured,
  authToken,
  onOpenAddLead,
  onUpdateLead,
  onRecordFollowUp,
  onRunSalesAssistant,
  onRecommendLead,
  onApproveLeadDraft,
  onDeleteLead,
  onCreateProposal,
  onUpdateProposal,
  onAddProposalAttachment,
  onDeleteProposal,
  onAnalyzeLostDeals,
}) => {
  const [subTab, setSubTab] = useState<CrmSubTab>('pipeline');
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [categoryFilter, setCategoryFilter] = useState<'all' | LeadCategory>('all');
  const [stageFilter, setStageFilter] = useState<'all' | PipelineStage>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | LeadPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<PipelineStage | null>(null);

  const [pendingLostLead, setPendingLostLead] = useState<LeadRecord | null>(null);

  const leads = useMemo(() => dashboardData?.leads ?? [], [dashboardData?.leads]);
  const activities = useMemo(
    () => dashboardData?.recentActivities ?? [],
    [dashboardData?.recentActivities]
  );

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      if (categoryFilter !== 'all' && lead.category !== categoryFilter) return false;
      if (stageFilter !== 'all' && lead.stage !== stageFilter) return false;
      if (priorityFilter !== 'all' && lead.priority !== priorityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          lead.organization.toLowerCase().includes(q) ||
          lead.contactName.toLowerCase().includes(q) ||
          lead.industry.toLowerCase().includes(q) ||
          lead.location.toLowerCase().includes(q) ||
          lead.salesOwner.toLowerCase().includes(q) ||
          lead.notes.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [leads, categoryFilter, stageFilter, priorityFilter, searchQuery]);

  const selectedLead = useMemo(() => {
    if (!selectedLeadId) return null;
    return leads.find((l) => l.id === selectedLeadId) ?? null;
  }, [leads, selectedLeadId]);

  const urgentFollowUpCount =
    (dashboardData?.followUpQueues.overdue.length ?? 0) +
    (dashboardData?.followUpQueues.dueToday.length ?? 0);

  const totalFilteredWeighted = filteredLeads
    .filter((l) => l.stage !== 'Berhasil' && l.stage !== 'Tidak Lanjut')
    .reduce((sum, l) => sum + Math.round((l.estimatedValue * l.closingProbability) / 100), 0);

  const handleStageTransition = (lead: LeadRecord, targetStage: PipelineStage) => {
    if (lead.stage === targetStage) return;
    if (targetStage === 'Tidak Lanjut') {
      setPendingLostLead(lead);
      return;
    }
    void onUpdateLead(lead.id, { stage: targetStage });
  };

  const openLeadDetailFromAnywhere = (leadId: string) => {
    setSelectedLeadId(leadId);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 tracking-wide flex items-center gap-1.5">
            <Kanban className="w-3.5 h-3.5 text-[#0A192F]" />
            <span>Database Prospek Terpusat · Pipeline 9 Tahap · Asisten Penjualan AI</span>
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight mt-1">
            CRM Pipeline Penjualan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola prospek Pelatihan, Konsultasi, dan Kemitraan dengan papan Kanban, proyeksi
            pendapatan tertimbang, tindak lanjut, pelacak proposal, dan analisis deal gagal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={filteredLeads.length === 0}
            onClick={() => exportLeadsToCsv(filteredLeads)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A192F] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel (.csv)</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddLead}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-semibold text-[#0A192F] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Prospek</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <nav
        aria-label="Submenu CRM Pipeline"
        className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl"
      >
        {(
          [
            {
              id: 'pipeline',
              label: 'Pipeline (Kanban & Tabel)',
              icon: <Kanban className="w-3.5 h-3.5" />,
              count: leads.length,
            },
            {
              id: 'followup',
              label: 'Tindak Lanjut',
              icon: <BellRing className="w-3.5 h-3.5" />,
              count: urgentFollowUpCount,
              alert: urgentFollowUpCount > 0,
            },
            {
              id: 'forecast',
              label: 'Proyeksi Pendapatan',
              icon: <TrendingUp className="w-3.5 h-3.5" />,
            },
            {
              id: 'proposals',
              label: 'Pelacak Proposal',
              icon: <FileText className="w-3.5 h-3.5" />,
              count: dashboardData?.proposals.length ?? 0,
            },
            {
              id: 'lost-analysis',
              label: 'Analisis Deal Gagal',
              icon: <AlertTriangle className="w-3.5 h-3.5" />,
              count: dashboardData?.kpis.dealsLost ?? 0,
            },
          ] as {
            id: CrmSubTab;
            label: string;
            icon: React.ReactNode;
            count?: number;
            alert?: boolean;
          }[]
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
              {typeof tab.count === 'number' && (
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active
                      ? 'text-white'
                      : tab.alert
                        ? 'text-[#DC2626] font-bold'
                        : 'text-slate-400'
                  }`}
                >
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: PIPELINE (KANBAN & TABLE) */}
      {subTab === 'pipeline' && (
        <div className="space-y-5">
          {/* Filters + View Switch */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F4F6F9] rounded-lg border border-slate-200 self-start">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'training', label: 'Pelatihan' },
                    { id: 'consultation', label: 'Konsultasi' },
                    { id: 'partnership', label: 'Kemitraan' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      categoryFilter === tab.id
                        ? 'bg-[#0A192F] text-[#FACC15]'
                        : 'text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {filteredLeads.length} prospek · Weighted: {formatIDR(totalFilteredWeighted)}
                </span>

                <div className="inline-flex items-center p-1 bg-[#F4F6F9] rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setViewMode('kanban')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      viewMode === 'kanban'
                        ? 'bg-[#0A192F] text-white'
                        : 'text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Kanban</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      viewMode === 'table'
                        ? 'bg-[#0A192F] text-white'
                        : 'text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    <span>Tabel</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari organisasi, PIC, industri, lokasi..."
                  className="pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 w-full focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
                />
              </div>

              <select
                aria-label="Filter tahap pipeline"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'all' | PipelineStage)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="all">Semua Tahap (9 Status)</option>
                {ALL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    Tahap: {st}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter prioritas prospek"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(e.target.value as 'all' | LeadPriority)
                }
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="all">Semua Prioritas</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    Prioritas: {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {viewMode === 'kanban' ? (
            /* 9-Column Kanban Board */
            <div className="overflow-x-auto pb-3">
              <div className="grid grid-cols-9 gap-3 min-w-[2160px]">
                {ALL_STAGES.map((stage) => {
                  const stageLeads = filteredLeads.filter((l) => l.stage === stage);
                  const stageValue = stageLeads.reduce(
                    (sum, l) => sum + l.estimatedValue,
                    0
                  );
                  const stageWeighted = stageLeads.reduce(
                    (sum, l) =>
                      sum + Math.round((l.estimatedValue * l.closingProbability) / 100),
                    0
                  );
                  const isOver = dragOverStage === stage;

                  return (
                    <div
                      key={stage}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverStage(stage);
                      }}
                      onDragLeave={() => {
                        if (dragOverStage === stage) setDragOverStage(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverStage(null);
                        const droppedId =
                          e.dataTransfer.getData('text/plain') || draggingLeadId;
                        setDraggingLeadId(null);
                        if (!droppedId) return;
                        const leadObj = leads.find((l) => l.id === droppedId);
                        if (leadObj) handleStageTransition(leadObj, stage);
                      }}
                      className={`rounded-xl border flex flex-col min-h-[380px] transition-colors ${
                        isOver
                          ? 'bg-[#FACC15]/15 border-[#0A192F]'
                          : 'bg-[#F4F6F9] border-slate-200'
                      }`}
                    >
                      <div className="p-3 border-b border-slate-200 bg-white rounded-t-xl">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="text-xs font-bold text-[#0A192F] truncate">
                            {stage}
                          </h3>
                          <span className="font-mono tabular-nums text-[11px] font-bold text-[#0A192F]">
                            {stageLeads.length}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono tabular-nums text-slate-500 mt-1">
                          {formatIDR(stageValue)}
                        </p>
                        {stage !== 'Berhasil' && stage !== 'Tidak Lanjut' && (
                          <p className="text-[10px] font-mono tabular-nums text-slate-400">
                            Weighted: {formatIDR(stageWeighted)}
                          </p>
                        )}
                      </div>

                      <div className="p-2.5 space-y-2.5 flex-1">
                        {stageLeads.length === 0 ? (
                          <div className="p-4 text-center text-[11px] text-slate-400">
                            Kosong — seret kartu ke sini
                          </div>
                        ) : (
                          stageLeads.map((lead) => {
                            const isSelected = selectedLead?.id === lead.id;
                            const weighted = Math.round(
                              (lead.estimatedValue * lead.closingProbability) / 100
                            );
                            return (
                              <div
                                key={lead.id}
                                draggable
                                onDragStart={(e) => {
                                  setDraggingLeadId(lead.id);
                                  e.dataTransfer.setData('text/plain', lead.id);
                                }}
                                onDragEnd={() => {
                                  setDraggingLeadId(null);
                                  setDragOverStage(null);
                                }}
                                className={`bg-white rounded-lg border p-3 space-y-2 cursor-grab active:cursor-grabbing ${
                                  isSelected
                                    ? 'border-[#0A192F] ring-1 ring-[#0A192F]'
                                    : 'border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedLeadId(isSelected ? null : lead.id)
                                    }
                                    className="text-left text-xs font-bold text-[#0A192F] hover:underline cursor-pointer leading-snug"
                                  >
                                    {lead.organization}
                                  </button>
                                  <span
                                    className={`text-[10px] font-bold shrink-0 ${
                                      lead.priority === 'Tinggi'
                                        ? 'text-[#DC2626]'
                                        : lead.priority === 'Sedang'
                                          ? 'text-[#D97706]'
                                          : 'text-slate-500'
                                    }`}
                                  >
                                    {lead.priority}
                                  </span>
                                </div>

                                <p className="text-[11px] text-slate-500 truncate">
                                  {formatCategory(lead.category)} · {lead.contactName}
                                </p>

                                <div className="text-[11px] font-mono tabular-nums text-[#0A192F] space-y-0.5">
                                  <p className="font-semibold">
                                    {formatIDR(lead.estimatedValue)}{' '}
                                    <span className="text-slate-500 font-normal">
                                      ({lead.closingProbability}%)
                                    </span>
                                  </p>
                                  {lead.stage !== 'Berhasil' &&
                                    lead.stage !== 'Tidak Lanjut' && (
                                      <p className="text-[10px] text-slate-500">
                                        W: {formatIDR(weighted)}
                                      </p>
                                    )}
                                </div>

                                {lead.followUpDate && (
                                  <p className="text-[10px] font-mono tabular-nums text-slate-500">
                                    Follow-up: {lead.followUpDate}
                                  </p>
                                )}

                                <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-1">
                                  <select
                                    aria-label={`Pindah tahap ${lead.organization}`}
                                    value={lead.stage}
                                    onChange={(e) =>
                                      handleStageTransition(
                                        lead,
                                        e.target.value as PipelineStage
                                      )
                                    }
                                    className="text-[10px] px-1.5 py-1 rounded border border-slate-200 bg-white text-[#0A192F] max-w-[130px]"
                                  >
                                    {ALL_STAGES.map((st) => (
                                      <option key={st} value={st}>
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedLeadId(isSelected ? null : lead.id)
                                    }
                                    className="text-[10px] font-semibold text-[#0A192F] hover:underline cursor-pointer"
                                  >
                                    Detail
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Table View */
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {filteredLeads.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-semibold text-[#0A192F]">
                    Tidak Ada Prospek yang Sesuai
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Gunakan Generator Prospek Pelatihan, Konsultasi, atau Kemitraan untuk
                    menemukan kandidat, atau catat prospek baru secara manual.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAddLead}
                    className="mt-4 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer"
                  >
                    Catat Prospek Baru
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        <th className="py-3 px-4">Organisasi / Klien</th>
                        <th className="py-3 px-4">Kontak & PIC</th>
                        <th className="py-3 px-4">Kategori</th>
                        <th className="py-3 px-4 text-center">Skor</th>
                        <th className="py-3 px-4">Prioritas</th>
                        <th className="py-3 px-4">Tahap Pipeline</th>
                        <th className="py-3 px-4">Tindak Lanjut</th>
                        <th className="py-3 px-4 text-right">Nilai & Weighted</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredLeads.map((lead) => {
                        const isSelected = selectedLead?.id === lead.id;
                        const weighted = Math.round(
                          (lead.estimatedValue * lead.closingProbability) / 100
                        );
                        return (
                          <tr
                            key={lead.id}
                            className={
                              isSelected ? 'bg-[#FACC15]/15' : 'hover:bg-slate-50/80'
                            }
                          >
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedLeadId(isSelected ? null : lead.id)
                                }
                                className="text-left cursor-pointer group"
                              >
                                <p className="font-semibold text-[#0A192F] group-hover:underline">
                                  {lead.organization}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {[lead.industry, lead.location, lead.sourceLabel]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              </button>
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">
                              <p>{lead.contactName}</p>
                              <p className="text-[11px] text-slate-500">
                                PIC: {lead.salesOwner}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                              {formatCategory(lead.category)}
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono tabular-nums font-bold text-[#0A192F]">
                              {lead.leadScore ? `${lead.leadScore.totalScore}` : '—'}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <select
                                aria-label={`Ubah prioritas ${lead.organization}`}
                                value={lead.priority}
                                onChange={(e) =>
                                  onUpdateLead(lead.id, {
                                    priority: e.target.value as LeadPriority,
                                  })
                                }
                                className={`px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold ${
                                  lead.priority === 'Tinggi'
                                    ? 'text-[#DC2626]'
                                    : lead.priority === 'Sedang'
                                      ? 'text-[#D97706]'
                                      : 'text-slate-600'
                                }`}
                              >
                                {PRIORITIES.map((p) => (
                                  <option key={p} value={p}>
                                    {p}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                aria-label={`Ubah tahap ${lead.organization}`}
                                value={lead.stage}
                                onChange={(e) =>
                                  handleStageTransition(
                                    lead,
                                    e.target.value as PipelineStage
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-[#0A192F]"
                              >
                                {ALL_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {lead.followUpDate || '—'}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                              <p className="font-semibold text-[#0A192F]">
                                {formatIDR(lead.estimatedValue)}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {lead.closingProbability}% · W: {formatIDR(weighted)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedLeadId(isSelected ? null : lead.id)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-[11px] font-semibold text-[#0A192F] hover:bg-slate-100 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>{isSelected ? 'Tutup' : 'Detail'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isSelected) setSelectedLeadId(null);
                                    void onDeleteLead(lead.id);
                                  }}
                                  aria-label={`Hapus prospek ${lead.organization}`}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FOLLOW-UP QUEUES */}
      {subTab === 'followup' && dashboardData && (
        <CrmFollowUpQueue
          queues={dashboardData.followUpQueues}
          onSelectLead={openLeadDetailFromAnywhere}
          onRecordFollowUp={onRecordFollowUp}
          onOpenProposalTab={() => setSubTab('proposals')}
        />
      )}

      {/* TAB 3: REVENUE FORECAST */}
      {subTab === 'forecast' && dashboardData && (
        <CrmRevenueForecastPanel forecast={dashboardData.revenueForecast} />
      )}

      {/* TAB 4: PROPOSAL TRACKER */}
      {subTab === 'proposals' && dashboardData && (
        <CrmProposalTracker
          proposals={dashboardData.proposals}
          leads={leads}
          authToken={authToken}
          onCreateProposal={onCreateProposal}
          onUpdateProposal={onUpdateProposal}
          onAddAttachment={onAddProposalAttachment}
          onDeleteProposal={onDeleteProposal}
        />
      )}

      {/* TAB 5: LOST DEAL ANALYSIS */}
      {subTab === 'lost-analysis' && dashboardData && (
        <CrmLostDealAnalysisPanel
          leads={leads}
          analyses={dashboardData.lostDealAnalyses}
          geminiConfigured={geminiConfigured}
          onAnalyzeLostDeals={onAnalyzeLostDeals}
          onSelectLead={openLeadDetailFromAnywhere}
        />
      )}

      {/* Lead Detail Drawer (Visible from any sub-tab when a lead is clicked) */}
      {selectedLead && (
        <CrmLeadDetailDrawer
          lead={selectedLead}
          activities={activities}
          campaigns={dashboardData?.campaigns ?? []}
          geminiConfigured={geminiConfigured}
          onClose={() => setSelectedLeadId(null)}
          onUpdateLead={onUpdateLead}
          onRecordFollowUp={onRecordFollowUp}
          onRunSalesAssistant={onRunSalesAssistant}
          onRecommendLead={onRecommendLead}
          onApproveLeadDraft={onApproveLeadDraft}
        />
      )}

      {/* Mandatory Lost Reason Modal when marking Tidak Lanjut */}
      <LostReasonModal
        open={Boolean(pendingLostLead)}
        organization={pendingLostLead?.organization ?? ''}
        onCancel={() => setPendingLostLead(null)}
        onConfirm={async (reason, notes) => {
          if (!pendingLostLead) return;
          await onUpdateLead(pendingLostLead.id, {
            stage: 'Tidak Lanjut',
            lostReason: reason,
            lostReasonNotes: notes,
          });
          setPendingLostLead(null);
        }}
      />
    </div>
  );
};
