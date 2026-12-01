import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  ActivityRecord,
  BiInsightRecord,
  CampaignRecord,
  CeoAssistantRecord,
  CeoPriorityResolution,
  CmoReportRecord,
  CustomerSegment,
  DashboardSummary,
  ExecutiveReviewRecord,
  GeminiSocialFeedbackRecord,
  LeadCategory,
  LeadRecord,
  LeadSearchRecord,
  LeadSourceChannel,
  LostDealAnalysisRecord,
  ManagementReportRecord,
  MarketingBriefRecord,
  PipelineStage,
  PriorityTask,
  ProposalRecord,
  SocialContentDraftRecord,
  SocialPerformanceRecord,
  StageConversionMetric,
  StrategyBriefRecord,
  WeeklyAutomationConfig,
} from '../src/types.ts';

export interface OwnerCredentialRecord {
  email: string;
  name: string;
  passwordSalt: string;
  passwordHash: string;
  claimedAt: string;
}

export interface CuanzaStoreData {
  ownerCredential: OwnerCredentialRecord | null;
  leads: LeadRecord[];
  leadSearches: LeadSearchRecord[];
  proposals: ProposalRecord[];
  lostDealAnalyses: LostDealAnalysisRecord[];
  campaigns: CampaignRecord[];
  biInsights: BiInsightRecord[];
  managementReports: ManagementReportRecord[];
  marketingBriefs: MarketingBriefRecord[];
  socialDrafts: SocialContentDraftRecord[];
  socialPerformance: SocialPerformanceRecord[];
  geminiSocialFeedback: GeminiSocialFeedbackRecord[];
  executiveReviews: ExecutiveReviewRecord[];
  ceoAssistantHistory: CeoAssistantRecord[];
  priorityResolutions: CeoPriorityResolution[];
  weeklyAutomation: WeeklyAutomationConfig;
  activities: ActivityRecord[];
  tasks: PriorityTask[];
  strategyBriefs: StrategyBriefRecord[];
  cmoReports: CmoReportRecord[];
}

function resolveDataDir(): string {
  const customDir = process.env.CUANZA_DATA_DIR?.trim();
  if (customDir) {
    return path.resolve(customDir);
  }
  if (process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV)) {
    return path.join(os.tmpdir(), 'cuanza-data');
  }
  return path.resolve(process.cwd(), 'data');
}

const DATA_DIR = resolveDataDir();
const STORE_PATH = path.join(DATA_DIR, 'cuanza-store.json');
const CLOUD_STORE_KEY = 'cuanza:cmo:store:v1';

let storeDirtyForCloud = false;
let cloudSyncedAtMs = 0;

export function getDataDir(): string {
  return DATA_DIR;
}

function getCloudKvConfig(): { url: string; token: string } | null {
  const rawUrl =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    '';
  const token =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    '';
  if (!rawUrl || !token) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return { url: parsed.toString().replace(/\/$/, ''), token };
  } catch {
    return null;
  }
}

export function isCloudStoreConfigured(): boolean {
  return getCloudKvConfig() !== null;
}

export async function syncStoreFromCloud(): Promise<void> {
  const kv = getCloudKvConfig();
  if (!kv) return;

  // Avoid excessive round-trips if another call on this warm instance just synced (< 1s)
  if (fs.existsSync(STORE_PATH) && Date.now() - cloudSyncedAtMs < 1000) {
    return;
  }

  try {
    const res = await fetch(`${kv.url}/get/${encodeURIComponent(CLOUD_STORE_KEY)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${kv.token}`,
      },
    });
    if (!res.ok) return;
    const payload = (await res.json()) as { result?: unknown };
    if (typeof payload.result === 'string' && payload.result.trim().startsWith('{')) {
      ensureStoreFile();
      const parsedCheck = JSON.parse(payload.result) as Partial<CuanzaStoreData>;
      if (parsedCheck && typeof parsedCheck === 'object') {
        const tempPath = `${STORE_PATH}.cloud.tmp`;
        fs.writeFileSync(tempPath, payload.result, 'utf8');
        fs.renameSync(tempPath, STORE_PATH);
        storeDirtyForCloud = false;
      }
    }
    cloudSyncedAtMs = Date.now();
  } catch (err) {
    console.error('[Cuanza Store] Gagal menyinkronkan data dari cloud KV:', err);
  }
}

export async function flushStoreToCloudIfDirty(): Promise<void> {
  if (!storeDirtyForCloud) return;
  const kv = getCloudKvConfig();
  if (!kv) {
    storeDirtyForCloud = false;
    return;
  }

  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const serialized = fs.readFileSync(STORE_PATH, 'utf8');
    const res = await fetch(`${kv.url}/set/${encodeURIComponent(CLOUD_STORE_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: serialized,
    });
    if (res.ok) {
      storeDirtyForCloud = false;
      cloudSyncedAtMs = Date.now();
    } else {
      console.error(
        `[Cuanza Store] Gagal menyimpan data ke cloud KV (HTTP ${res.status}).`
      );
    }
  } catch (err) {
    console.error('[Cuanza Store] Gagal menulis data ke cloud KV:', err);
  }
}

export const DEFAULT_WEEKLY_AUTOMATION: WeeklyAutomationConfig = {
  enabled: true,
  dayOfWeek: 1,
  hourLocal: 7,
  timezone: 'Asia/Jakarta',
  lastStatus: 'idle',
  lastStatusMessage:
    'Jadwal otomatis Senin pukul 07:00 WIB aktif (berjalan saat server aktif).',
};

const DEFAULT_STORE: CuanzaStoreData = {
  ownerCredential: null,
  leads: [],
  leadSearches: [],
  proposals: [],
  lostDealAnalyses: [],
  campaigns: [],
  biInsights: [],
  managementReports: [],
  marketingBriefs: [],
  socialDrafts: [],
  socialPerformance: [],
  geminiSocialFeedback: [],
  executiveReviews: [],
  ceoAssistantHistory: [],
  priorityResolutions: [],
  weeklyAutomation: { ...DEFAULT_WEEKLY_AUTOMATION },
  activities: [],
  tasks: [],
  strategyBriefs: [],
  cmoReports: [],
};

export function defaultProbabilityForStage(stage: PipelineStage): number {
  switch (stage) {
    case 'Baru':
      return 10;
    case 'Riset':
      return 15;
    case 'Terkualifikasi':
      return 30;
    case 'Dihubungi':
      return 40;
    case 'Pertemuan Terjadwal':
      return 55;
    case 'Proposal Terkirim':
      return 70;
    case 'Negosiasi':
      return 85;
    case 'Berhasil':
      return 100;
    case 'Tidak Lanjut':
      return 0;
  }
}

function ensureStoreFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
  }
}

export function normalizeOrgKey(name: string, website?: string): string {
  const cleanName = name
    .toLowerCase()
    .replace(/\b(pt|cv|tbk|persero|yayasan|koperasi|indonesia)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
  let domain = '';
  if (website) {
    try {
      domain = new URL(website).hostname.replace(/^www\./, '').toLowerCase();
    } catch {
      domain = '';
    }
  }
  return domain ? `${cleanName}|${domain}` : cleanName;
}

function normalizeLeadRecord(raw: Partial<LeadRecord>): LeadRecord {
  const now = new Date().toISOString();
  const stage: PipelineStage = raw.stage || 'Baru';
  const category: LeadCategory = raw.category || 'training';
  const segment: CustomerSegment =
    raw.segment === 'B2B' || raw.segment === 'B2C'
      ? raw.segment
      : category === 'consultation'
        ? 'B2C'
        : 'B2B';
  const leadSource: LeadSourceChannel =
    raw.leadSource ||
    (category === 'partnership' ? 'Kemitraan' : 'Direct Outreach');

  const estimatedValue = Number.isFinite(raw.estimatedValue)
    ? Math.max(0, Number(raw.estimatedValue))
    : 0;
  const closingProbability = Number.isFinite(raw.closingProbability)
    ? Math.max(0, Math.min(100, Number(raw.closingProbability)))
    : defaultProbabilityForStage(stage);
  const actualRevenue = Number.isFinite(raw.actualRevenue)
    ? Math.max(0, Number(raw.actualRevenue))
    : stage === 'Berhasil'
      ? estimatedValue
      : 0;
  const collectedRevenue = Number.isFinite(raw.collectedRevenue)
    ? Math.max(0, Number(raw.collectedRevenue))
    : 0;
  const partnerRevenueShare = Number.isFinite(raw.partnerRevenueShare)
    ? Math.max(0, Number(raw.partnerRevenueShare))
    : 0;

  return {
    id: raw.id || '',
    organization: raw.organization || '',
    contactName: raw.contactName || 'Belum diverifikasi',
    contactVerificationSource:
      raw.contactVerificationSource || 'Belum Terverifikasi',
    verifiedEmail: raw.verifiedEmail || '',
    verifiedPhone: raw.verifiedPhone || '',
    category,
    segment,
    leadSource,
    campaignId: raw.campaignId,
    partnerName: raw.partnerName,
    stage,
    priority: raw.priority || 'Sedang',
    estimatedValue,
    closingProbability,
    expectedClosingDate: raw.expectedClosingDate || '',
    actualRevenue,
    collectedRevenue,
    partnerRevenueShare,
    salesOwner: raw.salesOwner || 'CEO Ade',
    notes: raw.notes || '',
    website: raw.website || '',
    publicContact: raw.publicContact || '',
    industry: raw.industry || '',
    organizationType: raw.organizationType || '',
    location: raw.location || '',
    organizationSize: raw.organizationSize || '',
    potentialNeeds: raw.potentialNeeds || '',
    recommendedSolution: raw.recommendedSolution || '',
    sourceLabel: raw.sourceLabel || 'CRM Internal',
    sourceUrl: raw.sourceUrl || '',
    researchDate: raw.researchDate || raw.createdAt || now,
    verificationStatus: raw.verificationStatus || 'Perlu Verifikasi Manual',
    followUpDate: raw.followUpDate || '',
    followUpHistory: Array.isArray(raw.followUpHistory) ? raw.followUpHistory : [],
    lostReason: raw.lostReason,
    lostReasonNotes: raw.lostReasonNotes || '',
    lostAt: raw.lostAt,
    verifiedFacts: Array.isArray(raw.verifiedFacts) ? raw.verifiedFacts : [],
    assumptions: Array.isArray(raw.assumptions) ? raw.assumptions : [],
    leadScore: raw.leadScore,
    aiRecommendation: raw.aiRecommendation
      ? {
          ...raw.aiRecommendation,
          approvalStatus:
            raw.aiRecommendation.approvalStatus ?? 'Menunggu Persetujuan CEO',
          ceoNote: raw.aiRecommendation.ceoNote ?? '',
        }
      : undefined,
    salesAssistant: raw.salesAssistant,
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
  };
}

function normalizeProposalRecord(raw: Partial<ProposalRecord>): ProposalRecord {
  const now = new Date().toISOString();
  return {
    id: raw.id || '',
    leadId: raw.leadId,
    title: raw.title || 'Proposal Penawaran Cuanza',
    customerName: raw.customerName || '',
    service: raw.service || '',
    value: Number.isFinite(raw.value) ? Math.max(0, Number(raw.value)) : 0,
    submissionDate: raw.submissionDate || now.slice(0, 10),
    validUntil: raw.validUntil || '',
    status: raw.status || 'Draf',
    notes: raw.notes || '',
    ceoApprovedAt: raw.ceoApprovedAt,
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    history: Array.isArray(raw.history) ? raw.history : [],
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
  };
}

export function readStore(): CuanzaStoreData {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    if (!raw.trim()) {
      return { ...DEFAULT_STORE };
    }
    const parsed = JSON.parse(raw) as Partial<CuanzaStoreData>;
    return {
      ownerCredential: parsed.ownerCredential ?? null,
      leads: Array.isArray(parsed.leads)
        ? parsed.leads.map((l) => normalizeLeadRecord(l))
        : [],
      leadSearches: Array.isArray(parsed.leadSearches) ? parsed.leadSearches : [],
      proposals: Array.isArray(parsed.proposals)
        ? parsed.proposals.map((p) => normalizeProposalRecord(p))
        : [],
      lostDealAnalyses: Array.isArray(parsed.lostDealAnalyses)
        ? parsed.lostDealAnalyses
        : [],
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
      biInsights: Array.isArray(parsed.biInsights) ? parsed.biInsights : [],
      managementReports: Array.isArray(parsed.managementReports)
        ? parsed.managementReports.map((r) => ({
            ...r,
            approvalStatus: r.approvalStatus ?? 'Menunggu Persetujuan CEO',
            ceoNote: r.ceoNote ?? '',
          }))
        : [],
      marketingBriefs: Array.isArray(parsed.marketingBriefs)
        ? parsed.marketingBriefs
        : [],
      socialDrafts: Array.isArray(parsed.socialDrafts) ? parsed.socialDrafts : [],
      socialPerformance: Array.isArray(parsed.socialPerformance)
        ? parsed.socialPerformance
        : [],
      geminiSocialFeedback: Array.isArray(parsed.geminiSocialFeedback)
        ? parsed.geminiSocialFeedback
        : [],
      executiveReviews: Array.isArray(parsed.executiveReviews)
        ? parsed.executiveReviews.map((r) => ({
            ...r,
            approvalStatus: r.approvalStatus ?? 'Menunggu Persetujuan CEO',
            ceoNote: r.ceoNote ?? '',
          }))
        : [],
      ceoAssistantHistory: Array.isArray(parsed.ceoAssistantHistory)
        ? parsed.ceoAssistantHistory
        : [],
      priorityResolutions: Array.isArray(parsed.priorityResolutions)
        ? parsed.priorityResolutions
        : [],
      weeklyAutomation:
        parsed.weeklyAutomation && typeof parsed.weeklyAutomation === 'object'
          ? {
              ...DEFAULT_WEEKLY_AUTOMATION,
              ...parsed.weeklyAutomation,
            }
          : { ...DEFAULT_WEEKLY_AUTOMATION },
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      strategyBriefs: Array.isArray(parsed.strategyBriefs)
        ? parsed.strategyBriefs.map((b) => ({
            ...b,
            approvalStatus: b.approvalStatus ?? 'Menunggu Persetujuan CEO',
            ceoNote: b.ceoNote ?? '',
          }))
        : [],
      cmoReports: Array.isArray(parsed.cmoReports)
        ? parsed.cmoReports.map((r) => ({
            ...r,
            approvalStatus: r.approvalStatus ?? 'Menunggu Persetujuan CEO',
            ceoNote: r.ceoNote ?? '',
          }))
        : [],
    };
  } catch (err) {
    const backupPath = `${STORE_PATH}.corrupt.${Date.now()}.bak`;
    try {
      if (fs.existsSync(STORE_PATH)) {
        fs.copyFileSync(STORE_PATH, backupPath);
      }
    } catch {
      // ignore backup copy failure
    }
    console.error('[Cuanza Store] Gagal mem-parsing berkas penyimpanan:', err);
    throw new Error(
      `Berkas penyimpanan data tidak dapat dibaca (${path.basename(backupPath)} dicadangkan).`
    );
  }
}

export function writeStore(next: CuanzaStoreData): void {
  ensureStoreFile();
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
  storeDirtyForCloud = true;
}

const MONTH_NAMES_ID = [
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

export const ALL_PIPELINE_STAGES: PipelineStage[] = [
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

const OPEN_STAGES: PipelineStage[] = [
  'Baru',
  'Riset',
  'Terkualifikasi',
  'Dihubungi',
  'Pertemuan Terjadwal',
  'Proposal Terkirim',
  'Negosiasi',
];

const CATEGORY_LABELS: Record<LeadCategory, string> = {
  training: 'Pelatihan',
  consultation: 'Konsultasi',
  partnership: 'Kemitraan',
};

function computeWeightedValue(lead: LeadRecord): number {
  if (!OPEN_STAGES.includes(lead.stage)) return 0;
  return Math.round(lead.estimatedValue * (lead.closingProbability / 100));
}

function getLocalDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildDashboardSummary(store: CuanzaStoreData): DashboardSummary {
  const leads = store.leads;
  const proposals = store.proposals;

  const uniqueOrgNames = new Set<string>();
  for (const lead of leads) {
    uniqueOrgNames.add(normalizeOrgKey(lead.organization, lead.website));
  }
  for (const search of store.leadSearches) {
    for (const candidate of search.candidates) {
      uniqueOrgNames.add(normalizeOrgKey(candidate.organizationName, candidate.website));
    }
  }
  const totalLeadsDiscovered = uniqueOrgNames.size;

  const totalTrainingLeads = leads.filter((l) => l.category === 'training').length;
  const totalConsultationLeads = leads.filter((l) => l.category === 'consultation').length;
  const totalPartnershipLeads = leads.filter((l) => l.category === 'partnership').length;

  const activeLeads = leads.filter((l) => OPEN_STAGES.includes(l.stage));
  const wonLeads = leads.filter((l) => l.stage === 'Berhasil');
  const lostLeads = leads.filter((l) => l.stage === 'Tidak Lanjut');

  const qualifiedStages: PipelineStage[] = [
    'Terkualifikasi',
    'Dihubungi',
    'Pertemuan Terjadwal',
    'Proposal Terkirim',
    'Negosiasi',
    'Berhasil',
  ];
  const meetingStages: PipelineStage[] = [
    'Pertemuan Terjadwal',
    'Proposal Terkirim',
    'Negosiasi',
    'Berhasil',
  ];
  const proposalStages: PipelineStage[] = [
    'Proposal Terkirim',
    'Negosiasi',
    'Berhasil',
  ];
  const negotiationStages: PipelineStage[] = ['Negosiasi', 'Berhasil'];

  const activeOpportunities = activeLeads.length;
  const qualifiedLeads = leads.filter((l) => qualifiedStages.includes(l.stage)).length;
  const highPriorityLeads = leads.filter(
    (l) => l.priority === 'Tinggi' && OPEN_STAGES.includes(l.stage)
  ).length;
  const meetingsScheduled = leads.filter((l) => l.stage === 'Pertemuan Terjadwal').length;
  const proposalsSent = leads.filter((l) => l.stage === 'Proposal Terkirim').length;
  const negotiationsCount = leads.filter((l) => l.stage === 'Negosiasi').length;
  const dealsWon = wonLeads.length;
  const dealsLost = lostLeads.length;

  // Strictly separate pipeline from actual revenue
  const estimatedRevenuePipeline = activeLeads.reduce(
    (sum, l) => sum + l.estimatedValue,
    0
  );
  const weightedPipelineValue = activeLeads.reduce(
    (sum, l) => sum + computeWeightedValue(l),
    0
  );
  const actualWonRevenue = wonLeads.reduce(
    (sum, l) => sum + (l.actualRevenue > 0 ? l.actualRevenue : l.estimatedValue),
    0
  );
  const lostDealValue = lostLeads.reduce((sum, l) => sum + l.estimatedValue, 0);

  // Follow-up queues relative to today
  const now = new Date();
  const todayStr = getLocalDateIso(now);
  const weekEnd = new Date(now);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const weekEndStr = getLocalDateIso(weekEnd);

  const overdue = activeLeads
    .filter((l) => Boolean(l.followUpDate) && l.followUpDate < todayStr)
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  const dueToday = activeLeads.filter(
    (l) => Boolean(l.followUpDate) && l.followUpDate === todayStr
  );
  const dueThisWeek = activeLeads
    .filter(
      (l) =>
        Boolean(l.followUpDate) &&
        l.followUpDate > todayStr &&
        l.followUpDate <= weekEndStr
    )
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  const upcomingMeetings = activeLeads
    .filter((l) => l.stage === 'Pertemuan Terjadwal')
    .sort((a, b) => (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999'));
  const awaitingProposals = proposals.filter(
    (p) => p.status === 'Terkirim' || p.status === 'Ditinjau Klien'
  );

  // Stage Conversion Rates (cumulative progression through funnel)
  const totalCount = leads.length;
  const reachedQualified = qualifiedLeads;
  const reachedMeeting = leads.filter((l) => meetingStages.includes(l.stage)).length;
  const reachedProposal = leads.filter((l) => proposalStages.includes(l.stage)).length;
  const reachedNegotiation = leads.filter((l) => negotiationStages.includes(l.stage)).length;

  const pct = (to: number, from: number) =>
    from > 0 ? Math.round((to / from) * 100) : 0;

  const stageConversionRates: StageConversionMetric[] = [
    {
      label: 'Prospek Masuk → Terkualifikasi',
      fromCount: totalCount,
      toCount: reachedQualified,
      ratePercent: pct(reachedQualified, totalCount),
    },
    {
      label: 'Terkualifikasi → Pertemuan',
      fromCount: reachedQualified,
      toCount: reachedMeeting,
      ratePercent: pct(reachedMeeting, reachedQualified),
    },
    {
      label: 'Pertemuan → Proposal Terkirim',
      fromCount: reachedMeeting,
      toCount: reachedProposal,
      ratePercent: pct(reachedProposal, reachedMeeting),
    },
    {
      label: 'Proposal → Negosiasi',
      fromCount: reachedProposal,
      toCount: reachedNegotiation,
      ratePercent: pct(reachedNegotiation, reachedProposal),
    },
    {
      label: 'Negosiasi → Berhasil (Won)',
      fromCount: reachedNegotiation,
      toCount: dealsWon,
      ratePercent: pct(dealsWon, reachedNegotiation),
    },
  ];

  // Monthly lead chart (last 6 months)
  const monthlyLeads = Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const year = d.getFullYear();
    const monthIndex = d.getMonth();
    const label = `${MONTH_NAMES_ID[monthIndex]} ${String(year).slice(-2)}`;

    const matching = leads.filter((lead) => {
      const created = new Date(lead.createdAt);
      return created.getFullYear() === year && created.getMonth() === monthIndex;
    });

    return {
      month: label,
      training: matching.filter((l) => l.category === 'training').length,
      consultation: matching.filter((l) => l.category === 'consultation').length,
      partnership: matching.filter((l) => l.category === 'partnership').length,
      total: matching.length,
    };
  });

  // Monthly Revenue Forecast (next 6 months based on expectedClosingDate + won deals)
  const monthlyForecast = Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() + idx, 1);
    const year = d.getFullYear();
    const monthIndex = d.getMonth();
    const ymPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const label = `${MONTH_NAMES_ID[monthIndex]} ${String(year).slice(-2)}`;

    const openInMonth = activeLeads.filter((l) =>
      (l.expectedClosingDate || '').startsWith(ymPrefix)
    );
    const wonInMonth = wonLeads.filter((l) => {
      const closeRef = l.expectedClosingDate || l.updatedAt;
      return closeRef.startsWith(ymPrefix);
    });

    return {
      month: label,
      expectedPipelineValue: openInMonth.reduce((s, l) => s + l.estimatedValue, 0),
      weightedForecastValue: openInMonth.reduce(
        (s, l) => s + computeWeightedValue(l),
        0
      ),
      wonRevenue: wonInMonth.reduce(
        (s, l) => s + (l.actualRevenue > 0 ? l.actualRevenue : l.estimatedValue),
        0
      ),
    };
  });

  const byCategory = (['training', 'consultation', 'partnership'] as LeadCategory[]).map(
    (category) => {
      const catActive = activeLeads.filter((l) => l.category === category);
      const catWon = wonLeads.filter((l) => l.category === category);
      return {
        category,
        label: CATEGORY_LABELS[category],
        activeCount: catActive.length,
        activePipelineValue: catActive.reduce((s, l) => s + l.estimatedValue, 0),
        weightedPipelineValue: catActive.reduce(
          (s, l) => s + computeWeightedValue(l),
          0
        ),
        wonCount: catWon.length,
        actualWonRevenue: catWon.reduce(
          (s, l) => s + (l.actualRevenue > 0 ? l.actualRevenue : l.estimatedValue),
          0
        ),
      };
    }
  );

  const pipelineBreakdown = ALL_PIPELINE_STAGES.map((stage) => {
    const stageLeads = leads.filter((l) => l.stage === stage);
    return {
      stage,
      count: stageLeads.length,
      value: stageLeads.reduce((sum, l) => sum + l.estimatedValue, 0),
      weightedValue: stageLeads.reduce((sum, l) => sum + computeWeightedValue(l), 0),
    };
  });

  const recentActivities = [...store.activities]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 30);

  const priorityTasks = [...store.tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const savedOrgKeys = new Set(
    leads.map((l) => normalizeOrgKey(l.organization, l.website))
  );

  const leadSearches = [...store.leadSearches]
    .sort((a, b) => new Date(b.researchedAt).getTime() - new Date(a.researchedAt).getTime())
    .map((search) => ({
      ...search,
      candidates: search.candidates.map((c) => ({
        ...c,
        isDuplicate: savedOrgKeys.has(normalizeOrgKey(c.organizationName, c.website)),
      })),
    }));

  return {
    kpis: {
      totalLeadsDiscovered,
      totalTrainingLeads,
      totalConsultationLeads,
      totalPartnershipLeads,
      activeOpportunities,
      qualifiedLeads,
      highPriorityLeads,
      meetingsScheduled,
      proposalsSent,
      negotiationsCount,
      dealsWon,
      dealsLost,
      actualWonRevenue,
      estimatedRevenuePipeline,
      weightedPipelineValue,
      overdueFollowUpsCount: overdue.length,
    },
    stageConversionRates,
    revenueForecast: {
      totalActivePipelineValue: estimatedRevenuePipeline,
      weightedPipelineValue,
      actualWonRevenue,
      lostDealValue,
      monthlyForecast,
      byCategory,
    },
    followUpQueues: {
      overdue,
      dueToday,
      dueThisWeek,
      upcomingMeetings,
      awaitingProposals,
    },
    monthlyLeads,
    pipelineBreakdown,
    recentActivities,
    priorityTasks,
    leads: [...leads].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    leadSearches,
    proposals: [...proposals].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    lostDealAnalyses: [...store.lostDealAnalyses].sort(
      (a, b) => new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime()
    ),
    campaigns: [...store.campaigns].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    biInsights: [...store.biInsights].sort(
      (a, b) => new Date(b.answeredAt).getTime() - new Date(a.answeredAt).getTime()
    ),
    managementReports: [...store.managementReports].sort(
      (a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime()
    ),
    marketingBriefs: [...store.marketingBriefs].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    socialDrafts: [...store.socialDrafts].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    socialPerformance: [...store.socialPerformance].sort(
      (a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime()
    ),
    geminiSocialFeedback: [...store.geminiSocialFeedback].sort(
      (a, b) => new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime()
    ),
    executiveReviews: [...store.executiveReviews].sort(
      (a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime()
    ),
    ceoAssistantHistory: [...store.ceoAssistantHistory].sort(
      (a, b) => new Date(b.askedAt).getTime() - new Date(a.askedAt).getTime()
    ),
    priorityResolutions: store.priorityResolutions,
    weeklyAutomation: store.weeklyAutomation,
    strategyBriefs: [...store.strategyBriefs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    cmoReports: [...store.cmoReports].sort(
      (a, b) => new Date(b.researchedAt).getTime() - new Date(a.researchedAt).getTime()
    ),
  };
}
