import type {
  BiCampaignMetric,
  BiChannelMetric,
  BiComputedMetrics,
  BiFilterState,
  BiFunnelStep,
  BiPartnershipMetric,
  BiRevenueBreakdownItem,
  BiSegmentComparison,
  CampaignRecord,
  CustomerSegment,
  LeadCategory,
  LeadRecord,
  LeadSourceChannel,
  PipelineStage,
  ProposalRecord,
} from '../types.ts';

export const ALL_LEAD_SOURCES: LeadSourceChannel[] = [
  'Instagram',
  'TikTok',
  'Facebook',
  'LinkedIn',
  'Website',
  'WhatsApp',
  'Referral',
  'Kemitraan',
  'Acara / Event',
  'Direct Outreach',
  'Lainnya',
];

export const FUNNEL_STAGES: PipelineStage[] = [
  'Baru',
  'Riset',
  'Terkualifikasi',
  'Dihubungi',
  'Pertemuan Terjadwal',
  'Proposal Terkirim',
  'Negosiasi',
  'Berhasil',
];

const OPEN_STAGES: PipelineStage[] = [
  'Baru',
  'Riset',
  'Terkualifikasi',
  'Dihubungi',
  'Pertemuan Terjadwal',
  'Proposal Terkirim',
  'Negosiasi',
];

const ACTIVE_PROPOSAL_STATUSES = new Set([
  'Draf',
  'Menunggu Persetujuan CEO',
  'Disetujui CEO',
  'Terkirim',
  'Ditinjau Klien',
]);

export function defaultBiFilters(): BiFilterState {
  return {
    dateFrom: '',
    dateTo: '',
    month: 'all',
    quarter: 'all',
    year: 'all',
    product: 'all',
    segment: 'all',
    leadSource: 'all',
    campaignId: 'all',
  };
}

export function getCategoryProductLabel(lead: LeadRecord): string {
  if (lead.recommendedSolution && lead.recommendedSolution.trim()) {
    return lead.recommendedSolution.trim();
  }
  switch (lead.category) {
    case 'training':
      return 'Pelatihan Keuangan & Korporasi';
    case 'consultation':
      return 'Konsultasi Perencanaan Finansial';
    case 'partnership':
      return 'Kemitraan Strategis';
  }
}

export function getCategoryFallbackLabel(cat: LeadCategory): string {
  switch (cat) {
    case 'training':
      return 'Pelatihan';
    case 'consultation':
      return 'Konsultasi';
    case 'partnership':
      return 'Kemitraan';
  }
}

function toIsoDateOnly(isoOrDate: string): string {
  if (!isoOrDate) return '';
  return isoOrDate.slice(0, 10);
}

function getQuarterFromDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 7) return 'Tidak Tercatat';
  const year = dateStr.slice(0, 4);
  const month = Number(dateStr.slice(5, 7));
  if (!Number.isFinite(month) || month < 1 || month > 12) return 'Tidak Tercatat';
  const q = Math.ceil(month / 3);
  return `${year}-Q${q}`;
}

function matchesDateFilters(dateIso: string, filters: BiFilterState): boolean {
  const day = toIsoDateOnly(dateIso);
  if (!day) return true;
  if (filters.dateFrom && day < filters.dateFrom) return false;
  if (filters.dateTo && day > filters.dateTo) return false;
  if (filters.year !== 'all' && !day.startsWith(filters.year)) return false;
  if (filters.month !== 'all' && !day.startsWith(filters.month)) return false;
  if (filters.quarter !== 'all' && getQuarterFromDate(day) !== filters.quarter) {
    return false;
  }
  return true;
}

export function buildPeriodLabel(filters: BiFilterState): string {
  const parts: string[] = [];
  if (filters.dateFrom || filters.dateTo) {
    parts.push(`${filters.dateFrom || 'Awal'} s/d ${filters.dateTo || 'Sekarang'}`);
  } else if (filters.month !== 'all') {
    parts.push(`Bulan ${filters.month}`);
  } else if (filters.quarter !== 'all') {
    parts.push(`Kuartal ${filters.quarter}`);
  } else if (filters.year !== 'all') {
    parts.push(`Tahun ${filters.year}`);
  } else {
    parts.push('Seluruh Periode Tercatat');
  }

  if (filters.segment !== 'all') parts.push(`Segmen ${filters.segment}`);
  if (filters.product !== 'all') parts.push(`Layanan: ${filters.product}`);
  if (filters.leadSource !== 'all') parts.push(`Kanal: ${filters.leadSource}`);

  return parts.join(' · ');
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

function computeLeadContracted(lead: LeadRecord): number {
  if (lead.stage !== 'Berhasil') return 0;
  return lead.actualRevenue > 0 ? lead.actualRevenue : lead.estimatedValue;
}

function computeLeadCollected(lead: LeadRecord): number {
  if (lead.stage !== 'Berhasil') return 0;
  return Math.max(0, lead.collectedRevenue || 0);
}

function computeLeadWeighted(lead: LeadRecord): number {
  if (!OPEN_STAGES.includes(lead.stage)) return 0;
  return Math.round((lead.estimatedValue * lead.closingProbability) / 100);
}

function buildRevenueBreakdown(
  leads: LeadRecord[],
  keyExtractor: (l: LeadRecord) => string
): BiRevenueBreakdownItem[] {
  const map = new Map<string, BiRevenueBreakdownItem>();
  for (const lead of leads) {
    const label = keyExtractor(lead) || 'Tidak Tercatat';
    const current = map.get(label) ?? {
      label,
      dealCount: 0,
      collectedRevenue: 0,
      contractedRevenue: 0,
      weightedPipeline: 0,
    };
    if (lead.stage === 'Berhasil') {
      current.dealCount += 1;
      current.contractedRevenue += computeLeadContracted(lead);
      current.collectedRevenue += computeLeadCollected(lead);
    }
    current.weightedPipeline += computeLeadWeighted(lead);
    map.set(label, current);
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      b.contractedRevenue - a.contractedRevenue ||
      b.weightedPipeline - a.weightedPipeline ||
      a.label.localeCompare(b.label)
  );
}

export function computeBiMetrics(params: {
  leads: LeadRecord[];
  proposals: ProposalRecord[];
  campaigns: CampaignRecord[];
  filters: BiFilterState;
}): BiComputedMetrics {
  const { leads, proposals, campaigns, filters } = params;

  const filteredLeads = leads.filter((lead) => {
    const refDate =
      lead.stage === 'Berhasil'
        ? lead.expectedClosingDate || lead.updatedAt || lead.createdAt
        : lead.createdAt;
    if (!matchesDateFilters(refDate, filters)) return false;
    if (filters.segment !== 'all' && lead.segment !== filters.segment) return false;
    if (filters.leadSource !== 'all' && lead.leadSource !== filters.leadSource) {
      return false;
    }
    if (filters.product !== 'all' && getCategoryProductLabel(lead) !== filters.product) {
      return false;
    }
    if (filters.campaignId !== 'all' && lead.campaignId !== filters.campaignId) {
      return false;
    }
    return true;
  });

  const filteredLeadIds = new Set(filteredLeads.map((l) => l.id));

  const filteredProposals = proposals.filter((prop) => {
    if (prop.leadId && leads.some((l) => l.id === prop.leadId)) {
      if (!filteredLeadIds.has(prop.leadId)) return false;
    } else if (!matchesDateFilters(prop.submissionDate || prop.createdAt, filters)) {
      return false;
    }
    if (filters.product !== 'all' && prop.service !== filters.product) {
      return false;
    }
    return true;
  });

  const latestDates = [
    ...filteredLeads.map((l) => l.updatedAt),
    ...filteredProposals.map((p) => p.updatedAt),
    ...campaigns.map((c) => c.updatedAt),
  ].filter(Boolean);
  latestDates.sort((a, b) => b.localeCompare(a));
  const lastUpdatedAt = latestDates[0] || new Date().toISOString();

  // 1. Executive KPIs
  const stageIdxMap: Record<PipelineStage, number> = {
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

  const totalLeads = filteredLeads.length;
  const newLeads = filteredLeads.filter(
    (l) => l.stage === 'Baru' || l.stage === 'Riset'
  ).length;
  const qualifiedLeads = filteredLeads.filter(
    (l) => stageIdxMap[l.stage] >= 2
  ).length;
  const meetingsCount = filteredLeads.filter(
    (l) => stageIdxMap[l.stage] >= 4
  ).length;
  const proposalsLeadCount = filteredLeads.filter(
    (l) => stageIdxMap[l.stage] >= 5
  ).length;
  const wonLeads = filteredLeads.filter((l) => l.stage === 'Berhasil');
  const lostLeads = filteredLeads.filter((l) => l.stage === 'Tidak Lanjut');

  const collectedRevenue = wonLeads.reduce(
    (s, l) => s + computeLeadCollected(l),
    0
  );
  const contractedRevenue = wonLeads.reduce(
    (s, l) => s + computeLeadContracted(l),
    0
  );
  const weightedPipeline = filteredLeads.reduce(
    (s, l) => s + computeLeadWeighted(l),
    0
  );

  // Active proposal value: sum active proposals + unlinked Proposal/Negotiation leads
  const linkedLeadIdsWithProposal = new Set(
    filteredProposals
      .filter((p) => ACTIVE_PROPOSAL_STATUSES.has(p.status) && p.leadId)
      .map((p) => p.leadId as string)
  );
  const activeProposalRecordsValue = filteredProposals
    .filter((p) => ACTIVE_PROPOSAL_STATUSES.has(p.status))
    .reduce((s, p) => s + p.value, 0);
  const unlinkedProposalLeadsValue = filteredLeads
    .filter(
      (l) =>
        (l.stage === 'Proposal Terkirim' || l.stage === 'Negosiasi') &&
        !linkedLeadIdsWithProposal.has(l.id)
    )
    .reduce((s, l) => s + l.estimatedValue, 0);
  const proposalValue = activeProposalRecordsValue + unlinkedProposalLeadsValue;

  const forecastTotal = contractedRevenue + weightedPipeline;

  // 2. Lead Funnel (8 stages)
  const funnelHints: Record<PipelineStage, string> = {
    Baru: 'Pastikan riset kelayakan awal dilakukan dalam <48 jam agar prospek baru tidak dingin.',
    Riset: 'Lengkapi identifikasi masalah finansial spesifik dan kontak kanal resmi.',
    Terkualifikasi: 'Segera kirim pendekatan awal berbasis solusi hasil finansial.',
    Dihubungi: 'Tindak lanjuti respons awal dengan tawaran asesmen singkat menuju pertemuan.',
    'Pertemuan Terjadwal':
      'Siapkan ringkasan masalah & ROI program Cuanza sebelum pertemuan.',
    'Proposal Terkirim':
      'Lakukan follow-up terstruktur H+3 dan validasi pengambil keputusan anggaran.',
    Negosiasi:
      'Gunakan opsi paket bertahap (pilot) untuk mengatasi keberatan harga atau waktu.',
    Berhasil: 'Pastikan penagihan dan serah terima onboarding berjalan tepat waktu.',
    'Tidak Lanjut': '',
  };

  let biggestDropOffLabel = 'Belum ada titik drop-off (data kosong)';
  let biggestDropOffPercent = 0;

  const funnelSteps: BiFunnelStep[] = FUNNEL_STAGES.map((stage, idx) => {
    const currentCount = filteredLeads.filter((l) => l.stage === stage).length;
    // Cumulative reached includes leads currently at or past this stage (excluding Tidak Lanjut unless at stage 0)
    const cumulativeReached =
      idx === 0
        ? totalLeads
        : filteredLeads.filter((l) => stageIdxMap[l.stage] >= idx).length;
    const prevCount =
      idx === 0
        ? totalLeads
        : idx === 1
          ? totalLeads
          : filteredLeads.filter((l) => stageIdxMap[l.stage] >= idx - 1).length;

    const conversionFromPrevPercent =
      idx === 0 ? (totalLeads > 0 ? 100 : 0) : pct(cumulativeReached, prevCount);
    const dropOffCount = idx === 0 ? 0 : Math.max(0, prevCount - cumulativeReached);
    const dropOffPercent = idx === 0 || prevCount === 0 ? 0 : pct(dropOffCount, prevCount);

    if (idx > 0 && prevCount > 0 && dropOffPercent > biggestDropOffPercent) {
      biggestDropOffPercent = dropOffPercent;
      biggestDropOffLabel = `${FUNNEL_STAGES[idx - 1]} → ${stage}`;
    }

    return {
      stage,
      currentCount,
      cumulativeReached,
      conversionFromPrevPercent,
      dropOffCount,
      dropOffPercent,
      improvementHint: funnelHints[stage],
    };
  });

  const funnelRecommendations: string[] = [];
  if (totalLeads === 0) {
    funnelRecommendations.push(
      'Belum ada data prospek pada periode/filter terpilih untuk mengevaluasi drop-off funnel.'
    );
  } else {
    if (biggestDropOffPercent > 0) {
      funnelRecommendations.push(
        `Titik drop-off terbesar berada pada transisi ${biggestDropOffLabel} (${biggestDropOffPercent}%). Fokuskan evaluasi naskah pendekatan dan ketepatan jadwal tindak lanjut pada tahap ini.`
      );
    }
    if (lostLeads.length > 0) {
      const reasonFreq = new Map<string, number>();
      for (const l of lostLeads) {
        const r = l.lostReason || 'Lainnya';
        reasonFreq.set(r, (reasonFreq.get(r) ?? 0) + 1);
      }
      const topReason = Array.from(reasonFreq.entries()).sort(
        (a, b) => b[1] - a[1]
      )[0];
      if (topReason) {
        funnelRecommendations.push(
          `Alasan Tidak Lanjut terbanyak adalah "${topReason[0]}" (${topReason[1]} kasus). Gunakan temuan ini untuk menyaring kualifikasi awal lebih ketat.`
        );
      }
    }
    if (meetingsCount > 0 && wonLeads.length === 0) {
      funnelRecommendations.push(
        'Sudah terdapat pertemuan terjadwal/proposal namun belum ada konversi Berhasil; tinjau kesiapan struktur proposal dan tindak lanjut pascapertemuan.'
      );
    }
  }

  // 3. Revenue Breakdowns
  const byProduct = buildRevenueBreakdown(filteredLeads, getCategoryProductLabel);
  const bySegment = buildRevenueBreakdown(filteredLeads, (l) => l.segment);
  const byCustomer = buildRevenueBreakdown(
    filteredLeads.filter((l) => l.stage === 'Berhasil' || l.estimatedValue > 0),
    (l) => l.organization
  );
  const bySource = buildRevenueBreakdown(filteredLeads, (l) => l.leadSource);
  const byMonth = buildRevenueBreakdown(filteredLeads, (l) => {
    const ref =
      l.stage === 'Berhasil'
        ? l.expectedClosingDate || l.updatedAt || l.createdAt
        : l.expectedClosingDate || l.createdAt;
    return ref ? ref.slice(0, 7) : 'Belum Terjadwal';
  });
  const byQuarter = buildRevenueBreakdown(filteredLeads, (l) => {
    const ref =
      l.stage === 'Berhasil'
        ? l.expectedClosingDate || l.updatedAt || l.createdAt
        : l.expectedClosingDate || l.createdAt;
    return getQuarterFromDate(toIsoDateOnly(ref));
  });
  const partnerRelevantLeads = filteredLeads.filter(
    (l) =>
      l.category === 'partnership' ||
      l.leadSource === 'Kemitraan' ||
      Boolean(l.partnerName && l.partnerName.trim())
  );
  const byPartner = buildRevenueBreakdown(
    partnerRelevantLeads,
    (l) => (l.partnerName && l.partnerName.trim()) || l.organization
  );

  // 4. Channel Analysis (all 11 channels)
  const channels: BiChannelMetric[] = ALL_LEAD_SOURCES.map((channel) => {
    const chLeads = filteredLeads.filter((l) => l.leadSource === channel);
    const chQual = chLeads.filter((l) => stageIdxMap[l.stage] >= 2).length;
    const chMeetings = chLeads.filter((l) => stageIdxMap[l.stage] >= 4).length;
    const chWon = chLeads.filter((l) => l.stage === 'Berhasil');
    const chContracted = chWon.reduce((s, l) => s + computeLeadContracted(l), 0);
    const chCollected = chWon.reduce((s, l) => s + computeLeadCollected(l), 0);

    return {
      channel,
      leads: chLeads.length,
      qualifiedLeads: chQual,
      meetings: chMeetings,
      wonDeals: chWon.length,
      contractedRevenue: chContracted,
      collectedRevenue: chCollected,
      qualificationRatePercent: pct(chQual, chLeads.length),
      closingRatePercent: pct(chWon.length, chLeads.length),
    };
  });

  // 5. Campaign Metrics (ONLY compute CPL/CPQL/CAC/ROI with sufficient actual cost & outcome data)
  const filteredCampaigns = campaigns.filter((c) => {
    if (filters.campaignId !== 'all' && c.id !== filters.campaignId) return false;
    if (filters.leadSource !== 'all' && c.channel !== filters.leadSource) return false;
    if (filters.segment !== 'all' && c.segment !== 'Keduanya' && c.segment !== filters.segment) {
      return false;
    }
    if (filters.product !== 'all' && c.product !== filters.product) return false;
    return true;
  });

  const campaignMetrics: BiCampaignMetric[] = filteredCampaigns.map((campaign) => {
    const cLeads = filteredLeads.filter((l) => l.campaignId === campaign.id);
    const cQual = cLeads.filter((l) => stageIdxMap[l.stage] >= 2).length;
    const cWon = cLeads.filter((l) => l.stage === 'Berhasil');
    const cContracted = cWon.reduce((s, l) => s + computeLeadContracted(l), 0);
    const cCollected = cWon.reduce((s, l) => s + computeLeadCollected(l), 0);

    const spend =
      typeof campaign.actualSpend === 'number' &&
      Number.isFinite(campaign.actualSpend) &&
      campaign.actualSpend > 0
        ? campaign.actualSpend
        : null;

    const hasSufficientCostData = spend !== null;
    const cpl = spend !== null && cLeads.length > 0 ? Math.round(spend / cLeads.length) : null;
    const cpql = spend !== null && cQual > 0 ? Math.round(spend / cQual) : null;
    const cac = spend !== null && cWon.length > 0 ? Math.round(spend / cWon.length) : null;
    const roiPercent =
      spend !== null && cContracted > 0
        ? Math.round(((cContracted - spend) / spend) * 1000) / 10
        : null;

    const missingParts: string[] = [];
    if (spend === null) missingParts.push('biaya aktual belum diisi');
    if (cLeads.length === 0) missingParts.push('belum ada prospek terhubung');
    else if (cWon.length === 0) missingParts.push('belum ada deal Berhasil');

    const dataNote =
      missingParts.length === 0
        ? 'Data biaya aktual dan pendapatan memadai untuk kalkulasi ROI.'
        : `Kalkulasi sebagian/tertunda: ${missingParts.join(', ')}.`;

    return {
      campaign,
      leads: cLeads.length,
      qualifiedLeads: cQual,
      wonDeals: cWon.length,
      contractedRevenue: cContracted,
      collectedRevenue: cCollected,
      hasSufficientCostData,
      cpl,
      cpql,
      cac,
      roiPercent,
      dataNote,
    };
  });

  // 6. B2B vs B2C Comparison
  const buildSegmentMetrics = (seg: CustomerSegment): BiSegmentComparison => {
    const segLeads = filteredLeads.filter((l) => l.segment === seg);
    const segQual = segLeads.filter((l) => stageIdxMap[l.stage] >= 2).length;
    const segMeet = segLeads.filter((l) => stageIdxMap[l.stage] >= 4).length;
    const segProp = segLeads.filter((l) => stageIdxMap[l.stage] >= 5).length;
    const segWon = segLeads.filter((l) => l.stage === 'Berhasil');
    const segContracted = segWon.reduce((s, l) => s + computeLeadContracted(l), 0);
    const segCollected = segWon.reduce((s, l) => s + computeLeadCollected(l), 0);
    const segWeighted = segLeads.reduce((s, l) => s + computeLeadWeighted(l), 0);

    const avgDeal = segWon.length > 0 ? Math.round(segContracted / segWon.length) : 0;

    let avgCycleDays: number | null = null;
    if (segWon.length > 0) {
      const totalDays = segWon.reduce((sum, l) => {
        const startMs = new Date(l.createdAt).getTime();
        const endMs = new Date(l.updatedAt).getTime();
        if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return sum;
        return sum + Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
      }, 0);
      avgCycleDays = Math.round((totalDays / segWon.length) * 10) / 10;
    }

    return {
      segment: seg,
      leads: segLeads.length,
      qualifiedLeads: segQual,
      meetings: segMeet,
      proposals: segProp,
      wonDeals: segWon.length,
      closingRatePercent: pct(segWon.length, segLeads.length),
      averageDealValue: avgDeal,
      averageSalesCycleDays: avgCycleDays,
      contractedRevenue: segContracted,
      collectedRevenue: segCollected,
      weightedPipeline: segWeighted,
    };
  };

  const b2b = buildSegmentMetrics('B2B');
  const b2c = buildSegmentMetrics('B2C');

  let allocationRecommendation =
    'Data konversi B2B dan B2C belum memadai untuk menentukan alokasi anggaran berbasis bukti. Lanjutkan pencatatan prospek dan hasil closing aktual terlebih dahulu.';
  if (b2b.wonDeals + b2c.wonDeals >= 2) {
    if (b2b.contractedRevenue > b2c.contractedRevenue && b2b.closingRatePercent >= b2c.closingRatePercent) {
      allocationRecommendation = `Berdasarkan bukti aktual, segmen B2B menghasilkan pendapatan terkontrak lebih tinggi (${b2b.wonDeals} deal) dengan tingkat closing ${b2b.closingRatePercent}%. Prioritaskan porsi lebih besar untuk akuisisi B2B korporasi/institusi sambil menjaga kanal komunitas B2C berbiaya rendah.`;
    } else if (b2c.contractedRevenue > b2b.contractedRevenue && b2c.closingRatePercent >= b2b.closingRatePercent) {
      allocationRecommendation = `Berdasarkan bukti aktual, segmen B2C mencatat kontribusi lebih kuat (${b2c.wonDeals} deal, closing ${b2c.closingRatePercent}%). Pertahankan alokasi utama pada akuisisi komunitas/kanal B2C sementara siklus B2B dimatangkan.`;
    } else {
      allocationRecommendation = `B2B (rata-rata deal Rp ${b2b.averageDealValue.toLocaleString('id-ID')}) dan B2C (closing ${b2c.closingRatePercent}%) memiliki profil berbeda. Alokasikan pendekatan langsung berintensitas tinggi untuk B2B dan kemitraan/komunitas terukur untuk B2C.`;
    }
  } else if (b2b.leads + b2c.leads > 0) {
    allocationRecommendation = `Saat ini tercatat ${b2b.leads} prospek B2B dan ${b2c.leads} prospek B2C, namun jumlah deal Berhasil (${b2b.wonDeals + b2c.wonDeals}) belum cukup untuk menyimpulkan pemenang mutlak. Fokuskan sumber daya pada tahap kualifikasi dan penjadwalan pertemuan.`;
  }

  // 7. Partnership Effectiveness
  const partnerMap = new Map<string, LeadRecord[]>();
  for (const l of partnerRelevantLeads) {
    const pName = (l.partnerName && l.partnerName.trim()) || l.organization;
    const list = partnerMap.get(pName) ?? [];
    list.push(l);
    partnerMap.set(pName, list);
  }

  const partnerships: BiPartnershipMetric[] = Array.from(partnerMap.entries())
    .map(([partnerName, pLeads]) => {
      const pQual = pLeads.filter((l) => stageIdxMap[l.stage] >= 2).length;
      const pMeet = pLeads.filter((l) => stageIdxMap[l.stage] >= 4).length;
      const pWon = pLeads.filter((l) => l.stage === 'Berhasil');
      const pContracted = pWon.reduce((s, l) => s + computeLeadContracted(l), 0);
      const pCollected = pWon.reduce((s, l) => s + computeLeadCollected(l), 0);
      const pShare = pLeads.reduce((s, l) => s + Math.max(0, l.partnerRevenueShare || 0), 0);

      return {
        partnerName,
        leads: pLeads.length,
        qualifiedLeads: pQual,
        meetings: pMeet,
        wonDeals: pWon.length,
        contractedRevenue: pContracted,
        collectedRevenue: pCollected,
        revenueShareObligation: pShare,
        netContribution: Math.max(0, pContracted - pShare),
        effectivenessPercent: pct(pWon.length, pLeads.length),
      };
    })
    .sort((a, b) => b.contractedRevenue - a.contractedRevenue || b.leads - a.leads);

  // 10. Data Sufficiency Warnings
  const dataSufficiencyWarnings: string[] = [];
  if (totalLeads === 0) {
    dataSufficiencyWarnings.push(
      'Tidak ada catatan prospek pada periode dan filter yang dipilih.'
    );
  } else {
    if (wonLeads.length === 0) {
      dataSufficiencyWarnings.push(
        'Belum ada kesepakatan berstatus Berhasil pada filter ini; metrik pendapatan terkontrak, pendapatan tertagih, siklus penjualan, dan CAC belum dapat disimpulkan.'
      );
    }
    if (wonLeads.length > 0 && collectedRevenue === 0) {
      dataSufficiencyWarnings.push(
        'Terdapat deal Berhasil yang terkontrak, namun pendapatan tertagih (kas masuk) masih Rp 0. Perbarui kolom Pendapatan Tertagih pada detail prospek bila pembayaran sudah diterima.'
      );
    }
    if (
      filteredCampaigns.length > 0 &&
      campaignMetrics.every((c) => !c.hasSufficientCostData)
    ) {
      dataSufficiencyWarnings.push(
        'Belum ada kampanye dengan biaya aktual terisi; CPL, CPQL, CAC, dan ROI tidak dihitung hingga biaya aktual dicatat.'
      );
    }
    if (totalLeads > 0 && totalLeads < 5) {
      dataSufficiencyWarnings.push(
        `Ukuran sampel masih kecil (${totalLeads} prospek); interpretasikan rasio konversi secara hati-hati.`
      );
    }
  }

  return {
    periodLabel: buildPeriodLabel(filters),
    lastUpdatedAt,
    dataSufficiencyWarnings,
    executiveKpis: {
      totalLeads,
      newLeads,
      qualifiedLeads,
      meetingsCount,
      proposalsCount: Math.max(
        proposalsLeadCount,
        filteredProposals.filter((p) => p.status !== 'Draf').length
      ),
      wonDeals: wonLeads.length,
      lostDeals: lostLeads.length,
      collectedRevenue,
      contractedRevenue,
      proposalValue,
      weightedPipeline,
      forecastTotal,
      qualificationRatePercent: pct(qualifiedLeads, totalLeads),
      overallClosingRatePercent: pct(wonLeads.length, totalLeads),
    },
    funnel: {
      steps: funnelSteps,
      biggestDropOffLabel,
      biggestDropOffPercent,
      recommendations: funnelRecommendations,
    },
    revenue: {
      collectedRevenue,
      contractedRevenue,
      proposalValue,
      weightedPipeline,
      forecastTotal,
      byProduct,
      bySegment,
      byCustomer,
      bySource,
      byMonth,
      byQuarter,
      byPartner,
    },
    channels,
    campaigns: campaignMetrics,
    b2bVsB2c: {
      b2b,
      b2c,
      allocationRecommendation,
    },
    partnerships,
  };
}
