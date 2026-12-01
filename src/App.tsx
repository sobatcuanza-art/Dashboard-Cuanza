import { useCallback, useEffect, useState } from 'react';
import { AuthGate } from './components/AuthGate.tsx';
import { CmoDomainWorkspace } from './components/CmoDomainWorkspace.tsx';
import { CmoReportsHubView } from './components/CmoReportsHubView.tsx';
import { ExecutiveDashboard } from './components/ExecutiveDashboard.tsx';
import { LeadGeneratorView } from './components/LeadGeneratorView.tsx';
import { MarketingPerformanceBiView } from './components/MarketingPerformanceBiView.tsx';
import { MarketingStrategyView } from './components/MarketingStrategyView.tsx';
import { AddLeadModal, AddTaskModal } from './components/Modals.tsx';
import { ModuleEmptyState, SettingsView } from './components/ModuleViews.tsx';
import {
  SalesPipelineCrmView,
  type LeadUpdatePayload,
} from './components/SalesPipelineCrmView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { SocialWorkflowView } from './components/SocialWorkflowView.tsx';
import { TopBar } from './components/TopBar.tsx';
import { apiFetchJson, parseApiJson } from './utils/api.ts';
import type {
  AuthStatusResponse,
  BiFilterState,
  BiInsightRecord,
  CampaignRecord,
  CampaignStatus,
  CeoApprovalStatus,
  CeoAssistantRecord,
  CmoDomainId,
  CmoReportRecord,
  ContactVerificationSource,
  CustomerSegment,
  DashboardSummary,
  DiscoveredLeadCandidate,
  ExecutiveReportCadence,
  ExecutiveReviewRecord,
  FollowUpRecord,
  GeminiSocialFeedbackRecord,
  LeadCategory,
  LeadPriority,
  LeadSearchCriteria,
  LeadSearchRecord,
  LeadSourceChannel,
  LostReason,
  ManagementReportRecord,
  MarketingBriefRecord,
  ModuleId,
  OwnerProfile,
  PipelineStage,
  PriorityTask,
  ProposalStatus,
  SocialContentFormat,
  SocialContentStatus,
  SocialPlatform,
  StrategyBriefRecord,
  StrategyMode,
} from './types.ts';

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeModule, setActiveModule] = useState<ModuleId>('executive-dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboardData, setDashboardData] = useState<DashboardSummary | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const loadAuthStatus = useCallback(async (token: string | null) => {
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const data = await apiFetchJson<AuthStatusResponse>(
        '/api/auth/status',
        { headers },
        'Gagal memeriksa status otorisasi server.'
      );
      setAuthStatus(data);
      if (!data.authenticated && token) {
        setAuthToken(null);
      }
    } catch {
      setAuthStatus({
        requiresSetup: false,
        authenticated: false,
        ownerEmail: 'sobat.cuanza@gmail.com',
        user: null,
        geminiConfigured: false,
        anthropicConfigured: false,
      });
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void loadAuthStatus(null);
  }, [loadAuthStatus]);

  const fetchDashboard = useCallback(async (token: string) => {
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      const res = await fetch('/api/dashboard', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        setAuthToken(null);
        setAuthStatus((prev) =>
          prev ? { ...prev, authenticated: false, user: null } : prev
        );
        return;
      }
      const data = await parseApiJson<DashboardSummary>(
        res,
        'Gagal memuat data dasbor.'
      );
      setDashboardData(data);
    } catch (err) {
      setDashboardError(
        err instanceof Error ? err.message : 'Gagal memuat data dasbor.'
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      void fetchDashboard(authToken);
    }
  }, [authToken, fetchDashboard]);

  const handleAuthenticated = (token: string, user: OwnerProfile) => {
    setAuthToken(token);
    setAuthStatus((prev) => ({
      requiresSetup: false,
      authenticated: true,
      ownerEmail: user.email,
      user,
      geminiConfigured: prev?.geminiConfigured ?? false,
      anthropicConfigured: prev?.anthropicConfigured ?? false,
    }));
  };

  const handleLogout = () => {
    setAuthToken(null);
    setDashboardData(null);
    setActiveModule('executive-dashboard');
    void loadAuthStatus(null);
  };

  const handleCreateLead = async (payload: {
    organization: string;
    contactName: string;
    contactVerificationSource?: ContactVerificationSource;
    verifiedEmail?: string;
    verifiedPhone?: string;
    category: LeadCategory;
    segment?: CustomerSegment;
    leadSource?: LeadSourceChannel;
    campaignId?: string;
    partnerName?: string;
    partnerRevenueShare?: number;
    collectedRevenue?: number;
    stage: PipelineStage;
    priority?: LeadPriority;
    estimatedValue: number;
    closingProbability?: number;
    expectedClosingDate?: string;
    salesOwner?: string;
    followUpDate?: string;
    website?: string;
    publicContact?: string;
    industry?: string;
    location?: string;
    potentialNeeds?: string;
    recommendedSolution?: string;
    lostReason?: LostReason;
    lostReasonNotes?: string;
    sourceLabel?: string;
    notes: string;
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      '/api/leads',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menyimpan prospek.'
    );
    setDashboardData(data);
  };

  const handleDiscoverLeads = async (payload: {
    generatorType: LeadCategory;
    criteria: LeadSearchCriteria;
  }): Promise<{ searchRecord: LeadSearchRecord; dashboard: DashboardSummary }> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      searchRecord: LeadSearchRecord;
      dashboard: DashboardSummary;
    }>(
      '/api/leads/discover',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal melakukan pencarian prospek.'
    );
    if (!data || !data.searchRecord || !data.dashboard) {
      throw new Error(
        'Respons pencarian prospek dari server tidak lengkap. Silakan coba kembali.'
      );
    }
    setDashboardData(data.dashboard);
    return data;
  };

  const handleDeleteSearch = async (id: string) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/leads/searches/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menghapus riwayat pencarian.'
    );
    setDashboardData(data);
  };

  const handleSaveCandidateToLead = async (
    candidate: DiscoveredLeadCandidate,
    generatorType: LeadCategory
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const priority: LeadPriority =
      candidate.leadScore.totalScore >= 75
        ? 'Tinggi'
        : candidate.leadScore.totalScore >= 50
          ? 'Sedang'
          : 'Rendah';

    const sourceLabel =
      generatorType === 'training'
        ? 'Generator Prospek Pelatihan'
        : generatorType === 'consultation'
          ? 'Generator Prospek Konsultasi'
          : 'Pipeline Kemitraan Strategis';

    const hasVerifiedPublicContact = Boolean(
      candidate.publicContact &&
        candidate.publicContact !== 'Tidak tersedia secara publik'
    );

    const data = await apiFetchJson<DashboardSummary>(
      '/api/leads',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          organization: candidate.organizationName,
          contactName: hasVerifiedPublicContact
            ? candidate.publicContact
            : 'Kanal Resmi Organisasi',
          contactVerificationSource: hasVerifiedPublicContact
            ? 'Publik Terverifikasi'
            : 'Belum Terverifikasi',
          category: generatorType,
          segment: generatorType === 'consultation' ? 'B2C' : 'B2B',
          leadSource: generatorType === 'partnership' ? 'Kemitraan' : 'Direct Outreach',
          partnerName:
            generatorType === 'partnership' ? candidate.organizationName : undefined,
          stage: 'Baru',
          priority,
          estimatedValue: 0,
          closingProbability: 10,
          notes: candidate.description,
          website: candidate.website,
          publicContact: candidate.publicContact,
          industry: candidate.industry,
          organizationType: candidate.organizationType,
          location: candidate.location,
          organizationSize: candidate.organizationSize,
          potentialNeeds: candidate.potentialNeeds,
          recommendedSolution: candidate.recommendedCuanzaSolution,
          sourceLabel,
          sourceUrl: candidate.sourceUrl,
          researchDate: candidate.researchDate,
          verificationStatus: candidate.verificationStatus,
          verifiedFacts: candidate.verifiedFacts,
          assumptions: candidate.assumptions,
          leadScore: candidate.leadScore,
          aiRecommendation: candidate.aiRecommendation,
        }),
      },
      'Gagal menyimpan kandidat ke CRM Prospek.'
    );
    setDashboardData(data);
  };

  const handleUpdateLead = async (id: string, payload: LeadUpdatePayload) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/leads/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal memperbarui prospek.'
    );
    setDashboardData(data);
  };

  const handleRecommendLead = async (id: string) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/leads/${encodeURIComponent(id)}/recommend`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal membuat rekomendasi AI untuk prospek.'
    );
    setDashboardData(data);
  };

  const handleApproveLeadDraft = async (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/leads/${encodeURIComponent(id)}/draft-approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ approvalStatus, ceoNote }),
      },
      'Gagal menyimpan persetujuan draf.'
    );
    setDashboardData(data);
  };

  const handleDeleteLead = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/leads/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menghapus prospek.'
    );
    setDashboardData(data);
  };

  const handleRecordFollowUp = async (
    leadId: string,
    payload: {
      resultSummary: string;
      nextFollowUpDate: string;
      outcome: FollowUpRecord['outcome'];
      nextStage?: PipelineStage;
      lostReason?: LostReason;
      lostReasonNotes?: string;
    }
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/leads/${encodeURIComponent(leadId)}/follow-up`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal mencatat hasil tindak lanjut.'
    );
    setDashboardData(data);
  };

  const handleRunSalesAssistant = async (leadId: string) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/leads/${encodeURIComponent(leadId)}/sales-assistant`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menjalankan Asisten Penjualan AI.'
    );
    setDashboardData(data);
  };

  const handleCreateProposal = async (payload: {
    leadId?: string;
    title: string;
    customerName: string;
    service: string;
    value: number;
    submissionDate: string;
    validUntil: string;
    status: ProposalStatus;
    notes: string;
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      '/api/proposals',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal mencatat proposal baru.'
    );
    setDashboardData(data);
  };

  const handleUpdateProposal = async (
    id: string,
    payload: {
      status?: ProposalStatus;
      value?: number;
      validUntil?: string;
      notes?: string;
      historyNote?: string;
    }
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/proposals/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal memperbarui proposal.'
    );
    setDashboardData(data);
  };

  const handleAddProposalAttachment = async (
    proposalId: string,
    payload: {
      name: string;
      externalUrl?: string;
      mimeType?: string;
      contentBase64?: string;
      note?: string;
    }
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/proposals/${encodeURIComponent(proposalId)}/attachments`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menambahkan lampiran proposal.'
    );
    setDashboardData(data);
  };

  const handleDeleteProposal = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/proposals/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menghapus proposal.'
    );
    setDashboardData(data);
  };

  const handleAnalyzeLostDeals = async () => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      '/api/crm/lost-deals/analyze',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menjalankan analisis periodik deal gagal.'
    );
    setDashboardData(data);
  };

  const handleCreateTask = async (payload: {
    title: string;
    module: string;
    dueDate: string;
    priority: PriorityTask['priority'];
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      '/api/tasks',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menyimpan tugas.'
    );
    setDashboardData(data);
  };

  const handleToggleTask = async (id: string, completed: boolean) => {
    if (!authToken) return;
    try {
      const data = await apiFetchJson<DashboardSummary>(
        `/api/tasks/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ completed }),
        },
        'Gagal memperbarui status tugas.'
      );
      setDashboardData(data);
    } catch {
      // ignore transient error
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!authToken) return;
    try {
      const data = await apiFetchJson<DashboardSummary>(
        `/api/tasks/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        },
        'Gagal menghapus tugas.'
      );
      setDashboardData(data);
    } catch {
      // ignore transient error
    }
  };

  const handleGenerateStrategy = async (payload: {
    mode: StrategyMode;
    prompt: string;
    focusSegment: string;
  }): Promise<StrategyBriefRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      brief: StrategyBriefRecord;
    }>(
      '/api/ai/cmo-strategy',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menjalankan analisis CMO.'
    );
    setDashboardData(data.dashboard);
    return data.brief;
  };

  const handleUpdateStrategyApproval = async (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/ai/cmo-strategy/${encodeURIComponent(id)}/approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ approvalStatus, ceoNote }),
      },
      'Gagal memperbarui persetujuan strategi.'
    );
    setDashboardData(data);
  };

  const handleDeleteBrief = async (id: string) => {
    if (!authToken) return;
    try {
      const data = await apiFetchJson<DashboardSummary>(
        `/api/ai/cmo-strategy/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        },
        'Gagal menghapus ringkasan strategi.'
      );
      setDashboardData(data);
    } catch {
      // ignore transient error
    }
  };

  const handleGenerateReport = async (payload: {
    domain: CmoDomainId;
    query: string;
    focusArea: string;
    useSearchGrounding: boolean;
  }): Promise<CmoReportRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      report: CmoReportRecord;
    }>(
      '/api/ai/cmo-report',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menghasilkan laporan CMO.'
    );
    setDashboardData(data.dashboard);
    return data.report;
  };

  const handleUpdateReportApproval = async (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/ai/cmo-report/${encodeURIComponent(id)}/approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ approvalStatus, ceoNote }),
      },
      'Gagal memperbarui persetujuan laporan.'
    );
    setDashboardData(data);
  };

  const handleDeleteReport = async (id: string) => {
    if (!authToken) return;
    try {
      const data = await apiFetchJson<DashboardSummary>(
        `/api/ai/cmo-report/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        },
        'Gagal menghapus laporan.'
      );
      setDashboardData(data);
    } catch {
      // ignore transient error
    }
  };

  const handleCreateCampaign = async (payload: {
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
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      '/api/campaigns',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal membuat kampanye.'
    );
    setDashboardData(data);
  };

  const handleUpdateCampaign = async (
    id: string,
    payload: Partial<CampaignRecord>
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/campaigns/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal memperbarui kampanye.'
    );
    setDashboardData(data);
  };

  const handleDeleteCampaign = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/campaigns/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menghapus kampanye.'
    );
    setDashboardData(data);
  };

  const handleAskBi = async (
    question: string,
    filters: BiFilterState
  ): Promise<BiInsightRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      insight: BiInsightRecord;
    }>(
      '/api/bi/ask',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ question, filters }),
      },
      'Gagal menjalankan analisis BI Gemini.'
    );
    setDashboardData(data.dashboard);
    return data.insight;
  };

  const handleDeleteBiInsight = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/bi/insights/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menghapus insight BI.'
    );
    setDashboardData(data);
  };

  const handleGenerateManagementReport = async (payload: {
    reportType: 'Bulanan' | 'Kuartalan';
    title?: string;
    filters: BiFilterState;
    includeAiSummary: boolean;
  }): Promise<ManagementReportRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      report: ManagementReportRecord;
    }>(
      '/api/bi/reports',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menyusun laporan manajemen.'
    );
    setDashboardData(data.dashboard);
    return data.report;
  };

  const handleApproveManagementReport = async (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/bi/reports/${encodeURIComponent(id)}/approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ approvalStatus, ceoNote }),
      },
      'Gagal memperbarui persetujuan laporan manajemen.'
    );
    setDashboardData(data);
  };

  const handleDeleteManagementReport = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/bi/reports/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
      'Gagal menghapus laporan manajemen.'
    );
    setDashboardData(data);
  };

  const handleGenerateMarketingBrief = async (payload: {
    existingCampaignId?: string;
    campaignName: string;
    goalInput: string;
    targetSegment: CustomerSegment | 'Keduanya';
    productService: string;
    budgetHint: string;
    preferredPlatforms: SocialPlatform[];
  }): Promise<MarketingBriefRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      brief: MarketingBriefRecord;
    }>(
      '/api/social-workflow/briefs/generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal membuat Marketing Brief dengan Gemini.'
    );
    setDashboardData(data.dashboard);
    return data.brief;
  };

  const handleCreateManualBrief = async (
    payload: Record<string, unknown>
  ): Promise<MarketingBriefRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      brief: MarketingBriefRecord;
    }>(
      '/api/social-workflow/briefs',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menyimpan Marketing Brief manual.'
    );
    setDashboardData(data.dashboard);
    return data.brief;
  };

  const handleDeleteMarketingBrief = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/social-workflow/briefs/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      },
      'Gagal menghapus Marketing Brief.'
    );
    setDashboardData(data);
  };

  const handleImportSocialDrafts = async (payload: {
    importSource: 'JSON' | 'Markdown' | 'Manual';
    items: Array<Record<string, unknown>>;
    initialStatus?: 'Draf' | 'Diajukan Persetujuan';
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{ dashboard: DashboardSummary }>(
      '/api/social-workflow/drafts/import',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal mengimpor draf konten.'
    );
    setDashboardData(data.dashboard);
  };

  const handleGenerateViaClaudeApi = async (payload: {
    briefId: string;
    platform: SocialPlatform;
    format: SocialContentFormat;
    count: number;
    startDate?: string;
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{ dashboard: DashboardSummary }>(
      '/api/social-workflow/claude-generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menghasilkan draf via Claude API.'
    );
    setDashboardData(data.dashboard);
  };

  const handleEditSocialDraft = async (
    id: string,
    payload: Record<string, unknown>
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/social-workflow/drafts/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal memperbarui draf konten.'
    );
    setDashboardData(data);
  };

  const handleUpdateSocialDraftStatus = async (
    id: string,
    status: SocialContentStatus,
    ceoNote: string
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/social-workflow/drafts/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status, ceoNote }),
      },
      'Gagal memperbarui status konten.'
    );
    setDashboardData(data);
  };

  const handleDeleteSocialDraft = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/social-workflow/drafts/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      },
      'Gagal menghapus draf konten.'
    );
    setDashboardData(data);
  };

  const handleImportSocialPerformance = async (
    rows: Array<Record<string, unknown>>
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{ dashboard: DashboardSummary }>(
      '/api/social-workflow/performance',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ rows }),
      },
      'Gagal mengimpor metrik performa sosial.'
    );
    setDashboardData(data.dashboard);
  };

  const handleDeleteSocialPerformance = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/social-workflow/performance/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      },
      'Gagal menghapus data performa sosial.'
    );
    setDashboardData(data);
  };

  const handleRunGeminiSocialFeedback = async (
    campaignId: string | 'ALL'
  ): Promise<GeminiSocialFeedbackRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      feedback: GeminiSocialFeedbackRecord;
    }>(
      '/api/social-workflow/feedback',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ campaignId }),
      },
      'Gagal menjalankan evaluasi Gemini.'
    );
    setDashboardData(data.dashboard);
    return data.feedback;
  };

  const handleDeleteGeminiSocialFeedback = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/social-workflow/feedback/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      },
      'Gagal menghapus evaluasi Gemini.'
    );
    setDashboardData(data);
  };

  const handleGenerateExecutiveReview = async (payload: {
    cadence: ExecutiveReportCadence;
    periodStart: string;
    periodEnd: string;
    includeAi: boolean;
  }): Promise<ExecutiveReviewRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      review: ExecutiveReviewRecord;
    }>(
      '/api/executive/reviews',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal membuat laporan Tinjauan CMO.'
    );
    setDashboardData(data.dashboard);
    return data.review;
  };

  const handleApproveExecutiveReview = async (
    id: string,
    approvalStatus: CeoApprovalStatus,
    ceoNote: string
  ) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      `/api/executive/reviews/${encodeURIComponent(id)}/approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ approvalStatus, ceoNote }),
      },
      'Gagal memperbarui persetujuan laporan.'
    );
    setDashboardData(data);
  };

  const handleDeleteExecutiveReview = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/executive/reviews/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      },
      'Gagal menghapus laporan Tinjauan CMO.'
    );
    setDashboardData(data);
  };

  const handleAskCeoAssistant = async (
    question: string
  ): Promise<CeoAssistantRecord> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<{
      dashboard: DashboardSummary;
      record: CeoAssistantRecord;
    }>(
      '/api/executive/assistant',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ question }),
      },
      'Gagal bertanya ke Asisten CEO AI.'
    );
    setDashboardData(data.dashboard);
    return data.record;
  };

  const handleDeleteCeoAssistant = async (id: string) => {
    if (!authToken) return;
    const data = await apiFetchJson<DashboardSummary>(
      `/api/executive/assistant/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      },
      'Gagal menghapus riwayat Asisten CEO.'
    );
    setDashboardData(data);
  };

  const handleResolvePriorityItem = async (payload: {
    itemKey: string;
    completed: boolean;
    ceoNote: string;
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      '/api/executive/priority-center',
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal menyimpan pembaruan prioritas CEO.'
    );
    setDashboardData(data);
  };

  const handleUpdateWeeklyAutomation = async (payload: {
    enabled?: boolean;
    hourLocal?: number;
  }) => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const data = await apiFetchJson<DashboardSummary>(
      '/api/executive/automation',
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      },
      'Gagal memperbarui konfigurasi otomasi.'
    );
    setDashboardData(data);
  };

  const handleRunWeeklyAutomationNow = async (): Promise<{
    status: 'success' | 'skipped' | 'error';
    message: string;
  }> => {
    if (!authToken) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    const res = await fetch('/api/executive/automation/run-now', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await parseApiJson<{
      dashboard?: DashboardSummary;
      status?: 'success' | 'skipped' | 'error';
      message?: string;
      error?: string;
    }>(res, 'Gagal menjalankan otomasi laporan mingguan.');
    if (data.dashboard) {
      setDashboardData(data.dashboard);
    }
    return {
      status: data.status ?? (res.ok ? 'success' : 'error'),
      message: data.message ?? data.error ?? 'Selesai.',
    };
  };

  if (booting || !authStatus) {
    return (
      <div className="min-h-screen bg-[#0A192F] flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-300">
          Memuat CUANZA CMO — Marketing Command Center...
        </p>
      </div>
    );
  }

  if (!authToken || !authStatus.authenticated || !authStatus.user) {
    return (
      <AuthGate
        requiresSetup={authStatus.requiresSetup}
        ownerEmail={authStatus.ownerEmail}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const domainMap: Partial<Record<ModuleId, CmoDomainId>> = {
    'market-intelligence': 'market_intelligence',
  };

  const leadGeneratorMap: Partial<Record<ModuleId, LeadCategory>> = {
    'training-lead-generator': 'training',
    'consultation-lead-generator': 'consultation',
    'partnership-pipeline': 'partnership',
  };

  const activeDomain = domainMap[activeModule];
  const activeGeneratorType = leadGeneratorMap[activeModule];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0A192F] flex">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeModule={activeModule}
          user={authStatus.user}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {dashboardError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
            >
              {dashboardError}
            </div>
          )}

          {activeModule === 'executive-dashboard' ? (
            <ExecutiveDashboard
              data={dashboardData}
              loading={loadingDashboard}
              geminiConfigured={authStatus.geminiConfigured}
              onOpenAddLead={() => setLeadModalOpen(true)}
              onOpenAddTask={() => setTaskModalOpen(true)}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onNavigateToModule={setActiveModule}
              onGenerateExecutiveReview={handleGenerateExecutiveReview}
              onApproveExecutiveReview={handleApproveExecutiveReview}
              onDeleteExecutiveReview={handleDeleteExecutiveReview}
              onAskCeoAssistant={handleAskCeoAssistant}
              onDeleteCeoAssistant={handleDeleteCeoAssistant}
              onResolvePriorityItem={handleResolvePriorityItem}
              onUpdateWeeklyAutomation={handleUpdateWeeklyAutomation}
              onRunWeeklyAutomationNow={handleRunWeeklyAutomationNow}
            />
          ) : activeModule === 'marketing-strategy' ? (
            <MarketingStrategyView
              dashboardData={dashboardData}
              geminiConfigured={authStatus.geminiConfigured}
              onGenerateStrategy={handleGenerateStrategy}
              onUpdateApproval={handleUpdateStrategyApproval}
              onDeleteBrief={handleDeleteBrief}
              onAddTaskFromAction={handleCreateTask}
            />
          ) : activeGeneratorType ? (
            <LeadGeneratorView
              generatorType={activeGeneratorType}
              dashboardData={dashboardData}
              geminiConfigured={authStatus.geminiConfigured}
              onDiscoverLeads={handleDiscoverLeads}
              onDeleteSearch={handleDeleteSearch}
              onSaveCandidateToLead={handleSaveCandidateToLead}
              onOpenAddLead={() => setLeadModalOpen(true)}
            />
          ) : activeModule === 'marketing-performance' ? (
            <MarketingPerformanceBiView
              dashboardData={dashboardData}
              geminiConfigured={authStatus.geminiConfigured}
              onCreateCampaign={handleCreateCampaign}
              onUpdateCampaign={handleUpdateCampaign}
              onDeleteCampaign={handleDeleteCampaign}
              onAskBi={handleAskBi}
              onDeleteBiInsight={handleDeleteBiInsight}
              onGenerateManagementReport={handleGenerateManagementReport}
              onApproveManagementReport={handleApproveManagementReport}
              onDeleteManagementReport={handleDeleteManagementReport}
            />
          ) : activeDomain ? (
            <CmoDomainWorkspace
              domain={activeDomain}
              dashboardData={dashboardData}
              geminiConfigured={authStatus.geminiConfigured}
              onGenerateReport={handleGenerateReport}
              onUpdateReportApproval={handleUpdateReportApproval}
              onDeleteReport={handleDeleteReport}
              onCreateLead={handleCreateLead}
              onOpenAddLead={() => setLeadModalOpen(true)}
            />
          ) : activeModule === 'sales-pipeline-crm' ? (
            <SalesPipelineCrmView
              dashboardData={dashboardData}
              geminiConfigured={authStatus.geminiConfigured}
              authToken={authToken}
              onOpenAddLead={() => setLeadModalOpen(true)}
              onUpdateLead={handleUpdateLead}
              onRecordFollowUp={handleRecordFollowUp}
              onRunSalesAssistant={handleRunSalesAssistant}
              onRecommendLead={handleRecommendLead}
              onApproveLeadDraft={handleApproveLeadDraft}
              onDeleteLead={handleDeleteLead}
              onCreateProposal={handleCreateProposal}
              onUpdateProposal={handleUpdateProposal}
              onAddProposalAttachment={handleAddProposalAttachment}
              onDeleteProposal={handleDeleteProposal}
              onAnalyzeLostDeals={handleAnalyzeLostDeals}
            />
          ) : activeModule === 'social-content-workflow' ? (
            <SocialWorkflowView
              dashboardData={dashboardData}
              geminiConfigured={authStatus.geminiConfigured}
              anthropicConfigured={authStatus.anthropicConfigured}
              onGenerateBrief={handleGenerateMarketingBrief}
              onCreateManualBrief={handleCreateManualBrief}
              onDeleteBrief={handleDeleteMarketingBrief}
              onImportDrafts={handleImportSocialDrafts}
              onGenerateViaClaudeApi={handleGenerateViaClaudeApi}
              onEditDraft={handleEditSocialDraft}
              onUpdateDraftStatus={handleUpdateSocialDraftStatus}
              onDeleteDraft={handleDeleteSocialDraft}
              onImportPerformance={handleImportSocialPerformance}
              onDeletePerformance={handleDeleteSocialPerformance}
              onRunGeminiFeedback={handleRunGeminiSocialFeedback}
              onDeleteFeedback={handleDeleteGeminiSocialFeedback}
            />
          ) : activeModule === 'cmo-reports' ? (
            <CmoReportsHubView
              dashboardData={dashboardData}
              onUpdateStrategyApproval={handleUpdateStrategyApproval}
              onUpdateReportApproval={handleUpdateReportApproval}
            />
          ) : activeModule === 'settings' ? (
            <SettingsView
              user={authStatus.user}
              authToken={authToken}
              geminiConfigured={authStatus.geminiConfigured}
              anthropicConfigured={authStatus.anthropicConfigured}
            />
          ) : (
            <ModuleEmptyState
              moduleId="knowledge-base"
              onBackToDashboard={() => setActiveModule('executive-dashboard')}
              onOpenAddLead={() => setLeadModalOpen(true)}
            />
          )}
        </main>
      </div>

      <AddLeadModal
        open={leadModalOpen}
        campaigns={dashboardData?.campaigns ?? []}
        onClose={() => setLeadModalOpen(false)}
        onSubmit={handleCreateLead}
      />

      <AddTaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleCreateTask}
      />
    </div>
  );
}
