export type ModuleId =
  | 'executive-dashboard'
  | 'marketing-strategy'
  | 'market-intelligence'
  | 'social-content-workflow'
  | 'training-lead-generator'
  | 'consultation-lead-generator'
  | 'partnership-pipeline'
  | 'sales-pipeline-crm'
  | 'marketing-performance'
  | 'cmo-reports'
  | 'knowledge-base'
  | 'settings';

export type LeadCategory = 'training' | 'consultation' | 'partnership';

export type PipelineStage =
  | 'Baru'
  | 'Riset'
  | 'Terkualifikasi'
  | 'Dihubungi'
  | 'Pertemuan Terjadwal'
  | 'Proposal Terkirim'
  | 'Negosiasi'
  | 'Berhasil'
  | 'Tidak Lanjut';

export type LeadPriority = 'Tinggi' | 'Sedang' | 'Rendah';

export type CeoApprovalStatus =
  | 'Menunggu Persetujuan CEO'
  | 'Disetujui CEO'
  | 'Perlu Revisi';

export type VerificationStatus =
  | 'Terverifikasi Sumber Web'
  | 'Perlu Verifikasi Manual';

export type ContactVerificationSource =
  | 'Publik Terverifikasi'
  | 'Disediakan CEO'
  | 'Belum Terverifikasi';

export type LostReason =
  | 'Harga'
  | 'Waktu / Timing'
  | 'Tidak Ada Anggaran'
  | 'Tidak Ada Respons'
  | 'Kompetitor'
  | 'Ketidaksesuaian Produk'
  | 'Lainnya';

export type CustomerSegment = 'B2B' | 'B2C';

export type LeadSourceChannel =
  | 'Instagram'
  | 'TikTok'
  | 'Facebook'
  | 'LinkedIn'
  | 'Website'
  | 'WhatsApp'
  | 'Referral'
  | 'Kemitraan'
  | 'Acara / Event'
  | 'Direct Outreach'
  | 'Lainnya';

export type CampaignStatus = 'Direncanakan' | 'Aktif' | 'Jeda' | 'Selesai';

export interface SourceLink {
  title: string;
  uri: string;
}

export interface ScoreCriterion {
  score: number;
  maxScore: number;
  explanation: string;
  evidence: string;
}

export interface LeadScoreBreakdown {
  relevance: ScoreCriterion; // max 30
  evidenceOfNeed: ScoreCriterion; // max 25
  commercialPotential: ScoreCriterion; // max 20
  publicContactAccessibility: ScoreCriterion; // max 15
  strategicFit: ScoreCriterion; // max 10
  totalScore: number; // 0-100
}

export interface LeadAiRecommendation {
  relevanceSummary: string;
  potentialProblem: string;
  recommendedSolution: string;
  salesOrCollaborationModel: string;
  firstApproach: string;
  draftChannel: 'Email' | 'WhatsApp';
  draftSubject: string;
  draftMessage: string;
  approvalStatus: CeoApprovalStatus;
  ceoNote: string;
  approvedAt?: string;
}

export interface LeadSalesAssistantAdvice {
  nextAction: string;
  communicationApproach: string;
  potentialObjections: {
    objection: string;
    response: string;
  }[];
  proposalStructure: string[];
  closingStrategy: string;
  lossRisk: {
    level: 'Rendah' | 'Sedang' | 'Tinggi';
    factors: string[];
    mitigation: string;
  };
  verifiedFactsUsed: string[];
  assumptions: string[];
  generatedAt: string;
}

export interface FollowUpRecord {
  id: string;
  recordedAt: string;
  resultSummary: string;
  nextFollowUpDate: string;
  outcome: 'Positif / Lanjut' | 'Menunggu Respons' | 'Jadwal Ulang' | 'Tidak Lanjut';
  actor: string;
}

export interface LeadRecord {
  id: string;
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
  stage: PipelineStage;
  priority: LeadPriority;
  estimatedValue: number;
  closingProbability: number; // 0 - 100
  expectedClosingDate: string;
  actualRevenue: number; // contracted/won deal value when stage === 'Berhasil'
  collectedRevenue: number; // actual cash collected when stage === 'Berhasil'
  partnerRevenueShare: number; // recorded revenue sharing obligation (IDR)
  salesOwner: string;
  notes: string;
  website: string;
  publicContact: string;
  industry: string;
  organizationType: string;
  location: string;
  organizationSize: string;
  potentialNeeds: string;
  recommendedSolution: string;
  sourceLabel: string;
  sourceUrl: string;
  researchDate: string;
  verificationStatus: VerificationStatus;
  followUpDate: string;
  followUpHistory: FollowUpRecord[];
  lostReason?: LostReason;
  lostReasonNotes?: string;
  lostAt?: string;
  verifiedFacts: string[];
  assumptions: string[];
  leadScore?: LeadScoreBreakdown;
  aiRecommendation?: LeadAiRecommendation;
  salesAssistant?: LeadSalesAssistantAdvice;
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveredLeadCandidate {
  candidateId: string;
  organizationName: string;
  description: string;
  website: string;
  publicContact: string;
  industry: string;
  organizationType: string;
  location: string;
  organizationSize: string;
  potentialNeeds: string;
  recommendedCuanzaSolution: string;
  sourceUrl: string;
  researchDate: string;
  verificationStatus: VerificationStatus;
  verifiedFacts: string[];
  assumptions: string[];
  leadScore: LeadScoreBreakdown;
  aiRecommendation: LeadAiRecommendation;
  isDuplicate?: boolean;
}

export interface LeadSearchCriteria {
  targetIndustry: string;
  organizationType: string;
  location: string;
  productService: string;
  organizationSize: string;
  keywords: string;
}

export interface LeadSearchRecord {
  id: string;
  generatorType: LeadCategory;
  criteria: LeadSearchCriteria;
  researchedAt: string;
  sourceLinks: SourceLink[];
  verifiedFacts: string[];
  assumptions: string[];
  candidates: DiscoveredLeadCandidate[];
}

export type ProposalStatus =
  | 'Draf'
  | 'Menunggu Persetujuan CEO'
  | 'Disetujui CEO'
  | 'Terkirim'
  | 'Ditinjau Klien'
  | 'Disetujui Klien'
  | 'Ditolak'
  | 'Kedaluwarsa';

export interface ProposalAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  externalUrl?: string;
  storedFileName?: string;
  uploadedAt: string;
  note?: string;
}

export interface ProposalHistoryEntry {
  id: string;
  timestamp: string;
  status: ProposalStatus;
  note: string;
  actor: string;
}

export interface ProposalRecord {
  id: string;
  leadId?: string;
  title: string;
  customerName: string;
  service: string;
  value: number;
  submissionDate: string;
  validUntil: string;
  status: ProposalStatus;
  notes: string;
  ceoApprovedAt?: string;
  attachments: ProposalAttachment[];
  history: ProposalHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface LostDealAnalysisRecord {
  id: string;
  analyzedAt: string;
  totalLostDeals: number;
  totalLostValue: number;
  summary: string;
  keyPatterns: string[];
  rootCauses: string[];
  recommendations: string[];
  verifiedFacts: string[];
  assumptions: string[];
}

export interface ActivityRecord {
  id: string;
  title: string;
  category: LeadCategory | 'Umum';
  actor: string;
  status: 'Selesai' | 'Menunggu' | 'Berjalan';
  leadId?: string;
  createdAt: string;
}

export interface PriorityTask {
  id: string;
  title: string;
  module: string;
  dueDate: string;
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  completed: boolean;
  createdAt: string;
}

export type StrategyMode =
  | 'business_analysis'
  | 'marketing_strategy'
  | 'monthly_plan'
  | 'segment_analysis'
  | 'campaign_strategy'
  | 'opportunity_evaluation';

export interface CmoRevenueOpportunity {
  opportunityTitle: string;
  targetSegment: string;
  cuanzaService: string;
  revenueRationale: string;
  priorityLevel: 'Tinggi' | 'Sedang';
  feasibility?: string;
  estimatedCostLevel?: string;
  timeToConversion?: string;
}

export interface CmoActionItem {
  initiative: string;
  ownerRole: string;
  successMetric: string;
  targetTimeline: string;
}

export interface ClaudeMarketingBrief {
  briefTitle: string;
  targetAudience: string;
  financialProblem: string;
  desiredOutcome: string;
  valueProposition: string;
  keyStrategicMessages: string[];
  recommendedServices: string[];
  executionBoundary: string;
}

export interface CmoStrategyAnalysis {
  headline: string;
  executiveSummary: string;
  challengedAssumptions: string[];
  verifiedFacts: string[];
  criticalAssumptionsToTest: string[];
  recommendations?: string[];
  revenueOpportunities: CmoRevenueOpportunity[];
  actionPlan: CmoActionItem[];
  claudeMarketingBrief?: ClaudeMarketingBrief;
  socialMediaBoundaryNote: string;
}

export interface StrategyBriefRecord {
  id: string;
  mode: StrategyMode;
  prompt: string;
  focusSegment: string;
  analysis: CmoStrategyAnalysis;
  approvalStatus: CeoApprovalStatus;
  ceoNote: string;
  approvedAt?: string;
  createdAt: string;
}

export type CmoDomainId =
  | 'market_intelligence'
  | 'b2b_partnership'
  | 'training_strategy'
  | 'b2c_consultation'
  | 'performance_analysis';

export interface CmoDomainOpportunity {
  name: string;
  typeOrSegment: string;
  problemSolved: string;
  desiredOutcome: string;
  recommendedOffer: string;
  collaborationOrAcquisitionModel: string;
  priorityScore: {
    revenuePotential: string;
    feasibility: string;
    estimatedCost: string;
    timeToConversion: string;
  };
  publicSourceUrl?: string;
}

export interface CmoDomainReportContent {
  title: string;
  executiveSummary: string;
  verifiedFacts: string[];
  assumptions: string[];
  recommendations: string[];
  challengedAssumptions: string[];
  opportunities: CmoDomainOpportunity[];
  claudeMarketingBrief: ClaudeMarketingBrief;
}

export interface CmoReportRecord {
  id: string;
  domain: CmoDomainId;
  query: string;
  focusArea: string;
  researchedAt: string;
  useSearchGrounding: boolean;
  sourceLinks: SourceLink[];
  approvalStatus: CeoApprovalStatus;
  ceoNote: string;
  approvedAt?: string;
  report: CmoDomainReportContent;
}

export interface RevenueForecastSummary {
  totalActivePipelineValue: number;
  weightedPipelineValue: number;
  actualWonRevenue: number;
  lostDealValue: number;
  monthlyForecast: {
    month: string;
    expectedPipelineValue: number;
    weightedForecastValue: number;
    wonRevenue: number;
  }[];
  byCategory: {
    category: LeadCategory;
    label: string;
    activeCount: number;
    activePipelineValue: number;
    weightedPipelineValue: number;
    wonCount: number;
    actualWonRevenue: number;
  }[];
}

export interface FollowUpQueuesSummary {
  overdue: LeadRecord[];
  dueToday: LeadRecord[];
  dueThisWeek: LeadRecord[];
  upcomingMeetings: LeadRecord[];
  awaitingProposals: ProposalRecord[];
}

export interface StageConversionMetric {
  label: string;
  fromCount: number;
  toCount: number;
  ratePercent: number;
}

export interface CampaignRecord {
  id: string;
  name: string;
  objective: string;
  audience: string;
  product: string;
  channel: LeadSourceChannel;
  segment: CustomerSegment | 'Keduanya';
  startDate: string;
  endDate: string;
  budget: number;
  actualSpend: number | null;
  status: CampaignStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface BiFilterState {
  dateFrom: string;
  dateTo: string;
  month: string; // 'all' or 'YYYY-MM'
  quarter: string; // 'all' or 'YYYY-Q1'..'YYYY-Q4'
  year: string; // 'all' or 'YYYY'
  product: string; // 'all' or solution label
  segment: 'all' | CustomerSegment;
  leadSource: 'all' | LeadSourceChannel;
  campaignId: string; // 'all' or campaign id
}

export interface BiFunnelStep {
  stage: PipelineStage;
  currentCount: number;
  cumulativeReached: number;
  conversionFromPrevPercent: number;
  dropOffCount: number;
  dropOffPercent: number;
  improvementHint: string;
}

export interface BiChannelMetric {
  channel: LeadSourceChannel;
  leads: number;
  qualifiedLeads: number;
  meetings: number;
  wonDeals: number;
  contractedRevenue: number;
  collectedRevenue: number;
  qualificationRatePercent: number;
  closingRatePercent: number;
}

export interface BiCampaignMetric {
  campaign: CampaignRecord;
  leads: number;
  qualifiedLeads: number;
  wonDeals: number;
  contractedRevenue: number;
  collectedRevenue: number;
  hasSufficientCostData: boolean;
  cpl: number | null;
  cpql: number | null;
  cac: number | null;
  roiPercent: number | null;
  dataNote: string;
}

export interface BiSegmentComparison {
  segment: CustomerSegment;
  leads: number;
  qualifiedLeads: number;
  meetings: number;
  proposals: number;
  wonDeals: number;
  closingRatePercent: number;
  averageDealValue: number;
  averageSalesCycleDays: number | null;
  contractedRevenue: number;
  collectedRevenue: number;
  weightedPipeline: number;
}

export interface BiPartnershipMetric {
  partnerName: string;
  leads: number;
  qualifiedLeads: number;
  meetings: number;
  wonDeals: number;
  contractedRevenue: number;
  collectedRevenue: number;
  revenueShareObligation: number;
  netContribution: number;
  effectivenessPercent: number;
}

export interface BiRevenueBreakdownItem {
  label: string;
  dealCount: number;
  collectedRevenue: number;
  contractedRevenue: number;
  weightedPipeline: number;
}

export interface BiComputedMetrics {
  periodLabel: string;
  lastUpdatedAt: string;
  dataSufficiencyWarnings: string[];
  executiveKpis: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    meetingsCount: number;
    proposalsCount: number;
    wonDeals: number;
    lostDeals: number;
    collectedRevenue: number;
    contractedRevenue: number;
    proposalValue: number;
    weightedPipeline: number;
    forecastTotal: number;
    qualificationRatePercent: number;
    overallClosingRatePercent: number;
  };
  funnel: {
    steps: BiFunnelStep[];
    biggestDropOffLabel: string;
    biggestDropOffPercent: number;
    recommendations: string[];
  };
  revenue: {
    collectedRevenue: number;
    contractedRevenue: number;
    proposalValue: number;
    weightedPipeline: number;
    forecastTotal: number;
    byProduct: BiRevenueBreakdownItem[];
    bySegment: BiRevenueBreakdownItem[];
    byCustomer: BiRevenueBreakdownItem[];
    bySource: BiRevenueBreakdownItem[];
    byMonth: BiRevenueBreakdownItem[];
    byQuarter: BiRevenueBreakdownItem[];
    byPartner: BiRevenueBreakdownItem[];
  };
  channels: BiChannelMetric[];
  campaigns: BiCampaignMetric[];
  b2bVsB2c: {
    b2b: BiSegmentComparison;
    b2c: BiSegmentComparison;
    allocationRecommendation: string;
  };
  partnerships: BiPartnershipMetric[];
}

export interface BiInsightRecord {
  id: string;
  question: string;
  periodLabel: string;
  filtersSnapshot: BiFilterState;
  verifiedData: string[];
  interpretation: string;
  assumptions: string[];
  recommendations: string[];
  answeredAt: string;
}

export interface ManagementReportRecord {
  id: string;
  reportType: 'Bulanan' | 'Kuartalan';
  title: string;
  periodLabel: string;
  filtersSnapshot: BiFilterState;
  lastDataUpdatedAt: string;
  generatedAt: string;
  executiveSummary: string;
  challenges: string[];
  recommendations: string[];
  nextPeriodActions: string[];
  verifiedFacts: string[];
  assumptions: string[];
  snapshot: BiComputedMetrics;
  approvalStatus: CeoApprovalStatus;
  ceoNote: string;
  approvedAt?: string;
}

export type SocialPlatform =
  | 'Instagram'
  | 'TikTok'
  | 'Facebook'
  | 'LinkedIn'
  | 'Lainnya';

export type SocialContentFormat =
  | 'Carousel'
  | 'Video Pendek / Reels'
  | 'TikTok Video'
  | 'Single Post / Grafik'
  | 'Artikel / Thread'
  | 'Story';

export type SocialContentStatus =
  | 'Draf'
  | 'Diajukan Persetujuan'
  | 'Perlu Revisi'
  | 'Disetujui'
  | 'Terjadwal'
  | 'Dipublikasikan'
  | 'Diarsipkan';

export interface MarketingBriefRecord {
  id: string;
  campaignId: string;
  version: number;
  campaignName: string;
  businessObjective: string;
  marketingObjective: string;
  segment: CustomerSegment | 'Keduanya';
  targetAudience: string;
  customerProblem: string;
  desiredOutcome: string;
  cuanzaService: string;
  valueProposition: string;
  positioning: string;
  keyMessage: string;
  theme: string;
  platforms: SocialPlatform[];
  formats: SocialContentFormat[];
  cta: string;
  timeline: string;
  successMetrics: string[];
  budgetRecommendation: string;
  claudeInstructions: string;
  verifiedFacts: string[];
  assumptions: string[];
  createdBy: 'Gemini CMO' | 'Manual CEO';
  createdAt: string;
  updatedAt: string;
}

export interface SocialContentApprovalEntry {
  id: string;
  timestamp: string;
  fromStatus: SocialContentStatus;
  toStatus: SocialContentStatus;
  actor: string;
  note: string;
  revisionVersion: number;
}

export interface SocialContentDraftRecord {
  id: string;
  campaignId: string;
  briefId: string;
  briefVersion: number;
  importSource: 'JSON' | 'Markdown' | 'Manual' | 'Anthropic API';
  title: string;
  platform: SocialPlatform;
  format: SocialContentFormat;
  caption: string;
  carouselSlides: string[];
  videoScript: string;
  visualDirection: string;
  hashtags: string[];
  cta: string;
  proposedPublishDate: string;
  proposedPublishTime?: string;
  status: SocialContentStatus;
  revisionVersion: number;
  ceoNote: string;
  approvedBy?: string;
  approvedAt?: string;
  approvalHistory: SocialContentApprovalEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface SocialPerformanceRecord {
  id: string;
  campaignId: string;
  contentDraftId?: string;
  platform: SocialPlatform;
  reportingPeriod: string;
  reach: number;
  impressions: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  leads: number;
  attributableRevenue: number;
  notes: string;
  importedAt: string;
}

export interface GeminiSocialFeedbackRecord {
  id: string;
  campaignId: string | 'ALL';
  analyzedAt: string;
  actualDataSummary: string[];
  aiInterpretation: string;
  bestPerformingContent: string[];
  responsiveSegments: string[];
  effectiveMessages: string[];
  leadGeneratingCampaigns: string[];
  recommendedImprovements: string[];
  nextCampaignProposal: string;
  assumptions: string[];
}

export type ExecutiveReportCadence = 'Mingguan' | 'Bulanan' | 'Kuartalan';

export type HealthIndicatorStatus =
  | 'Sehat'
  | 'Perlu Perhatian'
  | 'Kritis'
  | 'Data Belum Memadai';

export interface BusinessHealthIndicator {
  id:
    | 'lead_generation'
    | 'sales_conversion'
    | 'revenue'
    | 'marketing_efficiency'
    | 'partnership_development'
    | 'follow_up_discipline';
  label: string;
  status: HealthIndicatorStatus;
  metricValue: string;
  thresholdRule: string;
  evidence: string;
  sufficientData: boolean;
}

export interface ProductLinePerformanceMetric {
  productLine: string;
  totalLeads: number;
  qualifiedLeads: number;
  wonDeals: number;
  contractedRevenue: number;
  collectedRevenue: number;
  weightedPipeline: number;
  closingRatePercent: number;
}

export interface PeriodComparisonRow {
  periodKey: string;
  periodLabel: string;
  totalLeads: number;
  qualifiedLeads: number;
  wonDeals: number;
  contractedRevenue: number;
  collectedRevenue: number;
  weightedPipeline: number;
}

export interface ExecutiveStrategicRecommendation {
  priority: string;
  rationale: string;
  expectedOutcome: string;
  action: string;
  responsiblePerson: string;
  deadline: string;
}

export interface ExecutiveReviewSnapshotSummary {
  totalLeads: number;
  qualifiedLeads: number;
  activeOpportunities: number;
  meetingsCount: number;
  proposalsCount: number;
  wonDeals: number;
  lostDeals: number;
  overdueFollowUps: number;
  actualRevenue: number;
  collectedRevenue: number;
  weightedPipeline: number;
  partnershipNew: number;
  partnershipNegotiation: number;
  partnershipSigned: number;
  partnerGeneratedLeads: number;
  activeCampaigns: number;
  socialReach: number;
  socialLeads: number;
}

export interface ExecutiveReviewRecord {
  id: string;
  cadence: ExecutiveReportCadence;
  title: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  generationMode: 'Manual' | 'Terjadwal Senin Pagi';
  executiveSummary: {
    businessCondition: string;
    achievements: string[];
    challenges: string[];
    revenueProgress: string;
  };
  marketingPerformanceSummary: string;
  salesPerformanceSummary: string;
  partnershipPerformanceSummary: string;
  businessOpportunities: string[];
  strategicRecommendations: ExecutiveStrategicRecommendation[];
  verifiedData: string[];
  interpretation: string;
  assumptions: string[];
  snapshotSummary: ExecutiveReviewSnapshotSummary;
  healthIndicatorsSnapshot: BusinessHealthIndicator[];
  approvalStatus: CeoApprovalStatus;
  ceoNote: string;
  approvedAt?: string;
}

export interface CeoAssistantRecord {
  id: string;
  question: string;
  askedAt: string;
  periodLabel: string;
  verifiedData: string[];
  interpretation: string;
  assumptions: string[];
  recommendations: string[];
}

export interface CeoPriorityResolution {
  itemKey: string;
  completed: boolean;
  ceoNote: string;
  updatedAt: string;
  actor: string;
}

export interface WeeklyAutomationConfig {
  enabled: boolean;
  dayOfWeek: number; // 1 = Monday
  hourLocal: number; // 7 = 07:00 WIB
  timezone: string;
  lastAttemptAt?: string;
  lastSuccessAt?: string;
  lastScheduledDateKey?: string; // YYYY-MM-DD in Asia/Jakarta
  lastStatus: 'idle' | 'success' | 'error' | 'skipped';
  lastStatusMessage: string;
  lastGeneratedReportId?: string;
}

export interface DashboardSummary {
  kpis: {
    totalLeadsDiscovered: number;
    totalTrainingLeads: number;
    totalConsultationLeads: number;
    totalPartnershipLeads: number;
    activeOpportunities: number;
    qualifiedLeads: number;
    highPriorityLeads: number;
    meetingsScheduled: number;
    proposalsSent: number;
    negotiationsCount: number;
    dealsWon: number;
    dealsLost: number;
    actualWonRevenue: number;
    estimatedRevenuePipeline: number;
    weightedPipelineValue: number;
    overdueFollowUpsCount: number;
  };
  stageConversionRates: StageConversionMetric[];
  revenueForecast: RevenueForecastSummary;
  followUpQueues: FollowUpQueuesSummary;
  monthlyLeads: {
    month: string;
    training: number;
    consultation: number;
    partnership: number;
    total: number;
  }[];
  pipelineBreakdown: {
    stage: PipelineStage;
    count: number;
    value: number;
    weightedValue: number;
  }[];
  recentActivities: ActivityRecord[];
  priorityTasks: PriorityTask[];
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
  strategyBriefs: StrategyBriefRecord[];
  cmoReports: CmoReportRecord[];
}

export interface OwnerProfile {
  email: string;
  name: string;
  role: string;
}

export interface AuthStatusResponse {
  requiresSetup: boolean;
  authenticated: boolean;
  ownerEmail: string;
  user: OwnerProfile | null;
  geminiConfigured: boolean;
  anthropicConfigured: boolean;
}
