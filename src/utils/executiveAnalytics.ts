import type {
  BusinessHealthIndicator,
  CeoPriorityResolution,
  DashboardSummary,
  ExecutiveReviewSnapshotSummary,
  LeadRecord,
  PeriodComparisonRow,
  PipelineStage,
  ProductLinePerformanceMetric,
} from '../types.ts';

const OPEN_STAGES = new Set<PipelineStage>([
  'Baru',
  'Riset',
  'Terkualifikasi',
  'Dihubungi',
  'Pertemuan Terjadwal',
  'Proposal Terkirim',
  'Negosiasi',
]);

const STAGE_ORDER: Record<PipelineStage, number> = {
  Baru: 0,
  Riset: 1,
  Terkualifikasi: 2,
  Dihubungi: 3,
  'Pertemuan Terjadwal': 4,
  'Proposal Terkirim': 5,
  Negosiasi: 6,
  Berhasil: 7,
  'Tidak Lanjut': -1,
};

export const CUANZA_PRODUCT_LINES = [
  'Pelatihan Keuangan & Analisis Kredit',
  'Konsultasi Perencanaan Keuangan Personal',
  'Corporate Financial Wellness',
  'Kemitraan Strategis',
  'Produk & Perangkat Cuanza Lainnya',
] as const;

export function classifyCuanzaProductLine(lead: LeadRecord): string {
  const text = `${lead.recommendedSolution} ${lead.potentialNeeds} ${lead.notes}`.toLowerCase();
  if (
    text.includes('corporate financial wellness') ||
    text.includes('financial wellness') ||
    text.includes('wellness korporasi') ||
    text.includes('kesehatan finansial karyawan')
  ) {
    return 'Corporate Financial Wellness';
  }
  if (lead.category === 'training') {
    return 'Pelatihan Keuangan & Analisis Kredit';
  }
  if (lead.category === 'consultation') {
    return 'Konsultasi Perencanaan Keuangan Personal';
  }
  if (lead.category === 'partnership') {
    return 'Kemitraan Strategis';
  }
  return 'Produk & Perangkat Cuanza Lainnya';
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

function leadContractedValue(l: LeadRecord): number {
  if (l.stage !== 'Berhasil') return 0;
  return l.actualRevenue > 0 ? l.actualRevenue : l.estimatedValue;
}

function leadCollectedValue(l: LeadRecord): number {
  if (l.stage !== 'Berhasil') return 0;
  return Math.max(0, l.collectedRevenue || 0);
}

function leadWeightedValue(l: LeadRecord): number {
  if (!OPEN_STAGES.has(l.stage)) return 0;
  return Math.round((l.estimatedValue * l.closingProbability) / 100);
}

function leadRefDate(l: LeadRecord): string {
  const raw =
    l.stage === 'Berhasil'
      ? l.expectedClosingDate || l.updatedAt || l.createdAt
      : l.createdAt;
  return (raw || '').slice(0, 10);
}

function inDateRange(dateStr: string, start?: string, end?: string): boolean {
  if (!dateStr) return !start && !end;
  if (start && dateStr < start) return false;
  if (end && dateStr > end) return false;
  return true;
}

function toQuarterKey(isoDate: string): string {
  if (!isoDate || isoDate.length < 7) return 'Lainnya';
  const y = isoDate.slice(0, 4);
  const m = Number(isoDate.slice(5, 7));
  if (!Number.isFinite(m) || m < 1 || m > 12) return 'Lainnya';
  return `${y}-Q${Math.ceil(m / 3)}`;
}

export function computeBusinessPerformance(
  leads: LeadRecord[],
  periodStart?: string,
  periodEnd?: string
): {
  productLines: ProductLinePerformanceMetric[];
  monthlyComparison: PeriodComparisonRow[];
  quarterlyComparison: PeriodComparisonRow[];
} {
  const scopedLeads = leads.filter((l) =>
    inDateRange(leadRefDate(l), periodStart, periodEnd)
  );

  const productLines: ProductLinePerformanceMetric[] = CUANZA_PRODUCT_LINES.map(
    (productLine) => {
      const matching = scopedLeads.filter(
        (l) => classifyCuanzaProductLine(l) === productLine
      );
      const qualified = matching.filter((l) => STAGE_ORDER[l.stage] >= 2).length;
      const won = matching.filter((l) => l.stage === 'Berhasil');
      return {
        productLine,
        totalLeads: matching.length,
        qualifiedLeads: qualified,
        wonDeals: won.length,
        contractedRevenue: won.reduce((s, l) => s + leadContractedValue(l), 0),
        collectedRevenue: won.reduce((s, l) => s + leadCollectedValue(l), 0),
        weightedPipeline: matching.reduce((s, l) => s + leadWeightedValue(l), 0),
        closingRatePercent: pct(won.length, matching.length),
      };
    }
  );

  // Monthly comparison (last 6 months + any period present in leads)
  const monthMap = new Map<string, LeadRecord[]>();
  const now = new Date();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthMap.set(key, []);
  }
  for (const l of leads) {
    const key = leadRefDate(l).slice(0, 7);
    if (!key) continue;
    const arr = monthMap.get(key) ?? [];
    arr.push(l);
    monthMap.set(key, arr);
  }

  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];

  const monthlyComparison: PeriodComparisonRow[] = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([key, bucket]) => {
      const [y, m] = key.split('-');
      const mIdx = Number(m) - 1;
      const label =
        mIdx >= 0 && mIdx < 12 ? `${monthNames[mIdx]} ${y}` : key;
      const won = bucket.filter((l) => l.stage === 'Berhasil');
      return {
        periodKey: key,
        periodLabel: label,
        totalLeads: bucket.length,
        qualifiedLeads: bucket.filter((l) => STAGE_ORDER[l.stage] >= 2).length,
        wonDeals: won.length,
        contractedRevenue: won.reduce((s, l) => s + leadContractedValue(l), 0),
        collectedRevenue: won.reduce((s, l) => s + leadCollectedValue(l), 0),
        weightedPipeline: bucket.reduce((s, l) => s + leadWeightedValue(l), 0),
      };
    });

  // Quarterly comparison (last 4 quarters)
  const quarterMap = new Map<string, LeadRecord[]>();
  const curY = now.getFullYear();
  const curQ = Math.ceil((now.getMonth() + 1) / 3);
  for (let i = 3; i >= 0; i -= 1) {
    let q = curQ - i;
    let y = curY;
    while (q <= 0) {
      q += 4;
      y -= 1;
    }
    quarterMap.set(`${y}-Q${q}`, []);
  }
  for (const l of leads) {
    const qKey = toQuarterKey(leadRefDate(l));
    if (qKey === 'Lainnya') continue;
    const arr = quarterMap.get(qKey) ?? [];
    arr.push(l);
    quarterMap.set(qKey, arr);
  }

  const quarterlyComparison: PeriodComparisonRow[] = Array.from(quarterMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-4)
    .map(([key, bucket]) => {
      const won = bucket.filter((l) => l.stage === 'Berhasil');
      return {
        periodKey: key,
        periodLabel: key.replace('-', ' '),
        totalLeads: bucket.length,
        qualifiedLeads: bucket.filter((l) => STAGE_ORDER[l.stage] >= 2).length,
        wonDeals: won.length,
        contractedRevenue: won.reduce((s, l) => s + leadContractedValue(l), 0),
        collectedRevenue: won.reduce((s, l) => s + leadCollectedValue(l), 0),
        weightedPipeline: bucket.reduce((s, l) => s + leadWeightedValue(l), 0),
      };
    });

  return { productLines, monthlyComparison, quarterlyComparison };
}

export function computeBusinessHealthIndicators(
  data: DashboardSummary
): BusinessHealthIndicator[] {
  const leads = data.leads;
  const totalLeads = leads.length;
  const qualifiedCount = leads.filter((l) => STAGE_ORDER[l.stage] >= 2).length;
  const wonLeads = leads.filter((l) => l.stage === 'Berhasil');
  const closedCount =
    wonLeads.length + leads.filter((l) => l.stage === 'Tidak Lanjut').length;
  const totalContracted = wonLeads.reduce((s, l) => s + leadContractedValue(l), 0);
  const totalCollected = wonLeads.reduce((s, l) => s + leadCollectedValue(l), 0);

  // 1. Lead Generation
  const qualRate = pct(qualifiedCount, totalLeads);
  const leadGen: BusinessHealthIndicator =
    totalLeads === 0
      ? {
          id: 'lead_generation',
          label: 'Akuisisi Prospek (Lead Generation)',
          status: 'Data Belum Memadai',
          metricValue: '0 prospek',
          thresholdRule:
            'Sehat: ≥10 prospek & kualifikasi ≥40% · Perlu Perhatian: 4–9 prospek atau kualifikasi 20–39% · Kritis: <4 prospek atau kualifikasi <20%.',
          evidence: 'Belum ada prospek tercatat di CRM.',
          sufficientData: false,
        }
      : {
          id: 'lead_generation',
          label: 'Akuisisi Prospek (Lead Generation)',
          status:
            totalLeads >= 10 && qualRate >= 40
              ? 'Sehat'
              : totalLeads >= 4 && qualRate >= 20
                ? 'Perlu Perhatian'
                : 'Kritis',
          metricValue: `${totalLeads} prospek (${qualRate}% terkualifikasi)`,
          thresholdRule:
            'Sehat: ≥10 prospek & kualifikasi ≥40% · Perlu Perhatian: 4–9 prospek atau kualifikasi 20–39% · Kritis: <4 prospek atau kualifikasi <20%.',
          evidence: `${qualifiedCount} dari ${totalLeads} prospek sudah mencapai tahap Terkualifikasi ke atas.`,
          sufficientData: true,
        };

  // 2. Sales Conversion
  const winRateClosed = pct(wonLeads.length, closedCount);
  const salesConv: BusinessHealthIndicator =
    closedCount < 2
      ? {
          id: 'sales_conversion',
          label: 'Konversi Penjualan (Sales Conversion)',
          status: 'Data Belum Memadai',
          metricValue: `${wonLeads.length} berhasil / ${closedCount} selesai`,
          thresholdRule:
            'Membutuhkan minimal 2 deal berstatus final (Berhasil/Tidak Lanjut). Sehat: win rate ≥25% · Perlu Perhatian: 12–24% · Kritis: <12%.',
          evidence: `Baru terdapat ${closedCount} deal berstatus final; sampel belum mencukupi untuk menyimpulkan tingkat konversi.`,
          sufficientData: false,
        }
      : {
          id: 'sales_conversion',
          label: 'Konversi Penjualan (Sales Conversion)',
          status:
            winRateClosed >= 25
              ? 'Sehat'
              : winRateClosed >= 12
                ? 'Perlu Perhatian'
                : 'Kritis',
          metricValue: `${winRateClosed}% (${wonLeads.length}/${closedCount} deal final)`,
          thresholdRule:
            'Sehat: win rate ≥25% · Perlu Perhatian: 12–24% · Kritis: <12%.',
          evidence: `${wonLeads.length} deal Berhasil dan ${closedCount - wonLeads.length} deal Tidak Lanjut.`,
          sufficientData: true,
        };

  // 3. Revenue Health
  const collectionRatio = pct(totalCollected, totalContracted);
  const revHealth: BusinessHealthIndicator =
    wonLeads.length === 0 && data.kpis.weightedPipelineValue === 0
      ? {
          id: 'revenue',
          label: 'Kesehatan Pendapatan (Revenue)',
          status: 'Data Belum Memadai',
          metricValue: 'Rp 0 aktual',
          thresholdRule:
            'Sehat: Pendapatan terkontrak > Rp 0 & rasio tertagih ≥70% · Perlu Perhatian: Terkontrak > Rp 0 namun tertagih <70% · Kritis: Rp 0 terkontrak saat pipeline aktif sudah ada.',
          evidence: 'Belum ada deal Berhasil maupun weighted pipeline aktif.',
          sufficientData: false,
        }
      : {
          id: 'revenue',
          label: 'Kesehatan Pendapatan (Revenue)',
          status:
            totalContracted > 0 && collectionRatio >= 70
              ? 'Sehat'
              : totalContracted > 0
                ? 'Perlu Perhatian'
                : 'Kritis',
          metricValue: `Rp ${totalContracted.toLocaleString('id-ID')} terkontrak (${collectionRatio}% tertagih)`,
          thresholdRule:
            'Sehat: Terkontrak > Rp 0 & tertagih ≥70% · Perlu Perhatian: Terkontrak > Rp 0 & tertagih <70% · Kritis: Rp 0 terkontrak meski ada pipeline aktif.',
          evidence: `Tertagih Rp ${totalCollected.toLocaleString('id-ID')} vs Terkontrak Rp ${totalContracted.toLocaleString('id-ID')} (di luar Weighted Pipeline Rp ${data.kpis.weightedPipelineValue.toLocaleString('id-ID')}).`,
          sufficientData: true,
        };

  // 4. Marketing Efficiency
  const campaignsWithSpend = data.campaigns.filter(
    (c) => typeof c.actualSpend === 'number' && c.actualSpend > 0
  );
  const totalSocialLeads = data.socialPerformance.reduce((s, p) => s + p.leads, 0);
  const totalSocialClicks = data.socialPerformance.reduce((s, p) => s + p.clicks, 0);
  let mktStatus: BusinessHealthIndicator['status'] = 'Data Belum Memadai';
  let mktMetric = 'Biaya aktual belum lengkap';
  let mktEvidence = 'Belum ada kampanye dengan biaya aktual maupun data performa sosial yang diimpor.';
  let mktSufficient = false;

  if (campaignsWithSpend.length > 0) {
    const totalSpend = campaignsWithSpend.reduce(
      (s, c) => s + (c.actualSpend ?? 0),
      0
    );
    const linkedLeads = leads.filter((l) =>
      campaignsWithSpend.some((c) => c.id === l.campaignId)
    ).length;
    const cpl = linkedLeads > 0 ? Math.round(totalSpend / linkedLeads) : null;
    mktSufficient = linkedLeads > 0;
    if (cpl !== null) {
      mktStatus =
        cpl <= 350000 ? 'Sehat' : cpl <= 900000 ? 'Perlu Perhatian' : 'Kritis';
      mktMetric = `CPL Rp ${cpl.toLocaleString('id-ID')}`;
      mktEvidence = `Total belanja aktual Rp ${totalSpend.toLocaleString('id-ID')} menghasilkan ${linkedLeads} prospek terhubung.`;
    } else {
      mktStatus = 'Data Belum Memadai';
      mktMetric = `Belanja Rp ${totalSpend.toLocaleString('id-ID')} · 0 prospek terhubung`;
      mktEvidence = 'Biaya aktual kampanye tercatat, namun belum ada prospek CRM yang ditautkan ke kampanye tersebut.';
    }
  } else if (data.socialPerformance.length > 0) {
    mktSufficient = totalSocialClicks > 0;
    const leadConvFromClick = pct(totalSocialLeads, totalSocialClicks);
    mktStatus = !mktSufficient
      ? 'Data Belum Memadai'
      : leadConvFromClick >= 5
        ? 'Sehat'
        : leadConvFromClick >= 1.5
          ? 'Perlu Perhatian'
          : 'Kritis';
    mktMetric = `${totalSocialLeads} prospek sosial (${leadConvFromClick}% dari klik)`;
    mktEvidence = `Diimpor dari ${data.socialPerformance.length} laporan sosial (${totalSocialClicks} klik). Biaya aktual kampanye belum diisi untuk menghitung CPL/ROI IDR.`;
  }

  const mktEff: BusinessHealthIndicator = {
    id: 'marketing_efficiency',
    label: 'Efisiensi Pemasaran (Marketing Efficiency)',
    status: mktStatus,
    metricValue: mktMetric,
    thresholdRule:
      'Jika biaya kampanye diisi: Sehat CPL ≤Rp 350rb, Perlu Perhatian ≤Rp 900rb, Kritis >Rp 900rb. Tanpa biaya aktual, diukur dari rasio klik->prospek sosial (Sehat ≥5%).',
    evidence: mktEvidence,
    sufficientData: mktSufficient,
  };

  // 5. Partnership Development
  const partnerLeads = leads.filter(
    (l) => l.category === 'partnership' || l.leadSource === 'Kemitraan'
  );
  const partnerSigned = partnerLeads.filter((l) => l.stage === 'Berhasil').length;
  const partnerActive = partnerLeads.filter((l) => OPEN_STAGES.has(l.stage)).length;
  const partnerHealth: BusinessHealthIndicator =
    partnerLeads.length === 0
      ? {
          id: 'partnership_development',
          label: 'Pengembangan Kemitraan (Partnership)',
          status: 'Data Belum Memadai',
          metricValue: '0 kandidat mitra',
          thresholdRule:
            'Sehat: ≥1 kemitraan ditandatangani atau ≥3 mitra aktif dalam negosiasi/proposal · Perlu Perhatian: 1–2 mitra aktif · Kritis: 0 mitra aktif & 0 ditandatangani.',
          evidence: 'Belum ada prospek kemitraan tercatat di CRM.',
          sufficientData: false,
        }
      : {
          id: 'partnership_development',
          label: 'Pengembangan Kemitraan (Partnership)',
          status:
            partnerSigned >= 1 ||
            partnerLeads.filter(
              (l) => l.stage === 'Negosiasi' || l.stage === 'Proposal Terkirim'
            ).length >= 2
              ? 'Sehat'
              : partnerActive >= 1
                ? 'Perlu Perhatian'
                : 'Kritis',
          metricValue: `${partnerSigned} ditandatangani · ${partnerActive} aktif`,
          thresholdRule:
            'Sehat: ≥1 ditandatangani atau ≥2 di tahap Proposal/Negosiasi · Perlu Perhatian: ≥1 mitra aktif · Kritis: 0 aktif & 0 ditandatangani.',
          evidence: `Total ${partnerLeads.length} entitas kemitraan tercatat (${partnerSigned} Berhasil, ${partnerActive} dalam pipeline aktif).`,
          sufficientData: true,
        };

  // 6. Follow-up Discipline
  const activeLeads = leads.filter((l) => OPEN_STAGES.has(l.stage));
  const withScheduledFollowUp = activeLeads.filter((l) => Boolean(l.followUpDate));
  const overdueCount = data.kpis.overdueFollowUpsCount;
  const overdueRate = pct(overdueCount, withScheduledFollowUp.length);

  const followUpHealth: BusinessHealthIndicator =
    activeLeads.length === 0
      ? {
          id: 'follow_up_discipline',
          label: 'Kedisiplinan Tindak Lanjut (Follow-Up)',
          status: 'Data Belum Memadai',
          metricValue: '0 prospek aktif',
          thresholdRule:
            'Sehat: ≥80% prospek aktif punya jadwal follow-up & terlambat ≤10% · Perlu Perhatian: terlambat 11–30% atau cakupan jadwal <80% · Kritis: terlambat >30%.',
          evidence: 'Belum ada prospek aktif untuk mengukur kepatuhan jadwal tindak lanjut.',
          sufficientData: false,
        }
      : {
          id: 'follow_up_discipline',
          label: 'Kedisiplinan Tindak Lanjut (Follow-Up)',
          status:
            overdueRate > 30
              ? 'Kritis'
              : overdueRate > 10 ||
                  pct(withScheduledFollowUp.length, activeLeads.length) < 80
                ? 'Perlu Perhatian'
                : 'Sehat',
          metricValue: `${overdueCount} terlambat · ${withScheduledFollowUp.length}/${activeLeads.length} terjadwal`,
          thresholdRule:
            'Sehat: ≥80% prospek aktif terjadwal & terlambat ≤10% · Perlu Perhatian: terlambat 11–30% atau terjadwal <80% · Kritis: terlambat >30%.',
          evidence: `${withScheduledFollowUp.length} dari ${activeLeads.length} prospek aktif memiliki tanggal follow-up; ${overdueCount} melewati tanggal hari ini.`,
          sufficientData: true,
        };

  return [leadGen, salesConv, revHealth, mktEff, partnerHealth, followUpHealth];
}

export function computeExecutiveSnapshotForPeriod(
  data: DashboardSummary,
  periodStart?: string,
  periodEnd?: string
): ExecutiveReviewSnapshotSummary {
  const scopedLeads = data.leads.filter((l) =>
    inDateRange(leadRefDate(l), periodStart, periodEnd)
  );
  const scopedLeadIds = new Set(scopedLeads.map((l) => l.id));
  const scopedProposals = data.proposals.filter((p) => {
    if (p.leadId && data.leads.some((l) => l.id === p.leadId)) {
      return scopedLeadIds.has(p.leadId);
    }
    return inDateRange((p.submissionDate || p.createdAt).slice(0, 10), periodStart, periodEnd);
  });

  const qualifiedLeads = scopedLeads.filter((l) => STAGE_ORDER[l.stage] >= 2).length;
  const activeOpportunities = scopedLeads.filter((l) => OPEN_STAGES.has(l.stage)).length;
  const meetingsCount = scopedLeads.filter((l) => STAGE_ORDER[l.stage] >= 4).length;
  const proposalsCount = Math.max(
    scopedLeads.filter((l) => STAGE_ORDER[l.stage] >= 5).length,
    scopedProposals.filter((p) => p.status !== 'Draf').length
  );
  const wonLeads = scopedLeads.filter((l) => l.stage === 'Berhasil');
  const lostLeads = scopedLeads.filter((l) => l.stage === 'Tidak Lanjut');

  const partnerRecords = scopedLeads.filter((l) => l.category === 'partnership');
  const partnerGeneratedLeads = scopedLeads.filter(
    (l) =>
      l.category !== 'partnership' &&
      (l.leadSource === 'Kemitraan' || Boolean(l.partnerName && l.partnerName.trim()))
  ).length;

  const scopedSocial = data.socialPerformance.filter((s) =>
    inDateRange((s.importedAt || '').slice(0, 10), periodStart, periodEnd)
  );

  return {
    totalLeads: scopedLeads.length,
    qualifiedLeads,
    activeOpportunities,
    meetingsCount,
    proposalsCount,
    wonDeals: wonLeads.length,
    lostDeals: lostLeads.length,
    overdueFollowUps: data.kpis.overdueFollowUpsCount,
    actualRevenue: wonLeads.reduce((s, l) => s + leadContractedValue(l), 0),
    collectedRevenue: wonLeads.reduce((s, l) => s + leadCollectedValue(l), 0),
    weightedPipeline: scopedLeads.reduce((s, l) => s + leadWeightedValue(l), 0),
    partnershipNew: partnerRecords.filter(
      (l) => l.stage === 'Baru' || l.stage === 'Riset' || l.stage === 'Terkualifikasi'
    ).length,
    partnershipNegotiation: partnerRecords.filter(
      (l) => l.stage === 'Proposal Terkirim' || l.stage === 'Negosiasi'
    ).length,
    partnershipSigned: partnerRecords.filter((l) => l.stage === 'Berhasil').length,
    partnerGeneratedLeads,
    activeCampaigns: data.campaigns.filter((c) => c.status === 'Aktif').length,
    socialReach: scopedSocial.reduce((s, r) => s + r.reach, 0),
    socialLeads: scopedSocial.reduce((s, r) => s + r.leads, 0),
  };
}

export interface CeoPriorityCenterItem {
  itemKey: string;
  group:
    | 'Tindak Lanjut Mendesak'
    | 'Prospek Bernilai Tinggi'
    | 'Pertemuan Mendatang'
    | 'Proposal Tertunda'
    | 'Persetujuan Kampanye & Konten'
    | 'Keputusan Kemitraan';
  title: string;
  subtitle: string;
  dueDate: string;
  urgency: 'Tinggi' | 'Sedang';
  targetModule?: string;
  completed: boolean;
  ceoNote: string;
  updatedAt?: string;
}

export function computeCeoPriorityCenterItems(
  data: DashboardSummary
): CeoPriorityCenterItem[] {
  const resolutionMap = new Map<string, CeoPriorityResolution>();
  for (const res of data.priorityResolutions ?? []) {
    resolutionMap.set(res.itemKey, res);
  }

  const merge = (
    base: Omit<CeoPriorityCenterItem, 'completed' | 'ceoNote' | 'updatedAt'>
  ): CeoPriorityCenterItem => {
    const saved = resolutionMap.get(base.itemKey);
    return {
      ...base,
      completed: saved?.completed ?? false,
      ceoNote: saved?.ceoNote ?? '',
      updatedAt: saved?.updatedAt,
    };
  };

  const items: CeoPriorityCenterItem[] = [];

  // 1. Urgent Follow-ups (overdue + dueToday)
  for (const l of data.followUpQueues.overdue) {
    items.push(
      merge({
        itemKey: `followup:${l.id}`,
        group: 'Tindak Lanjut Mendesak',
        title: `Terlambat: ${l.organization} (${l.stage})`,
        subtitle: `Kontak: ${l.contactName} · Jadwal: ${l.followUpDate}`,
        dueDate: l.followUpDate,
        urgency: 'Tinggi',
        targetModule: 'sales-pipeline-crm',
      })
    );
  }
  for (const l of data.followUpQueues.dueToday) {
    items.push(
      merge({
        itemKey: `followup:${l.id}`,
        group: 'Tindak Lanjut Mendesak',
        title: `Jatuh Tempo Hari Ini: ${l.organization}`,
        subtitle: `Tahap ${l.stage} · Nilai Rp ${l.estimatedValue.toLocaleString('id-ID')}`,
        dueDate: l.followUpDate,
        urgency: 'Tinggi',
        targetModule: 'sales-pipeline-crm',
      })
    );
  }

  // 2. High-Value Prospects
  const highValueLeads = data.leads
    .filter(
      (l) =>
        OPEN_STAGES.has(l.stage) &&
        (l.priority === 'Tinggi' || l.estimatedValue >= 20_000_000)
    )
    .sort((a, b) => b.estimatedValue - a.estimatedValue)
    .slice(0, 8);
  for (const l of highValueLeads) {
    items.push(
      merge({
        itemKey: `highvalue:${l.id}`,
        group: 'Prospek Bernilai Tinggi',
        title: `${l.organization} — Rp ${l.estimatedValue.toLocaleString('id-ID')}`,
        subtitle: `Tahap: ${l.stage} · Probabilitas ${l.closingProbability}%`,
        dueDate: l.expectedClosingDate || l.followUpDate || '-',
        urgency: l.priority === 'Tinggi' ? 'Tinggi' : 'Sedang',
        targetModule: 'sales-pipeline-crm',
      })
    );
  }

  // 3. Upcoming Meetings
  for (const l of data.followUpQueues.upcomingMeetings) {
    items.push(
      merge({
        itemKey: `meeting:${l.id}`,
        group: 'Pertemuan Mendatang',
        title: `Pertemuan: ${l.organization}`,
        subtitle: `Solusi: ${l.recommendedSolution || 'Presentasi Solusi Cuanza'}`,
        dueDate: l.followUpDate || 'Belum dijadwalkan',
        urgency: 'Sedang',
        targetModule: 'sales-pipeline-crm',
      })
    );
  }

  // 4. Pending Proposals
  const pendingProps = data.proposals.filter(
    (p) =>
      p.status === 'Menunggu Persetujuan CEO' ||
      p.status === 'Terkirim' ||
      p.status === 'Ditinjau Klien'
  );
  for (const p of pendingProps) {
    items.push(
      merge({
        itemKey: `proposal:${p.id}`,
        group: 'Proposal Tertunda',
        title: `${p.title} (${p.customerName})`,
        subtitle: `Status: ${p.status} · Nilai Rp ${p.value.toLocaleString('id-ID')}`,
        dueDate: p.validUntil || p.submissionDate,
        urgency: p.status === 'Menunggu Persetujuan CEO' ? 'Tinggi' : 'Sedang',
        targetModule: 'sales-pipeline-crm',
      })
    );
  }

  // 5. Campaign / Strategy / Social Content Approvals
  for (const b of data.strategyBriefs.filter(
    (x) => x.approvalStatus === 'Menunggu Persetujuan CEO'
  )) {
    items.push(
      merge({
        itemKey: `strategy:${b.id}`,
        group: 'Persetujuan Kampanye & Konten',
        title: `Brief Strategi: ${b.analysis.headline}`,
        subtitle: `Menunggu persetujuan CEO Ade · Segmen ${b.focusSegment}`,
        dueDate: b.createdAt.slice(0, 10),
        urgency: 'Tinggi',
        targetModule: 'marketing-strategy',
      })
    );
  }
  for (const d of data.socialDrafts.filter(
    (x) => x.status === 'Diajukan Persetujuan' || x.status === 'Draf'
  )) {
    items.push(
      merge({
        itemKey: `socialdraft:${d.id}`,
        group: 'Persetujuan Kampanye & Konten',
        title: `Konten ${d.platform}: ${d.title}`,
        subtitle: `${d.campaignId} · Status: ${d.status}`,
        dueDate: d.proposedPublishDate,
        urgency: d.status === 'Diajukan Persetujuan' ? 'Tinggi' : 'Sedang',
        targetModule: 'social-content-workflow',
      })
    );
  }

  // 6. Partnership Decisions
  const partnerDecisions = data.leads.filter(
    (l) =>
      l.category === 'partnership' &&
      (l.stage === 'Proposal Terkirim' ||
        l.stage === 'Negosiasi' ||
        l.aiRecommendation?.approvalStatus === 'Menunggu Persetujuan CEO')
  );
  for (const p of partnerDecisions) {
    items.push(
      merge({
        itemKey: `partner:${p.id}`,
        group: 'Keputusan Kemitraan',
        title: `Kemitraan: ${p.organization}`,
        subtitle: `Tahap ${p.stage} · ${
          p.aiRecommendation?.approvalStatus === 'Menunggu Persetujuan CEO'
            ? 'Draf penjangkauan menunggu persetujuan CEO'
            : 'Perlu keputusan syarat kolaborasi'
        }`,
        dueDate: p.followUpDate || p.expectedClosingDate || '-',
        urgency: 'Tinggi',
        targetModule: 'partnership-pipeline',
      })
    );
  }

  return items;
}
