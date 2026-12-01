import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  History,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { LeadScorePanel } from './LeadScorePanel.tsx';
import { LOST_REASONS } from './Modals.tsx';
import { ALL_LEAD_SOURCES } from '../utils/biAnalytics.ts';
import type {
  ActivityRecord,
  CampaignRecord,
  CeoApprovalStatus,
  ContactVerificationSource,
  CustomerSegment,
  FollowUpRecord,
  LeadCategory,
  LeadPriority,
  LeadRecord,
  LeadSourceChannel,
  LostReason,
  PipelineStage,
} from '../types.ts';

export interface LeadUpdatePayload {
  organization?: string;
  contactName?: string;
  contactVerificationSource?: ContactVerificationSource;
  verifiedEmail?: string;
  verifiedPhone?: string;
  segment?: CustomerSegment;
  leadSource?: LeadSourceChannel;
  campaignId?: string;
  partnerName?: string;
  stage?: PipelineStage;
  priority?: LeadPriority;
  estimatedValue?: number;
  closingProbability?: number;
  expectedClosingDate?: string;
  actualRevenue?: number;
  collectedRevenue?: number;
  partnerRevenueShare?: number;
  salesOwner?: string;
  notes?: string;
  followUpDate?: string;
  website?: string;
  publicContact?: string;
  industry?: string;
  location?: string;
  organizationSize?: string;
  potentialNeeds?: string;
  recommendedSolution?: string;
  sourceLabel?: string;
  lostReason?: LostReason;
  lostReasonNotes?: string;
}

interface CrmLeadDetailDrawerProps {
  lead: LeadRecord;
  activities: ActivityRecord[];
  campaigns?: CampaignRecord[];
  geminiConfigured: boolean;
  onClose: () => void;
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
}

const ALL_STAGES: PipelineStage[] = [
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

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const CrmLeadDetailDrawer: React.FC<CrmLeadDetailDrawerProps> = ({
  lead,
  activities,
  campaigns = [],
  geminiConfigured,
  onClose,
  onUpdateLead,
  onRecordFollowUp,
  onRunSalesAssistant,
  onRecommendLead,
  onApproveLeadDraft,
}) => {
  const [editForm, setEditForm] = useState<LeadUpdatePayload>({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [recommending, setRecommending] = useState(false);
  const [runningAssistant, setRunningAssistant] = useState(false);
  const [ceoNoteInput, setCeoNoteInput] = useState('');
  const [approvingDraft, setApprovingDraft] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [panelNotice, setPanelNotice] = useState<string | null>(null);

  // Quick follow-up form
  const [fuOutcome, setFuOutcome] = useState<FollowUpRecord['outcome']>('Positif / Lanjut');
  const [fuNextDate, setFuNextDate] = useState('');
  const [fuSummary, setFuSummary] = useState('');
  const [savingFu, setSavingFu] = useState(false);

  useEffect(() => {
    setEditForm({
      organization: lead.organization,
      contactName: lead.contactName,
      contactVerificationSource: lead.contactVerificationSource,
      verifiedEmail: lead.verifiedEmail,
      verifiedPhone: lead.verifiedPhone,
      segment: lead.segment,
      leadSource: lead.leadSource,
      campaignId: lead.campaignId ?? '',
      partnerName: lead.partnerName ?? '',
      stage: lead.stage,
      priority: lead.priority,
      estimatedValue: lead.estimatedValue,
      closingProbability: lead.closingProbability,
      expectedClosingDate: lead.expectedClosingDate,
      actualRevenue: lead.actualRevenue,
      collectedRevenue: lead.collectedRevenue,
      partnerRevenueShare: lead.partnerRevenueShare,
      salesOwner: lead.salesOwner,
      notes: lead.notes,
      followUpDate: lead.followUpDate,
      website: lead.website,
      publicContact: lead.publicContact,
      industry: lead.industry,
      location: lead.location,
      organizationSize: lead.organizationSize,
      potentialNeeds: lead.potentialNeeds,
      recommendedSolution: lead.recommendedSolution,
      sourceLabel: lead.sourceLabel,
      lostReason: lead.lostReason || 'Harga',
      lostReasonNotes: lead.lostReasonNotes || '',
    });
    setCeoNoteInput(lead.aiRecommendation?.ceoNote ?? '');
    setPanelError(null);
    setPanelNotice(null);
    setCopiedDraft(false);
  }, [lead]);

  const leadActivities = useMemo(() => {
    return activities.filter(
      (a) =>
        a.leadId === lead.id ||
        a.title.toLowerCase().includes(lead.organization.toLowerCase())
    );
  }, [activities, lead]);

  const computedWeighted = Math.round(
    ((editForm.estimatedValue ?? 0) * (editForm.closingProbability ?? 0)) / 100
  );

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPanelError(null);
    setPanelNotice(null);
    if (editForm.stage === 'Tidak Lanjut' && !editForm.lostReason) {
      setPanelError('Pilih alasan kegagalan sebelum menyimpan status Tidak Lanjut.');
      return;
    }
    setSavingEdit(true);
    try {
      await onUpdateLead(lead.id, editForm);
      setPanelNotice('Perubahan detail prospek, probabilitas, dan catatan berhasil disimpan.');
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setPanelError(null);
    setPanelNotice(null);
    setSavingFu(true);
    try {
      await onRecordFollowUp(lead.id, {
        resultSummary: fuSummary,
        nextFollowUpDate: fuNextDate,
        outcome: fuOutcome,
      });
      setFuSummary('');
      setFuNextDate('');
      setPanelNotice('Hasil tindak lanjut dan jadwal berikutnya berhasil dicatat.');
    } catch (err) {
      setPanelError(
        err instanceof Error ? err.message : 'Gagal mencatat tindak lanjut.'
      );
    } finally {
      setSavingFu(false);
    }
  };

  const handleRunAssistant = async () => {
    setPanelError(null);
    setPanelNotice(null);
    setRunningAssistant(true);
    try {
      await onRunSalesAssistant(lead.id);
      setPanelNotice('Rekomendasi Asisten Penjualan AI berhasil diperbarui.');
    } catch (err) {
      setPanelError(
        err instanceof Error ? err.message : 'Gagal menjalankan Asisten Penjualan AI.'
      );
    } finally {
      setRunningAssistant(false);
    }
  };

  const handleRunAiRecommend = async () => {
    setPanelError(null);
    setPanelNotice(null);
    setRecommending(true);
    try {
      await onRecommendLead(lead.id);
      setPanelNotice(
        'Skor prospek dan draf pendekatan AI diperbarui. Menunggu persetujuan CEO Ade.'
      );
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : 'Gagal membuat rekomendasi AI.');
    } finally {
      setRecommending(false);
    }
  };

  const handleApproveDraft = async (status: CeoApprovalStatus) => {
    setPanelError(null);
    setPanelNotice(null);
    setApprovingDraft(true);
    try {
      await onApproveLeadDraft(lead.id, status, ceoNoteInput);
      setPanelNotice(`Status persetujuan CEO Ade diperbarui menjadi: ${status}.`);
    } catch (err) {
      setPanelError(
        err instanceof Error ? err.message : 'Gagal menyimpan keputusan CEO.'
      );
    } finally {
      setApprovingDraft(false);
    }
  };

  const handleCopyApprovedDraft = async () => {
    if (!lead.aiRecommendation) return;
    const rec = lead.aiRecommendation;
    if (rec.approvalStatus !== 'Disetujui CEO') return;
    const text =
      rec.draftChannel === 'Email'
        ? `Subjek: ${rec.draftSubject}\n\n${rec.draftMessage}`
        : rec.draftMessage;
    await navigator.clipboard.writeText(text);
    setCopiedDraft(true);
    setTimeout(() => setCopiedDraft(false), 2500);
  };

  return (
    <section
      aria-label={`Detail prospek ${lead.organization}`}
      className="bg-white border border-[#0A192F]/30 rounded-xl p-6 space-y-6"
    >
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-[11px] font-semibold text-slate-500">
            Detail Prospek · {formatCategory(lead.category)} · Sumber: {lead.sourceLabel}
          </p>
          <h2 className="font-display text-lg font-bold text-[#0A192F] mt-0.5">
            {lead.organization}
          </h2>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            Verifikasi Web: {lead.verificationStatus} · Riset: {formatDateTime(lead.researchDate)} · PIC Sales: {lead.salesOwner}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={runningAssistant || !geminiConfigured}
            onClick={handleRunAssistant}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-bold text-[#0A192F] cursor-pointer disabled:opacity-60"
          >
            {runningAssistant ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {lead.salesAssistant
                ? 'Perbarui Asisten Penjualan AI'
                : 'Jalankan Asisten Penjualan AI'}
            </span>
          </button>

          <button
            type="button"
            disabled={recommending || !geminiConfigured}
            onClick={handleRunAiRecommend}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
          >
            {recommending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
            )}
            <span>{lead.aiRecommendation ? 'Perbarui Skor & Draf' : 'Nilai Skor 0–100'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail prospek"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Tutup</span>
          </button>
        </div>
      </div>

      {panelError && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {panelError}
        </div>
      )}

      {panelNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {panelNotice}
        </div>
      )}

      {/* Full Editable Lead Detail Form */}
      <form onSubmit={handleSaveEdit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[#0A192F] tracking-wide">
            Data Pelanggan, Verifikasi Kontak, Proyeksi & Jadwal
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#0A192F] bg-[#F4F6F9] px-3 py-1 rounded border border-slate-200">
            Weighted Pipeline: <strong>{formatIDR(computedWeighted)}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Organisasi / Pelanggan
            </label>
            <input
              type="text"
              required
              value={editForm.organization ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, organization: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Narahubung (Hanya Terverifikasi Publik / CEO)
            </label>
            <input
              type="text"
              required
              value={editForm.contactName ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, contactName: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <UserCheck className="w-3 h-3" />
              <span>Sumber Verifikasi Kontak</span>
            </label>
            <select
              value={editForm.contactVerificationSource ?? 'Belum Terverifikasi'}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  contactVerificationSource: e.target.value as ContactVerificationSource,
                }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            >
              <option value="Publik Terverifikasi">Publik Terverifikasi</option>
              <option value="Disediakan CEO">Disediakan CEO</option>
              <option value="Belum Terverifikasi">Belum Terverifikasi</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email Terverifikasi
            </label>
            <input
              type="email"
              value={editForm.verifiedEmail ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, verifiedEmail: e.target.value }))
              }
              placeholder="Hanya jika terverifikasi"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Telepon / WhatsApp Terverifikasi
            </label>
            <input
              type="text"
              value={editForm.verifiedPhone ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, verifiedPhone: e.target.value }))
              }
              placeholder="Hanya jika terverifikasi"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kontak Bisnis Publik
            </label>
            <input
              type="text"
              value={editForm.publicContact ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, publicContact: e.target.value }))
              }
              placeholder="Tidak tersedia secara publik"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Situs Web Resmi
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={editForm.website ?? ''}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, website: e.target.value }))
                }
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
              {isSafeHttpUrl(editForm.website ?? '') && (
                <a
                  href={editForm.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Buka situs web prospek"
                  className="p-2 rounded-lg border border-slate-300 text-[#0A192F] hover:bg-slate-50 shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Penanggung Jawab Sales (Owner)
            </label>
            <input
              type="text"
              value={editForm.salesOwner ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, salesOwner: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Industri & Lokasi
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={editForm.industry ?? ''}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, industry: e.target.value }))
                }
                placeholder="Industri"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
              <input
                type="text"
                value={editForm.location ?? ''}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, location: e.target.value }))
                }
                placeholder="Lokasi"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tahap Pipeline
            </label>
            <select
              value={editForm.stage ?? 'Baru'}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  stage: e.target.value as PipelineStage,
                }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            >
              {ALL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Prioritas Prospek
            </label>
            <select
              value={editForm.priority ?? 'Sedang'}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  priority: e.target.value as LeadPriority,
                }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>Jadwal Tindak Lanjut Berikutnya</span>
            </label>
            <input
              type="date"
              value={editForm.followUpDate ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, followUpDate: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Estimasi Nilai Deal (IDR)
            </label>
            <input
              type="number"
              min={0}
              step={100000}
              value={editForm.estimatedValue ?? 0}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  estimatedValue: Number(e.target.value) || 0,
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Probabilitas Closing (0–100%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={editForm.closingProbability ?? 0}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  closingProbability: Math.max(
                    0,
                    Math.min(100, Number(e.target.value) || 0)
                  ),
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Tanggal Closing
            </label>
            <input
              type="date"
              value={editForm.expectedClosingDate ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  expectedClosingDate: e.target.value,
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-lg bg-[#F4F6F9] border border-slate-200">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Segmen Pelanggan (B2B / B2C)
            </label>
            <select
              value={editForm.segment ?? 'B2B'}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  segment: e.target.value as CustomerSegment,
                }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            >
              <option value="B2B">B2B (Institusi / Korporasi)</option>
              <option value="B2C">B2C (Individu / Komunitas)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kanal / Sumber Prospek (BI)
            </label>
            <select
              value={editForm.leadSource ?? 'Direct Outreach'}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  leadSource: e.target.value as LeadSourceChannel,
                }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            >
              {ALL_LEAD_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Atribusi Kampanye
            </label>
            <select
              value={editForm.campaignId ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, campaignId: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            >
              <option value="">Tidak Terhubung Kampanye</option>
              {campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.name} ({camp.channel})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Mitra / Partner (Bila Kemitraan)
            </label>
            <input
              type="text"
              value={editForm.partnerName ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, partnerName: e.target.value }))
              }
              placeholder="Opsional — nama mitra penyalur"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kewajiban Bagi Hasil Mitra (IDR)
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={editForm.partnerRevenueShare ?? 0}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  partnerRevenueShare: Number(e.target.value) || 0,
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>
        </div>

        {editForm.stage === 'Berhasil' && (
          <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-emerald-900 mb-1">
                Pendapatan Terkontrak / Nilai Deal Won (IDR)
              </label>
              <p className="text-[11px] text-emerald-700 mb-2">
                Nilai kontrak final yang disepakati pada tahap Berhasil.
              </p>
              <input
                type="number"
                min={0}
                step={100000}
                value={editForm.actualRevenue ?? 0}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    actualRevenue: Number(e.target.value) || 0,
                  }))
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-emerald-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-emerald-900 mb-1">
                Pendapatan Tertagih / Kas Masuk Aktual (IDR)
              </label>
              <p className="text-[11px] text-emerald-700 mb-2">
                Kas yang benar-benar sudah dibayarkan klien (terpisah dari pipeline).
              </p>
              <input
                type="number"
                min={0}
                step={100000}
                value={editForm.collectedRevenue ?? 0}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    collectedRevenue: Number(e.target.value) || 0,
                  }))
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-emerald-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        )}

        {editForm.stage === 'Tidak Lanjut' && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-red-900 mb-1">
                Alasan Tidak Lanjut (Wajib)
              </label>
              <select
                value={editForm.lostReason ?? 'Harga'}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    lostReason: e.target.value as LostReason,
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-red-300 bg-white"
              >
                {LOST_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-red-900 mb-1">
                Catatan Pembelajaran / Kendala
              </label>
              <input
                type="text"
                value={editForm.lostReasonNotes ?? ''}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, lostReasonNotes: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-red-300 bg-white"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kebutuhan Pelanggan
            </label>
            <textarea
              rows={2}
              value={editForm.potentialNeeds ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, potentialNeeds: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Solusi Cuanza yang Direkomendasikan
            </label>
            <textarea
              rows={2}
              value={editForm.recommendedSolution ?? ''}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, recommendedSolution: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Catatan Internal & Ringkasan Diskusi
          </label>
          <textarea
            rows={2}
            value={editForm.notes ?? ''}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, notes: e.target.value }))
            }
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {isSafeHttpUrl(lead.sourceUrl) ? (
            <a
              href={lead.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A192F] hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Tautan Sumber Asli ({lead.sourceLabel})</span>
            </a>
          ) : (
            <span className="text-[11px] text-slate-500">
              Sumber asli: {lead.sourceLabel} (tanpa tautan eksternal)
            </span>
          )}

          <button
            type="submit"
            disabled={savingEdit}
            className="px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-bold text-[#0A192F] cursor-pointer disabled:opacity-60"
          >
            {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan Prospek'}
          </button>
        </div>
      </form>

      {/* Quick Follow-up Logger + History */}
      <div className="rounded-xl border border-slate-200 bg-[#F4F6F9]/50 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            <span>Catatan & Jadwal Tindak Lanjut ({lead.followUpHistory.length})</span>
          </h3>
        </div>

        <form onSubmit={handleQuickFollowUp} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <select
            value={fuOutcome}
            onChange={(e) =>
              setFuOutcome(e.target.value as FollowUpRecord['outcome'])
            }
            className="md:col-span-3 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          >
            <option value="Positif / Lanjut">Positif / Lanjut</option>
            <option value="Menunggu Respons">Menunggu Respons</option>
            <option value="Jadwal Ulang">Jadwal Ulang</option>
            <option value="Tidak Lanjut">Tidak Lanjut</option>
          </select>

          <input
            type="date"
            value={fuNextDate}
            onChange={(e) => setFuNextDate(e.target.value)}
            aria-label="Tanggal tindak lanjut berikutnya"
            className="md:col-span-3 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
          />

          <input
            type="text"
            required
            minLength={3}
            value={fuSummary}
            onChange={(e) => setFuSummary(e.target.value)}
            placeholder="Catat hasil tindak lanjut (mis. HR meminta proposal 2 batch)..."
            className="md:col-span-4 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          />

          <button
            type="submit"
            disabled={savingFu}
            className="md:col-span-2 px-3 py-2 rounded-lg bg-[#0A192F] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {savingFu ? 'Mencatat...' : 'Catat Follow-Up'}
          </button>
        </form>

        {lead.followUpHistory.length > 0 && (
          <ul className="divide-y divide-slate-200/70 bg-white rounded-lg border border-slate-200 px-4">
            {[...lead.followUpHistory].reverse().map((entry) => (
              <li key={entry.id} className="py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <span className="font-semibold text-[#0A192F]">{entry.outcome}</span>
                  <span className="text-slate-600"> — {entry.resultSummary}</span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                  {formatDateTime(entry.recordedAt)} · Berikutnya: {entry.nextFollowUpDate || '-'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* AI Sales Assistant Advice */}
      {lead.salesAssistant && (
        <div className="rounded-xl border border-[#0A192F]/25 bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D97706]" />
              <h3 className="text-sm font-bold text-[#0A192F]">
                Asisten Penjualan AI — Strategi Closing & Mitigasi Risiko
              </h3>
            </div>
            <span
              className={`text-xs font-bold ${
                lead.salesAssistant.lossRisk.level === 'Tinggi'
                  ? 'text-[#DC2626]'
                  : lead.salesAssistant.lossRisk.level === 'Sedang'
                    ? 'text-[#D97706]'
                    : 'text-[#16A34A]'
              }`}
            >
              Risiko Kegagalan: {lead.salesAssistant.lossRisk.level} ·{' '}
              <span className="font-mono font-normal text-slate-500">
                {formatDateTime(lead.salesAssistant.generatedAt)}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-1">
              <p className="font-bold text-[#0A192F]">Langkah Aksi Berikutnya</p>
              <p className="text-slate-700 leading-relaxed">{lead.salesAssistant.nextAction}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-1">
              <p className="font-bold text-[#0A192F]">Pendekatan Komunikasi</p>
              <p className="text-slate-700 leading-relaxed">
                {lead.salesAssistant.communicationApproach}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 space-y-1">
              <p className="font-bold text-[#0A192F]">Struktur Proposal Disarankan</p>
              <ol className="list-decimal pl-4 space-y-1 text-slate-700">
                {lead.salesAssistant.proposalStructure.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ol>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0A192F] text-white space-y-1">
              <p className="font-bold text-[#FACC15]">Strategi Closing</p>
              <p className="text-slate-100 leading-relaxed">
                {lead.salesAssistant.closingStrategy}
              </p>
            </div>
          </div>

          {lead.salesAssistant.potentialObjections.length > 0 && (
            <div className="space-y-2 text-xs">
              <p className="font-bold text-[#0A192F]">Antisipasi Keberatan & Respons</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lead.salesAssistant.potentialObjections.map((obj, idx) => (
                  <div key={idx} className="p-3 rounded-lg border border-slate-200 space-y-1">
                    <p className="font-semibold text-[#DC2626]">Keberatan: {obj.objection}</p>
                    <p className="text-slate-700">Respons: {obj.response}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <p className="font-semibold text-[#0A192F]">Faktor Risiko & Mitigasi</p>
              <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                {lead.salesAssistant.lossRisk.factors.map((f, idx) => (
                  <li key={idx}>{f}</li>
                ))}
              </ul>
              <p className="text-slate-700 mt-1">
                <strong>Mitigasi:</strong> {lead.salesAssistant.lossRisk.mitigation}
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-[#0A192F]">Basis Data & Asumsi AI</p>
              <p className="text-[11px] font-semibold text-[#16A34A]">Fakta Terverifikasi:</p>
              <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                {lead.salesAssistant.verifiedFactsUsed.map((vf, idx) => (
                  <li key={idx}>{vf}</li>
                ))}
              </ul>
              <p className="text-[11px] font-semibold text-[#D97706] mt-1">Asumsi:</p>
              <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                {lead.salesAssistant.assumptions.map((as, idx) => (
                  <li key={idx}>{as}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Lead Score 0-100 */}
      {lead.leadScore && <LeadScorePanel score={lead.leadScore} />}

      {/* AI Outreach Draft + CEO Ade Approval Gate */}
      {lead.aiRecommendation && (
        <div className="rounded-xl border border-slate-200 bg-[#F4F6F9]/60 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0A192F]" />
              <h3 className="text-sm font-bold text-[#0A192F]">
                Draf Pendekatan AI & Persetujuan Manual CEO Ade
              </h3>
            </div>
            <span
              className={`text-xs font-bold ${
                lead.aiRecommendation.approvalStatus === 'Disetujui CEO'
                  ? 'text-[#16A34A]'
                  : lead.aiRecommendation.approvalStatus === 'Perlu Revisi'
                    ? 'text-[#DC2626]'
                    : 'text-[#D97706]'
              }`}
            >
              {lead.aiRecommendation.approvalStatus}
            </span>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-[#0A192F]">
                Draf {lead.aiRecommendation.draftChannel}: {lead.aiRecommendation.draftSubject}
              </p>
              <button
                type="button"
                disabled={lead.aiRecommendation.approvalStatus !== 'Disetujui CEO'}
                onClick={handleCopyApprovedDraft}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0A192F] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {copiedDraft ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Draf Disetujui</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-slate-700 whitespace-pre-line leading-relaxed border-t border-slate-100 pt-2">
              {lead.aiRecommendation.draftMessage}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <input
              type="text"
              value={ceoNoteInput}
              onChange={(e) => setCeoNoteInput(e.target.value)}
              placeholder="Catatan CEO Ade sebelum menyetujui atau meminta revisi draf..."
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={approvingDraft}
                onClick={() => handleApproveDraft('Perlu Revisi')}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-60"
              >
                Minta Revisi
              </button>
              <button
                type="button"
                disabled={approvingDraft}
                onClick={() => handleApproveDraft('Disetujui CEO')}
                className="px-3.5 py-2 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                Setujui CEO Ade
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Sistem tidak pernah mengirim pesan, email, WhatsApp, atau proposal secara otomatis.
            Pengiriman dilakukan secara manual oleh CEO Ade.
          </p>
        </div>
      )}

      {/* Activity History for this Lead */}
      <div className="border-t border-slate-200 pt-4 space-y-2">
        <h3 className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          <span>Riwayat Aktivitas Prospek</span>
        </h3>
        {leadActivities.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada catatan aktivitas khusus.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-xs">
            {leadActivities.slice(0, 8).map((act) => (
              <li
                key={act.id}
                className="py-2 flex items-center justify-between gap-2 text-slate-700"
              >
                <span>{act.title}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                  {formatDateTime(act.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
