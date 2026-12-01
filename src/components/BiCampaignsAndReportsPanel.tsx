import React, { useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Handshake,
  Loader2,
  Megaphone,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ALL_LEAD_SOURCES } from '../utils/biAnalytics.ts';
import {
  exportManagementReportToExcelCsv,
  exportManagementReportToPdf,
} from '../utils/biExport.ts';
import type {
  BiComputedMetrics,
  BiFilterState,
  BiInsightRecord,
  CampaignRecord,
  CampaignStatus,
  CeoApprovalStatus,
  CustomerSegment,
  LeadSourceChannel,
  ManagementReportRecord,
} from '../types.ts';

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

const CUANZA_PRODUCT_OPTIONS = [
  'Corporate Financial Wellness',
  'Pelatihan Analisis Kredit',
  'Pelatihan Literasi Keuangan',
  'Program Persiapan Pensiun',
  'Konsultasi Perencanaan Finansial Personal',
  'Financial Checkup & Manajemen Utang',
  'Perencanaan Dana Pendidikan & Keluarga',
  'Kemitraan Strategis & Co-Branded',
];

const BI_QUESTION_PRESETS = [
  'Produk atau layanan Cuanza mana yang berkinerja terbaik saat ini berdasarkan data aktual?',
  'Kanal akuisisi mana yang paling efektif menghasilkan prospek terkualifikasi dan deal Berhasil?',
  'Di mana masalah konversi utama pada funnel penjualan kita saat ini?',
  'Berdasarkan data saat ini, apakah Cuanza perlu memprioritaskan segmen B2B atau B2C?',
  'Kampanye mana yang perlu diperbaiki atau dihentikan berdasarkan rasio biaya dan hasil?',
  'Peluang pendapatan apa yang paling realistis untuk dikejar bulan depan?',
];

interface CampaignsAndPartnershipsTabProps {
  metrics: BiComputedMetrics;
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
}

export const CampaignsAndPartnershipsTab: React.FC<
  CampaignsAndPartnershipsTabProps
> = ({ metrics, onCreateCampaign, onUpdateCampaign, onDeleteCampaign }) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [objective, setObjective] = useState('');
  const [audience, setAudience] = useState('');
  const [product, setProduct] = useState(CUANZA_PRODUCT_OPTIONS[0]);
  const [channel, setChannel] = useState<LeadSourceChannel>('LinkedIn');
  const [segment, setSegment] = useState<'B2B' | 'B2C' | 'Keduanya'>('B2B');
  const [startDate, setStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState('');
  const [budget, setBudget] = useState('0');
  const [actualSpend, setActualSpend] = useState('');
  const [status, setStatus] = useState<CampaignStatus>('Aktif');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingSpendId, setEditingSpendId] = useState<string | null>(null);
  const [spendInput, setSpendInput] = useState('');

  const handleSubmitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await onCreateCampaign({
        name,
        objective,
        audience,
        product,
        channel,
        segment,
        startDate,
        endDate,
        budget: Number(budget) || 0,
        actualSpend: actualSpend.trim() === '' ? null : Number(actualSpend) || 0,
        status,
        notes,
      });
      setName('');
      setObjective('');
      setAudience('');
      setBudget('0');
      setActualSpend('');
      setNotes('');
      setShowForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan kampanye.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Campaign Management & Strictly Gated ROI */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0A192F]" />
              <span>Manajemen & Evaluasi Kampanye Pemasaran</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              CPL, Biaya per Prospek Terkualifikasi (CPQL), CAC, dan ROI hanya dihitung
              apabila biaya aktual dan konversi tercatat lengkap.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>{showForm ? 'Tutup Form' : 'Buat Kampanye Baru'}</span>
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmitCampaign}
            className="p-4 rounded-xl bg-[#F4F6F9] border border-slate-200 space-y-4"
          >
            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Kampanye
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Program Wellness HRD Q2"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tujuan Kampanye
                </label>
                <input
                  type="text"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="Contoh: Akuisisi 15 korporasi B2B"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Audiens
                </label>
                <input
                  type="text"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  placeholder="Contoh: HRD & L&D Perusahaan Menengah"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Produk / Layanan Fokus
                </label>
                <select
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                >
                  {CUANZA_PRODUCT_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kanal Utama
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as LeadSourceChannel)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                >
                  {ALL_LEAD_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Segmen
                  </label>
                  <select
                    value={segment}
                    onChange={(e) =>
                      setSegment(e.target.value as CustomerSegment | 'Keduanya')
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="B2B">B2B</option>
                    <option value="B2C">B2C</option>
                    <option value="Keduanya">Keduanya</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CampaignStatus)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Direncanakan">Direncanakan</option>
                    <option value="Aktif">Aktif</option>
                    <option value="Jeda">Jeda</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Mulai & Selesai
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
                  />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Anggaran Rencana (IDR)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Biaya Aktual Terpakai (Kosongkan jika belum ada)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={actualSpend}
                  onChange={(e) => setActualSpend(e.target.value)}
                  placeholder="Biarkan kosong jika belum tercatat"
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan eksekusi atau metrik target..."
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kampanye'}
              </button>
            </div>
          </form>
        )}

        {metrics.campaigns.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-[#F4F6F9] border border-slate-200">
            <p className="text-sm font-semibold text-[#0A192F]">
              Belum Ada Kampanye Terdaftar
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
              Buat kampanye pemasaran dan hubungkan prospek CRM ke kampanye tersebut untuk
              melacak prospek, deal Berhasil, CPL, CAC, dan ROI secara faktual.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-3">Kampanye & Periode</th>
                  <th className="py-3 px-3">Kanal / Segmen</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Anggaran & Biaya Aktual</th>
                  <th className="py-3 px-3 text-center">Lead / Qual / Won</th>
                  <th className="py-3 px-3 text-right">Pendapatan Won</th>
                  <th className="py-3 px-3 text-right">CPL / CPQL / CAC</th>
                  <th className="py-3 px-3 text-right">ROI</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {metrics.campaigns.map((item) => {
                  const c = item.campaign;
                  const isEditingSpend = editingSpendId === c.id;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 px-3">
                        <p className="font-bold text-[#0A192F]">{c.name}</p>
                        <p className="text-[11px] text-slate-500">{c.product}</p>
                        <p className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                          {c.startDate || '-'} s/d {c.endDate || '-'}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1 italic">
                          {item.dataNote}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-medium text-[#0A192F]">{c.channel}</p>
                        <p className="text-[11px] text-slate-500">{c.segment}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Ubah status kampanye ${c.name}`}
                          value={c.status}
                          onChange={(e) =>
                            void onUpdateCampaign(c.id, {
                              status: e.target.value as CampaignStatus,
                            })
                          }
                          className="px-2 py-1 text-[11px] rounded border border-slate-300 bg-white font-semibold text-[#0A192F]"
                        >
                          <option value="Direncanakan">Direncanakan</option>
                          <option value="Aktif">Aktif</option>
                          <option value="Jeda">Jeda</option>
                          <option value="Selesai">Selesai</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="text-slate-500 text-[11px]">
                          Budget: {formatIDR(c.budget)}
                        </p>
                        {isEditingSpend ? (
                          <div className="flex items-center justify-end gap-1 mt-1">
                            <input
                              type="number"
                              min={0}
                              value={spendInput}
                              onChange={(e) => setSpendInput(e.target.value)}
                              className="w-28 px-2 py-1 text-xs rounded border border-[#0A192F]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                void onUpdateCampaign(c.id, {
                                  actualSpend:
                                    spendInput.trim() === ''
                                      ? null
                                      : Number(spendInput) || 0,
                                });
                                setEditingSpendId(null);
                              }}
                              className="px-2 py-1 rounded bg-[#0A192F] text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Simpan
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSpendId(c.id);
                              setSpendInput(
                                c.actualSpend !== null ? String(c.actualSpend) : ''
                              );
                            }}
                            className="text-xs font-bold text-[#0A192F] hover:underline cursor-pointer mt-0.5"
                          >
                            {c.actualSpend !== null
                              ? `Aktual: ${formatIDR(c.actualSpend)}`
                              : '+ Catat Biaya Aktual'}
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                        <span className="font-bold text-[#0A192F]">{item.leads}</span> /{' '}
                        <span>{item.qualifiedLeads}</span> /{' '}
                        <span className="font-bold text-[#16A34A]">{item.wonDeals}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-bold text-[#0A192F]">
                          {formatIDR(item.contractedRevenue)}
                        </p>
                        <p className="text-[10px] text-emerald-700">
                          Kas: {formatIDR(item.collectedRevenue)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[11px] whitespace-nowrap">
                        <p>CPL: {item.cpl !== null ? formatIDR(item.cpl) : '—'}</p>
                        <p>CPQL: {item.cpql !== null ? formatIDR(item.cpql) : '—'}</p>
                        <p>CAC: {item.cac !== null ? formatIDR(item.cac) : '—'}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                        {item.roiPercent !== null ? (
                          <span
                            className={
                              item.roiPercent >= 0
                                ? 'text-[#16A34A]'
                                : 'text-[#DC2626]'
                            }
                          >
                            {item.roiPercent}%
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">Belum memadai</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => void onDeleteCampaign(c.id)}
                          aria-label={`Hapus kampanye ${c.name}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: Partnerships Effectiveness & Revenue Share */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
            <Handshake className="w-4 h-4 text-[#0A192F]" />
            <span>Kinerja Kemitraan, Bagi Hasil & Kontribusi Bersih</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Mengukur prospek yang dibawa mitra, konversi hingga deal Berhasil, kewajiban
            bagi hasil tercatat, dan kontribusi pendapatan bersih bagi Cuanza.
          </p>
        </div>

        {metrics.partnerships.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-[#F4F6F9] border border-slate-200">
            <p className="text-sm font-semibold text-[#0A192F]">
              Belum Ada Data Kemitraan pada Periode Ini
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Tandai prospek CRM dengan kategori Kemitraan, kanal Kemitraan, atau isi kolom
              Nama Mitra untuk melihat efektivitas mitra di sini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F6F9] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Mitra</th>
                  <th className="py-3 px-4 text-center">Prospek</th>
                  <th className="py-3 px-4 text-center">Terkualifikasi</th>
                  <th className="py-3 px-4 text-center">Pertemuan</th>
                  <th className="py-3 px-4 text-center">Deal Won</th>
                  <th className="py-3 px-4 text-right">Pendapatan Terkontrak</th>
                  <th className="py-3 px-4 text-right">Kas Tertagih</th>
                  <th className="py-3 px-4 text-right">Bagi Hasil Mitra</th>
                  <th className="py-3 px-4 text-right">Kontribusi Bersih</th>
                  <th className="py-3 px-4 text-right">Efektivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {metrics.partnerships.map((p) => (
                  <tr key={p.partnerName} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-[#0A192F]">
                      {p.partnerName}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">
                      {p.leads}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">
                      {p.qualifiedLeads}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">
                      {p.meetings}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums font-bold text-[#16A34A]">
                      {p.wonDeals}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0A192F]">
                      {formatIDR(p.contractedRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatIDR(p.collectedRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#D97706]">
                      {formatIDR(p.revenueShareObligation)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0A192F]">
                      {formatIDR(p.netContribution)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {p.effectivenessPercent}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

interface AiBiAndReportsProps {
  mode: 'ai-bi' | 'reports';
  metrics: BiComputedMetrics;
  filters: BiFilterState;
  geminiConfigured: boolean;
  biInsights: BiInsightRecord[];
  managementReports: ManagementReportRecord[];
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

export const AiBiAndReportsPanel: React.FC<AiBiAndReportsProps> = ({
  mode,
  metrics,
  filters,
  geminiConfigured,
  biInsights,
  managementReports,
  onAskBi,
  onDeleteBiInsight,
  onGenerateManagementReport,
  onApproveManagementReport,
  onDeleteManagementReport,
}) => {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const [reportType, setReportType] = useState<'Bulanan' | 'Kuartalan'>('Bulanan');
  const [customTitle, setCustomTitle] = useState('');
  const [includeAiSummary, setIncludeAiSummary] = useState(geminiConfigured);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(
    managementReports[0]?.id ?? null
  );
  const [ceoNotes, setCeoNotes] = useState<Record<string, string>>({});

  const activeReport =
    managementReports.find((r) => r.id === selectedReportId) ??
    managementReports[0] ??
    null;

  const handleAsk = async (q: string) => {
    const clean = q.trim();
    if (clean.length < 6) {
      setAskError('Masukkan pertanyaan minimal 6 karakter.');
      return;
    }
    setAskError(null);
    setAsking(true);
    try {
      await onAskBi(clean, filters);
      setQuestion('');
    } catch (err) {
      setAskError(
        err instanceof Error ? err.message : 'Gagal menjalankan analisis BI Gemini.'
      );
    } finally {
      setAsking(false);
    }
  };

  const handleGenerateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    setGeneratingReport(true);
    try {
      const created = await onGenerateManagementReport({
        reportType,
        title: customTitle.trim() || undefined,
        filters,
        includeAiSummary: includeAiSummary && geminiConfigured,
      });
      setCustomTitle('');
      setSelectedReportId(created.id);
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Gagal menyusun laporan manajemen.'
      );
    } finally {
      setGeneratingReport(false);
    }
  };

  if (mode === 'ai-bi') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-[#0A192F]" />
                <span>Tanya Analis AI Business Intelligence (Gemini)</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Menjawab berdasarkan data aktual pada filter periode aktif ({metrics.periodLabel}) dan memisahkan fakta terverifikasi dari asumsi.
              </p>
            </div>
            {!geminiConfigured && (
              <span className="text-xs font-semibold text-[#D97706]">
                GEMINI_API_KEY belum terpasang di Settings
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {BI_QUESTION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={asking || !geminiConfigured}
                onClick={() => void handleAsk(preset)}
                className="text-left p-3 rounded-lg border border-slate-200 bg-[#F4F6F9]/70 hover:bg-[#FACC15]/15 hover:border-[#0A192F]/30 text-xs font-medium text-[#0A192F] cursor-pointer disabled:opacity-50 transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk(question);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ajukan pertanyaan BI spesifik untuk periode & filter terpilih..."
              className="flex-1 px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
            <button
              type="submit"
              disabled={asking || !geminiConfigured}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 shrink-0"
            >
              {asking ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FACC15]" />
                  <span>Menganalisis Data Aktual...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Tanyakan ke Gemini</span>
                </>
              )}
            </button>
          </form>

          {askError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {askError}
            </div>
          )}
        </div>

        {/* Saved Insights History */}
        <div className="space-y-4">
          {biInsights.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm font-semibold text-[#0A192F]">
                Belum Ada Riwayat Tanya-Jawab Business Intelligence
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Pilih salah satu pertanyaan strategis di atas atau tulis pertanyaan khusus
                untuk memperoleh interpretasi faktual dari data CRM & kampanye Cuanza.
              </p>
            </div>
          ) : (
            biInsights.map((ins) => (
              <article
                key={ins.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500">
                      Periode: {ins.periodLabel} · {formatDateTime(ins.answeredAt)}
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#0A192F] mt-1">
                      {ins.question}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteBiInsight(ins.id)}
                    aria-label="Hapus analisis BI"
                    className="p-1.5 rounded-md text-slate-400 hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200 text-xs text-[#0A192F]">
                  <p className="font-bold mb-1">Interpretasi Eksekutif</p>
                  <p className="leading-relaxed text-slate-700">{ins.interpretation}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/40 space-y-1.5">
                    <p className="font-bold text-emerald-900">Data Terverifikasi</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-700">
                      {ins.verifiedData.map((d, idx) => (
                        <li key={idx}>{d}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/40 space-y-1.5">
                    <p className="font-bold text-amber-900">Asumsi & Batasan Data</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-700">
                      {ins.assumptions.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-lg border border-[#0A192F]/20 bg-white space-y-1.5">
                    <p className="font-bold text-[#0A192F]">Rekomendasi Tindakan</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-700">
                      {ins.recommendations.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    );
  }

  // MODE === 'reports'
  return (
    <div className="space-y-6">
      <form
        onSubmit={handleGenerateReport}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0A192F]" />
              <span>Generator Laporan Manajemen (Bulanan & Kuartalan)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Menyimpan snapshot metrik aktual pada periode terpilih ({metrics.periodLabel}) siap ekspor PDF dan Excel (.csv).
            </p>
          </div>
        </div>

        {reportError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {reportError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Jenis Laporan
            </label>
            <select
              value={reportType}
              onChange={(e) =>
                setReportType(e.target.value as 'Bulanan' | 'Kuartalan')
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="Bulanan">Laporan Bulanan</option>
              <option value="Kuartalan">Laporan Kuartalan</option>
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Laporan (Opsional)
            </label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={`Laporan Manajemen ${reportType} — ${metrics.periodLabel}`}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </div>

          <div className="md:col-span-2 flex items-center gap-2 py-2">
            <input
              id="toggle-ai-narrative"
              type="checkbox"
              checked={includeAiSummary && geminiConfigured}
              disabled={!geminiConfigured}
              onChange={(e) => setIncludeAiSummary(e.target.checked)}
              className="rounded border-slate-300"
            />
            <label
              htmlFor="toggle-ai-narrative"
              className="text-xs font-medium text-slate-700 cursor-pointer"
            >
              Narasi AI Gemini
            </label>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={generatingReport}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {generatingReport ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FACC15]" />
                  <span>Menyusun...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Buat Laporan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {managementReports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm font-semibold text-[#0A192F]">
            Belum Ada Laporan Manajemen Tersimpan
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Buat Laporan Bulanan atau Kuartalan di atas untuk menyusun dokumen resmi lengkap
            dengan ringkasan eksekutif, metrik terverifikasi, tantangan, rekomendasi, serta
            ekspor PDF & Excel.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Report List */}
          <div className="lg:col-span-4 space-y-2.5">
            {managementReports.map((rep) => {
              const isSelected = activeReport?.id === rep.id;
              return (
                <div
                  key={rep.id}
                  onClick={() => setSelectedReportId(rep.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#0A192F] text-white border-[#0A192F]'
                      : 'bg-white text-[#0A192F] border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isSelected ? 'text-[#FACC15]' : 'text-slate-500'
                      }`}
                    >
                      {rep.reportType} · {rep.approvalStatus}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteManagementReport(rep.id);
                      }}
                      aria-label={`Hapus ${rep.title}`}
                      className={`p-1 rounded cursor-pointer ${
                        isSelected
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-400 hover:text-[#DC2626]'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs font-bold mt-1 leading-snug">{rep.title}</p>
                  <p
                    className={`text-[11px] font-mono tabular-nums mt-1 ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {formatDateTime(rep.generatedAt)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Right Report Detail */}
          {activeReport && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Laporan Manajemen {activeReport.reportType} ·{' '}
                    {activeReport.approvalStatus}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#0A192F] mt-0.5">
                    {activeReport.title}
                  </h3>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                    Periode: {activeReport.periodLabel} · Data Terakhir:{' '}
                    {formatDateTime(activeReport.lastDataUpdatedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => exportManagementReportToPdf(activeReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>Ekspor PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportManagementReportToExcelCsv(activeReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0A192F] text-xs font-semibold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Ekspor Excel (.csv)</span>
                  </button>
                </div>
              </div>

              {/* Snapshot Metric Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-[#F4F6F9] border border-slate-200">
                  <p className="text-[11px] text-slate-500">Total Prospek</p>
                  <p className="text-base font-bold font-mono tabular-nums text-[#0A192F] mt-0.5">
                    {activeReport.snapshot.executiveKpis.totalLeads}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-[#F4F6F9] border border-slate-200">
                  <p className="text-[11px] text-slate-500">Deal Berhasil</p>
                  <p className="text-base font-bold font-mono tabular-nums text-[#0A192F] mt-0.5">
                    {activeReport.snapshot.executiveKpis.wonDeals}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] text-emerald-800">Pendapatan Tertagih</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-emerald-900 mt-0.5">
                    {formatIDR(activeReport.snapshot.executiveKpis.collectedRevenue)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-[#F4F6F9] border border-slate-200">
                  <p className="text-[11px] text-slate-500">Terkontrak (Won)</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[#0A192F] mt-0.5">
                    {formatIDR(activeReport.snapshot.executiveKpis.contractedRevenue)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#0A192F] uppercase tracking-wider">
                  Ringkasan Eksekutif
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed bg-[#F4F6F9]/70 p-3.5 rounded-lg border border-slate-200">
                  {activeReport.executiveSummary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg border border-slate-200 space-y-2">
                  <h4 className="font-bold text-[#DC2626]">Tantangan Utama</h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {activeReport.challenges.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 space-y-2">
                  <h4 className="font-bold text-[#0A192F]">Rekomendasi Strategis</h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {activeReport.recommendations.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg border border-emerald-200 bg-emerald-50/30 space-y-2">
                  <h4 className="font-bold text-emerald-900">Fakta Terverifikasi</h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {activeReport.verifiedFacts.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 space-y-2">
                  <h4 className="font-bold text-[#0A192F]">
                    Rencana Aksi Periode Berikutnya
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {activeReport.nextPeriodActions.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* CEO Ade Approval Gate */}
              <div className="p-4 rounded-xl bg-[#F4F6F9] border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#0A192F]" />
                    <span>Persetujuan CEO Ade</span>
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      activeReport.approvalStatus === 'Disetujui CEO'
                        ? 'text-[#16A34A]'
                        : activeReport.approvalStatus === 'Perlu Revisi'
                          ? 'text-[#DC2626]'
                          : 'text-[#D97706]'
                    }`}
                  >
                    {activeReport.approvalStatus}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={ceoNotes[activeReport.id] ?? activeReport.ceoNote}
                    onChange={(e) =>
                      setCeoNotes((prev) => ({
                        ...prev,
                        [activeReport.id]: e.target.value,
                      }))
                    }
                    placeholder="Catatan review CEO Ade..."
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void onApproveManagementReport(
                        activeReport.id,
                        'Perlu Revisi',
                        ceoNotes[activeReport.id] ?? activeReport.ceoNote
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Perlu Revisi
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onApproveManagementReport(
                        activeReport.id,
                        'Disetujui CEO',
                        ceoNotes[activeReport.id] ?? activeReport.ceoNote
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Setujui CEO Ade</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
