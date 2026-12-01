import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ALL_LEAD_SOURCES } from '../utils/biAnalytics.ts';
import type {
  CampaignRecord,
  ContactVerificationSource,
  CustomerSegment,
  LeadCategory,
  LeadPriority,
  LeadSourceChannel,
  LostReason,
  PipelineStage,
  PriorityTask,
} from '../types.ts';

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

export const LOST_REASONS: LostReason[] = [
  'Harga',
  'Waktu / Timing',
  'Tidak Ada Anggaran',
  'Tidak Ada Respons',
  'Kompetitor',
  'Ketidaksesuaian Produk',
  'Lainnya',
];

interface AddLeadModalProps {
  open: boolean;
  campaigns?: CampaignRecord[];
  onClose: () => void;
  onSubmit: (payload: {
    organization: string;
    contactName: string;
    contactVerificationSource: ContactVerificationSource;
    verifiedEmail: string;
    verifiedPhone: string;
    category: LeadCategory;
    segment: CustomerSegment;
    leadSource: LeadSourceChannel;
    campaignId?: string;
    partnerName?: string;
    partnerRevenueShare?: number;
    collectedRevenue?: number;
    stage: PipelineStage;
    priority: LeadPriority;
    estimatedValue: number;
    closingProbability: number;
    expectedClosingDate: string;
    salesOwner: string;
    followUpDate: string;
    website: string;
    publicContact: string;
    industry: string;
    location: string;
    potentialNeeds: string;
    recommendedSolution: string;
    lostReason?: LostReason;
    lostReasonNotes?: string;
    notes: string;
  }) => Promise<void>;
}

export const AddLeadModal: React.FC<AddLeadModalProps> = ({
  open,
  campaigns = [],
  onClose,
  onSubmit,
}) => {
  const [organization, setOrganization] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactVerificationSource, setContactVerificationSource] =
    useState<ContactVerificationSource>('Disediakan CEO');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [category, setCategory] = useState<LeadCategory>('training');
  const [segment, setSegment] = useState<CustomerSegment>('B2B');
  const [leadSource, setLeadSource] = useState<LeadSourceChannel>('Direct Outreach');
  const [campaignId, setCampaignId] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [partnerRevenueShare, setPartnerRevenueShare] = useState('0');
  const [collectedRevenue, setCollectedRevenue] = useState('0');
  const [stage, setStage] = useState<PipelineStage>('Baru');
  const [priority, setPriority] = useState<LeadPriority>('Sedang');
  const [estimatedValue, setEstimatedValue] = useState('0');
  const [closingProbability, setClosingProbability] = useState('10');
  const [expectedClosingDate, setExpectedClosingDate] = useState('');
  const [salesOwner, setSalesOwner] = useState('CEO Ade');
  const [followUpDate, setFollowUpDate] = useState('');
  const [website, setWebsite] = useState('');
  const [publicContact, setPublicContact] = useState('');
  const [industry, setIndustry] = useState('');
  const [location, setLocation] = useState('');
  const [potentialNeeds, setPotentialNeeds] = useState('');
  const [recommendedSolution, setRecommendedSolution] = useState('');
  const [lostReason, setLostReason] = useState<LostReason>('Harga');
  const [lostReasonNotes, setLostReasonNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        organization,
        contactName,
        contactVerificationSource,
        verifiedEmail,
        verifiedPhone,
        category,
        segment,
        leadSource,
        campaignId: campaignId || undefined,
        partnerName: partnerName.trim() || undefined,
        partnerRevenueShare: Number(partnerRevenueShare) || 0,
        collectedRevenue: stage === 'Berhasil' ? Number(collectedRevenue) || 0 : 0,
        stage,
        priority,
        estimatedValue: Number(estimatedValue) || 0,
        closingProbability: Math.max(0, Math.min(100, Number(closingProbability) || 0)),
        expectedClosingDate,
        salesOwner,
        followUpDate,
        website,
        publicContact,
        industry,
        location,
        potentialNeeds,
        recommendedSolution,
        lostReason: stage === 'Tidak Lanjut' ? lostReason : undefined,
        lostReasonNotes: stage === 'Tidak Lanjut' ? lostReasonNotes : undefined,
        notes,
      });
      setOrganization('');
      setContactName('');
      setContactVerificationSource('Disediakan CEO');
      setVerifiedEmail('');
      setVerifiedPhone('');
      setCategory('training');
      setSegment('B2B');
      setLeadSource('Direct Outreach');
      setCampaignId('');
      setPartnerName('');
      setPartnerRevenueShare('0');
      setCollectedRevenue('0');
      setStage('Baru');
      setPriority('Sedang');
      setEstimatedValue('0');
      setClosingProbability('10');
      setExpectedClosingDate('');
      setSalesOwner('CEO Ade');
      setFollowUpDate('');
      setWebsite('');
      setPublicContact('');
      setIndustry('');
      setLocation('');
      setPotentialNeeds('');
      setRecommendedSolution('');
      setLostReason('Harga');
      setLostReasonNotes('');
      setNotes('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan prospek.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/55 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-lead-title"
    >
      <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="modal-lead-title" className="font-display text-base font-bold text-[#0A192F]">
            Catat Prospek Baru ke CRM
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-[#0A192F] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="lead-org"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Organisasi / Pelanggan
              </label>
              <input
                id="lead-org"
                type="text"
                required
                minLength={2}
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Contoh: PT Nusantara Sejahtera"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label
                htmlFor="lead-contact"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Narahubung (Hanya Jika Terverifikasi / Disediakan CEO)
              </label>
              <input
                id="lead-contact"
                type="text"
                required
                minLength={2}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Contoh: Divisi HR / Ibu Rina"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="lead-contact-source"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Sumber Verifikasi Kontak
              </label>
              <select
                id="lead-contact-source"
                value={contactVerificationSource}
                onChange={(e) =>
                  setContactVerificationSource(e.target.value as ContactVerificationSource)
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="Disediakan CEO">Disediakan CEO</option>
                <option value="Publik Terverifikasi">Publik Terverifikasi</option>
                <option value="Belum Terverifikasi">Belum Terverifikasi</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="lead-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email Terverifikasi (Opsional)
              </label>
              <input
                id="lead-email"
                type="email"
                value={verifiedEmail}
                onChange={(e) => setVerifiedEmail(e.target.value)}
                placeholder="nama@perusahaan.co.id"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label
                htmlFor="lead-phone"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Telepon / WhatsApp Terverifikasi
              </label>
              <input
                id="lead-phone"
                type="text"
                value={verifiedPhone}
                onChange={(e) => setVerifiedPhone(e.target.value)}
                placeholder="+62..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="lead-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kategori Layanan
              </label>
              <select
                id="lead-category"
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as LeadCategory;
                  setCategory(nextCat);
                  setSegment(nextCat === 'consultation' ? 'B2C' : 'B2B');
                  if (nextCat === 'partnership') setLeadSource('Kemitraan');
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="training">Pelatihan Korporasi</option>
                <option value="consultation">Konsultasi Finansial</option>
                <option value="partnership">Kemitraan Strategis</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="lead-stage"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Tahap Pipeline
              </label>
              <select
                id="lead-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as PipelineStage)}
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
              <label
                htmlFor="lead-priority"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Prioritas
              </label>
              <select
                id="lead-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as LeadPriority)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="Tinggi">Tinggi</option>
                <option value="Sedang">Sedang</option>
                <option value="Rendah">Rendah</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3 rounded-lg bg-[#F4F6F9] border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Segmen Pelanggan (BI)
              </label>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value as CustomerSegment)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="B2B">B2B (Institusi / Korporasi)</option>
                <option value="B2C">B2C (Individu / Komunitas)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kanal / Sumber Prospek
              </label>
              <select
                value={leadSource}
                onChange={(e) => setLeadSource(e.target.value as LeadSourceChannel)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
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
                Kampanye Terhubung (Opsional)
              </label>
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="">Tanpa Kampanye Khusus</option>
                {campaigns.map((camp) => (
                  <option key={camp.id} value={camp.id}>
                    {camp.name} ({camp.channel})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Mitra / Partner (Opsional)
              </label>
              <input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Isi jika berasal dari mitra..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bagi Hasil Mitra (IDR)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={partnerRevenueShare}
                onChange={(e) => setPartnerRevenueShare(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
              />
            </div>

            {stage === 'Berhasil' && (
              <div>
                <label className="block text-xs font-semibold text-emerald-800 mb-1">
                  Pendapatan Tertagih Kas (IDR)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={collectedRevenue}
                  onChange={(e) => setCollectedRevenue(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-emerald-300 bg-white"
                />
              </div>
            )}
          </div>

          {stage === 'Tidak Lanjut' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-lg bg-red-50/70 border border-red-200">
              <div>
                <label className="block text-xs font-semibold text-red-900 mb-1">
                  Alasan Tidak Lanjut (Wajib)
                </label>
                <select
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value as LostReason)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-red-300 bg-white focus:outline-none"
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
                  Catatan Alasan Kegagalan
                </label>
                <input
                  type="text"
                  value={lostReasonNotes}
                  onChange={(e) => setLostReasonNotes(e.target.value)}
                  placeholder="Detail kendala..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-red-300 bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="lead-value"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Estimasi Nilai (IDR)
              </label>
              <input
                id="lead-value"
                type="number"
                min={0}
                step={100000}
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label
                htmlFor="lead-prob"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Probabilitas (%)
              </label>
              <input
                id="lead-prob"
                type="number"
                min={0}
                max={100}
                value={closingProbability}
                onChange={(e) => setClosingProbability(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label
                htmlFor="lead-closing-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Target Tanggal Closing
              </label>
              <input
                id="lead-closing-date"
                type="date"
                value={expectedClosingDate}
                onChange={(e) => setExpectedClosingDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label
                htmlFor="lead-followup"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Jadwal Tindak Lanjut
              </label>
              <input
                id="lead-followup"
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Penanggung Jawab Sales
              </label>
              <input
                type="text"
                value={salesOwner}
                onChange={(e) => setSalesOwner(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Situs Web Resmi
              </label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Industri / Lokasi
              </label>
              <input
                type="text"
                value={industry || location ? `${industry}${location ? ` · ${location}` : ''}` : ''}
                onChange={(e) => {
                  const [ind, loc] = e.target.value.split('·').map((s) => s.trim());
                  setIndustry(ind || '');
                  setLocation(loc || '');
                }}
                placeholder="Perbankan · Jakarta"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kebutuhan Pelanggan
              </label>
              <input
                type="text"
                value={potentialNeeds}
                onChange={(e) => setPotentialNeeds(e.target.value)}
                placeholder="Masalah keuangan yang ingin diselesaikan..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Solusi Cuanza yang Direkomendasikan
              </label>
              <input
                type="text"
                value={recommendedSolution}
                onChange={(e) => setRecommendedSolution(e.target.value)}
                placeholder="Contoh: Corporate Financial Wellness"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="lead-notes"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Catatan Singkat (Opsional)
            </label>
            <textarea
              id="lead-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Konteks pertemuan atau rencana tindak lanjut..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Prospek'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface LostReasonModalProps {
  open: boolean;
  organization: string;
  onCancel: () => void;
  onConfirm: (reason: LostReason, notes: string) => Promise<void>;
}

export const LostReasonModal: React.FC<LostReasonModalProps> = ({
  open,
  organization,
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState<LostReason>('Harga');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm(reason, notes);
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-lost-title"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="modal-lost-title" className="font-display text-base font-bold text-[#0A192F]">
            Catat Alasan Tidak Lanjut (Deal Gagal)
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-[#0A192F] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600">
            Menandai <span className="font-semibold text-[#0A192F]">{organization}</span> sebagai{' '}
            <span className="font-semibold text-[#DC2626]">Tidak Lanjut</span> wajib menyertakan
            alasan utama untuk analisis perbaikan pipeline Cuanza.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alasan Utama
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as LostReason)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            >
              {LOST_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Pembelajaran / Detail Kendala
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Anggaran pelatihan tahun ini sudah dialokasikan ke vendor internal..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Konfirmasi Tidak Lanjut'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AddTaskModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    module: string;
    dueDate: string;
    priority: PriorityTask['priority'];
  }) => Promise<void>;
}

export const AddTaskModal: React.FC<AddTaskModalProps> = ({
  open,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [moduleName, setModuleName] = useState('Ringkasan Eksekutif');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<PriorityTask['priority']>('Tinggi');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        title,
        module: moduleName,
        dueDate,
        priority,
      });
      setTitle('');
      setPriority('Tinggi');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tugas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-task-title"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="modal-task-title" className="font-display text-base font-bold text-[#0A192F]">
            Tambah Tugas Prioritas
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-[#0A192F] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Judul Tugas
            </label>
            <input
              id="task-title"
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Kirim proposal pelatihan finansial Q1"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-module"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Modul Terkait
              </label>
              <select
                id="task-module"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="Ringkasan Eksekutif">Ringkasan Eksekutif</option>
                <option value="Prospek Pelatihan">Prospek Pelatihan</option>
                <option value="Prospek Konsultasi">Prospek Konsultasi</option>
                <option value="Pipeline Kemitraan">Pipeline Kemitraan</option>
                <option value="Strategi Pemasaran">Strategi Pemasaran</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Tingkat Prioritas
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as PriorityTask['priority'])
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="Tinggi">Tinggi</option>
                <option value="Sedang">Sedang</option>
                <option value="Rendah">Rendah</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="task-due"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Tenggat Waktu
            </label>
            <input
              id="task-due"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
