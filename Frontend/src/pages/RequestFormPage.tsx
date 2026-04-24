import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { apiUrl } from '../config';
import '../index.css';

type Mode = 'new-request' | 'sa-checklist' | 'history';
type RiskLevel = 'Low' | 'Med' | 'High';
type YesNo = 'Y' | 'N' | null;
type RequestStatus =
  | 'Draft'
  | 'Pending'
  | 'Approved'
  | 'Deployed'
  | 'SA Review'
  | 'Tech Lead Review'
  | 'PM Review'
  | 'Dev Deploy'
  | 'SA Recheck'
  | 'Completed'
  | 'Rejected';

type RequestDetail = {
  id: number;
  name: string;
  module: string;
  environment: string;
  status: RequestStatus;
  requested_by: string;
  requested_date: string;
};

type AuditItem = {
  id: number;
  action: string;
  actor: string | null;
  actor_name?: string;
  action_at: string;
  requested_at: string | null;
  completed_at: string | null;
  assigned_to: string | null;
  assigned_to_name?: string;
  action_status: string | null;
  comment: string | null;
  description: string | null;
  from_status: string | null;
  to_status: string | null;
};

type FormState = {
  requestId: string;
  status: RequestStatus;
  requestName: string;
  systemModule: string;
  versionNo: string;
  environment: Array<'Dev' | 'UAT' | 'Prod'>;
  deployType: 'Hotfix' | 'Minor' | 'Major';
  impactCode: boolean;
  impactDatabase: boolean;
  impactReport: boolean;
  impactIntegration: boolean;
  description: string;
  dbImpact: YesNo;
  tableFieldChange: YesNo;
  oldDataCompatible: YesNo;
  logicImpact: YesNo;
  fallbackLogic: YesNo;
  reportTested: YesNo;
  testNewData: boolean;
  testOldData: boolean;
  regression: boolean;
  riskLevel: RiskLevel;
  rollbackPlan: string;
  approveTechLead: boolean;
  approvePm: boolean;
  saSubmitBy: string;
  devSubmitBy: string;
  saDbImpact: YesNo;
  saOldDataCompatible: YesNo;
  saLogicImpact: YesNo;
  saFallbackLogic: YesNo;
  saReportTested: YesNo;
  saTestNewData: boolean | null;
  saTestOldData: boolean | null;
  saRegression: boolean | null;
};

type UserOption = {
  id: string;
  name: string;
  search_name: string | null;
  email: string;
  role: string;
};

const criticalCheckGroups = [
  {
    title: '3.1 DB Impact (ผลกระทบต่อฐานข้อมูล)',
    items: [
      { label: 'DB changed? (มีการเปลี่ยนแปลงฐานข้อมูลหรือไม่?)', devKey: 'dbImpact', saKey: 'saDbImpact' },
      { label: 'Table / Field changed? (ตาราง / ฟิลด์ มีการเปลี่ยนแปลงหรือไม่?)', devKey: 'tableFieldChange', saKey: 'saDbImpact' },
      { label: 'Old data still compatible? (ข้อมูลเดิมยังสามารถใช้งานร่วมกันได้หรือไม่?)', devKey: 'oldDataCompatible', saKey: 'saOldDataCompatible' },
    ],
  },
  {
    title: '3.2 Logic Impact (ผลกระทบต่อ Logic)',
    items: [
      { label: 'Logic impact? (มีผลกระทบต่อ Logic หรือไม่?)', devKey: 'logicImpact', saKey: 'saLogicImpact' },
      { label: 'Fallback logic prepared? (มีการเตรียม Fallback logic ไว้หรือไม่?)', devKey: 'fallbackLogic', saKey: 'saFallbackLogic' },
    ],
  },
  {
    title: '3.3 Report (รายงาน)',
    items: [
      { label: 'Report tested with old data? (ได้ทดสอบรายงานกับข้อมูลเดิมหรือไม่?)', devKey: 'reportTested', saKey: 'saReportTested' },
    ],
  },
] as const;

const testingReviewItems = [
  { label: 'Test with new data (ทดสอบด้วยข้อมูลใหม่)', devKey: 'testNewData', saKey: 'saTestNewData' },
  { label: 'Test with old data (ทดสอบด้วยข้อมูลเดิม)', devKey: 'testOldData', saKey: 'saTestOldData' },
  { label: 'Regression flow tested (ทดสอบ Regression flow แล้ว)', devKey: 'regression', saKey: 'saRegression' },
] as const;

const initialState: FormState = {
  requestId: '--',
  status: 'Draft',
  requestName: '',
  systemModule: '',
  versionNo: '',
  environment: ['Dev'],
  deployType: 'Hotfix',
  impactCode: false,
  impactDatabase: false,
  impactReport: false,
  impactIntegration: false,
  description: '',
  dbImpact: 'N',
  tableFieldChange: 'N',
  oldDataCompatible: 'N',
  logicImpact: 'N',
  fallbackLogic: 'N',
  reportTested: 'N',
  testNewData: false,
  testOldData: false,
  regression: false,
  riskLevel: 'Low',
  rollbackPlan: '',
  approveTechLead: true,
  approvePm: true,
  saSubmitBy: '',
  devSubmitBy: '',
  saDbImpact: 'N',
  saOldDataCompatible: 'N',
  saLogicImpact: 'N',
  saFallbackLogic: 'N',
  saReportTested: 'N',
  saTestNewData: null,
  saTestOldData: null,
  saRegression: null,
};

export default function RequestFormPage() {
  const { authFetch, user } = useAuth();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<Mode>('new-request');
  const [form, setForm] = useState<FormState>(initialState);
  const [submitState, setSubmitState] = useState<{ saving: boolean; message: string; isError: boolean }>({
    saving: false,
    message: '',
    isError: false,
  });
  const [requestDetail, setRequestDetail] = useState<RequestDetail | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [auditItems, setAuditItems] = useState<AuditItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [allUsers, setAllUsers] = useState<UserOption[]>([]);
  const [saCandidates, setSaCandidates] = useState<UserOption[]>([]);
  const [saSearch, setSaSearch] = useState('');
  const [saOpen, setSaOpen] = useState(false);
  const [saActiveIndex, setSaActiveIndex] = useState(0);
  const saComboRef = useRef<HTMLDivElement | null>(null);
  const saAutoNavRequestRef = useRef<string>('');
  const role = String(user?.role || '');
  const isAdmin = role === 'Admin';
  const canCreateRequest = role === 'Dev' || role === 'Tech Lead' || isAdmin;
  const canSubmitSaChecklist = role === 'SA' || role === 'Tech Lead' || role === 'PM' || isAdmin;

  const allowedModes = useMemo<Mode[]>(() => {
    if (isAdmin) return ['new-request', 'sa-checklist', 'history'];
    if (role === 'Dev') return ['new-request', 'sa-checklist', 'history'];
    if (role === 'Tech Lead') return ['new-request', 'sa-checklist', 'history'];
    if (role === 'SA') return ['new-request', 'sa-checklist', 'history'];
    if (role === 'PM') return ['sa-checklist', 'history'];
    return ['history'];
  }, [role, isAdmin]);

  const permissionSummary = useMemo(() => {
    if (isAdmin) {
      return 'Admin override: full setup access across request, SA checklist, and history (สิทธิ์เต็มทุกส่วนของฟอร์ม).';
    }
    if (role === 'Dev') {
      return 'Can create new requests and view history (สร้างคำขอใหม่และดูประวัติได้).';
    }
    if (role === 'Tech Lead') {
      return 'Can create requests and submit SA checklist when assigned (สร้างคำขอและส่ง SA checklist ได้เมื่อถูกมอบหมาย).';
    }
    if (role === 'SA' || role === 'PM') {
      return 'Can submit SA checklist and view history (ส่ง SA checklist และดูประวัติได้).';
    }
    return 'Limited access based on assigned role (สิทธิ์จำกัดตามบทบาท).';
  }, [role, isAdmin]);

  const statusToneClass = useMemo(() => {
    switch (form.status) {
      case 'SA Review':
        return 'status-tone-sa-review';
      case 'Tech Lead Review':
        return 'status-tone-tech-review';
      case 'PM Review':
        return 'status-tone-pm-review';
      case 'SA Recheck':
        return 'status-tone-sa-recheck';
      case 'Pending':
        return 'status-tone-pending';
      case 'Approved':
        return 'status-tone-approved';
      case 'Completed':
        return 'status-tone-completed';
      case 'Rejected':
        return 'status-tone-rejected';
      case 'Dev Deploy':
      case 'Deployed':
        return 'status-tone-deploy';
      default:
        return 'status-tone-draft';
    }
  }, [form.status]);

  const resolveMode = (nextMode: Mode): Mode => {
    const saTabReady = hasValidRequestId;
    const isSaModeUnavailable = nextMode === 'sa-checklist' && !saTabReady;

    if (allowedModes.includes(nextMode) && !isSaModeUnavailable) {
      return nextMode;
    }

    if (!saTabReady && allowedModes.includes('new-request')) {
      return 'new-request';
    }

    return allowedModes[0] || 'history';
  };

  const currentRequestId = Number(form.requestId);
  const normalizedStatus = String(form.status || '').trim();

  const isSaMode = mode === 'sa-checklist';
  const isHistoryMode = mode === 'history';
  const isSaReviewStage = normalizedStatus === 'SA Review';
  const isSaRecheckStage = normalizedStatus === 'SA Recheck';
  const isCompletedStatus = normalizedStatus === 'Completed';
  const isDevDeployStage = normalizedStatus === 'Dev Deploy' || normalizedStatus === 'Deployed';
  const hideFooterActions = isCompletedStatus || (!isSaMode && normalizedStatus === 'SA Recheck') || (isSaMode && !isSaReviewStage && !isSaRecheckStage);
  const hasValidRequestId = Number.isInteger(currentRequestId) && currentRequestId > 0;
  const isRequester = Boolean(user?.id && form.devSubmitBy && user.id === form.devSubmitBy);
  const isSaPendingLock = !isSaMode && hasValidRequestId && form.status === 'SA Review';
  const isAssignedSaActor = !form.saSubmitBy || form.saSubmitBy === user?.id;
  const isNonRequesterOnRequestTab = !isSaMode && hasValidRequestId && !isRequester && !isAdmin;
  const canPullBackForEdit = isSaPendingLock && (isRequester || isAdmin) && canCreateRequest;
  const canEditRequestTab = canCreateRequest && !isNonRequesterOnRequestTab && !isSaPendingLock;
  const canEditSaTab = canSubmitSaChecklist && isAssignedSaActor && !isCompletedStatus && (isSaReviewStage || isSaRecheckStage);
  const canShowSaTab = allowedModes.includes('sa-checklist') && hasValidRequestId;
  const requestTabLabel = canCreateRequest ? 'New Request (คำขอใหม่)' : 'Request (คำขอ)';

  const changeImpactCount = useMemo(
    () =>
      [form.impactCode, form.impactDatabase, form.impactReport, form.impactIntegration].filter(Boolean)
        .length,
    [form.impactCode, form.impactDatabase, form.impactReport, form.impactIntegration],
  );

  const setFlag = <T extends keyof FormState>(key: T, value: FormState[T]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const formatSaOption = (item: UserOption) => `${item.id} | ${item.search_name || item.name} | ${item.role}`;

  const selectedSaCandidate = useMemo(
    () => saCandidates.find((item) => item.id === form.saSubmitBy) || null,
    [saCandidates, form.saSubmitBy],
  );

  const filteredSaCandidates = useMemo(() => {
    const q = saSearch.trim().toLowerCase()
    if (!q) {
      return saCandidates
    }

    return saCandidates.filter((item) => {
      const text = `${item.id} ${item.name} ${item.search_name || ''} ${item.role}`.toLowerCase()
      return text.includes(q)
    })
  }, [saCandidates, saSearch]);

  const userDisplayById = useMemo(() => {
    const map = new Map<string, string>();

    if (user?.id) {
      map.set(user.id, user.name || user.id);
    }

    for (const item of allUsers) {
      map.set(item.id, item.search_name || item.name || item.id);
    }

    return map;
  }, [allUsers, user?.id, user?.name]);

  const submittedByDisplay = useMemo(() => {
    if (!form.devSubmitBy) {
      return '';
    }

    const name = userDisplayById.get(form.devSubmitBy);
    return name ? `${form.devSubmitBy} | ${name}` : form.devSubmitBy;
  }, [form.devSubmitBy, userDisplayById]);

  useEffect(() => {
    if (selectedSaCandidate && !saOpen) {
      setSaSearch(formatSaOption(selectedSaCandidate));
      return;
    }

    if (!selectedSaCandidate && !saOpen) {
      setSaSearch('');
    }
  }, [selectedSaCandidate, saOpen]);

  useEffect(() => {
    setSaActiveIndex(0);
  }, [saSearch, saOpen]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!saComboRef.current?.contains(event.target as Node)) {
        setSaOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  const pickSaCandidate = (item: UserOption) => {
    setFlag('saSubmitBy', item.id);
    setSaSearch(formatSaOption(item));
    setSaOpen(false);
  };

  const clearSaCandidate = () => {
    setFlag('saSubmitBy', '');
    setSaSearch('');
    setSaActiveIndex(0);
    setSaOpen(true);
  };

  const handleSaKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!saOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setSaOpen(true);
      return;
    }

    if (!saOpen) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSaActiveIndex((prev) => Math.min(prev + 1, Math.max(filteredSaCandidates.length - 1, 0)));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSaActiveIndex((prev) => Math.max(prev - 1, 0));
      return;
    }

    if (event.key === 'Enter' && filteredSaCandidates[saActiveIndex]) {
      event.preventDefault();
      pickSaCandidate(filteredSaCandidates[saActiveIndex]);
      return;
    }

    if (event.key === 'Escape') {
      setSaOpen(false);
    }
  };

  const toYesNo = (value: boolean | null | undefined): YesNo => {
    if (value === true) return 'Y';
    if (value === false) return 'N';
    return null;
  };

  const toPassFailNullable = (value: boolean | null | undefined): boolean | null => {
    if (value === true) return true;
    if (value === false) return false;
    return null;
  };

  const formatDateTime = (value: string | null | undefined): string => {
    if (!value) {
      return '-';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return '-';
    }

    return parsed.toLocaleString();
  };

  const formatActionBy = (audit: AuditItem): string => {
    if (audit.actor && audit.actor_name) {
      return `${audit.actor} | ${audit.actor_name}`;
    }
    return audit.actor || audit.actor_name || 'System/App';
  };

  const formatAssignedTo = (audit: AuditItem): string => {
    if (audit.assigned_to && audit.assigned_to_name) {
      return `${audit.assigned_to} | ${audit.assigned_to_name}`;
    }
    return audit.assigned_to || audit.assigned_to_name || '-';
  };

  const formatActionStatus = (audit: AuditItem): string => {
    if (audit.action_status) {
      return audit.action_status;
    }

    const actionLabel = audit.action.replaceAll('_', ' ');
    if (audit.to_status) {
      return `${actionLabel} (${audit.to_status})`;
    }
    return actionLabel;
  };

  useEffect(() => {
    const requestIdFromUrl = searchParams.get('requestId');
    const modeFromUrl = searchParams.get('mode');

    if (requestIdFromUrl) {
      setForm((prev) => ({ ...prev, requestId: requestIdFromUrl }));
    }

    if (modeFromUrl === 'history' || modeFromUrl === 'new-request' || modeFromUrl === 'sa-checklist') {
      setMode(resolveMode(modeFromUrl));
    } else {
      setMode((prev) => resolveMode(prev));
    }
  }, [searchParams, role]);

  useEffect(() => {
    setMode((prev) => resolveMode(prev));
  }, [allowedModes]);

  useEffect(() => {
    if (role !== 'SA') {
      return;
    }

    const requestKey = String(form.requestId || '');
    if (!hasValidRequestId) {
      saAutoNavRequestRef.current = '';
      return;
    }

    if (
      mode === 'new-request'
      && canShowSaTab
      && saAutoNavRequestRef.current !== requestKey
    ) {
      saAutoNavRequestRef.current = requestKey;
      setMode('sa-checklist');
    }
  }, [role, hasValidRequestId, mode, canShowSaTab, form.requestId]);

  useEffect(() => {
    if (!user?.id) {
      return;
    }

    setForm((prev) => ({
      ...prev,
      devSubmitBy:
        (role === 'Dev' || role === 'Tech Lead') && (!Number.isInteger(Number(prev.requestId)) || Number(prev.requestId) <= 0)
          ? user.id
          : prev.devSubmitBy,
      saSubmitBy:
        role === 'SA' && (!Number.isInteger(Number(prev.requestId)) || Number(prev.requestId) <= 0) && !prev.saSubmitBy
          ? user.id
          : prev.saSubmitBy,
    }));
  }, [user?.id, role]);

  useEffect(() => {
    const run = async () => {
      try {
        const params = new URLSearchParams({ limit: '300' });
        const response = await authFetch(apiUrl(`/api/users?${params.toString()}`));
        const result = await response.json();
        if (!response.ok || !result?.ok) {
          return;
        }

        const options: UserOption[] = result?.data || [];
        setAllUsers(options);
        setSaCandidates(options.filter((item) => item.role === 'SA' || item.role === 'Tech Lead' || item.role === 'PM'));
      } catch {
        setAllUsers([]);
        setSaCandidates([]);
      }
    };

    void run();
  }, [hasValidRequestId, form.saSubmitBy, canEditRequestTab]);

  useEffect(() => {
    if (!Number.isInteger(currentRequestId) || currentRequestId <= 0) {
      return;
    }

    const run = async () => {
      try {
        const response = await authFetch(apiUrl(`/api/deploy-requests/${currentRequestId}`));
        const result = await response.json();
        if (!response.ok || !result?.ok || !result?.data) {
          return;
        }

        const row = result.data;
        setForm((prev) => ({
          ...prev,
          requestId: String(row.id),
          status: row.status || prev.status,
          requestName: row.name || prev.requestName,
          systemModule: `${row.system || ''}, ${row.module || ''}`,
          versionNo: row.version_no || prev.versionNo,
          environment: String(row.environment || '')
            .split(',')
            .map((item: string) => item.trim())
            .filter(Boolean) as Array<'Dev' | 'UAT' | 'Prod'>,
          deployType: row.deployment_type || prev.deployType,
          impactCode: Array.isArray(row.change_impact) ? row.change_impact.includes('Code') : false,
          impactDatabase: Array.isArray(row.change_impact) ? row.change_impact.includes('DB') : false,
          impactReport: Array.isArray(row.change_impact) ? row.change_impact.includes('Report') : false,
          impactIntegration: Array.isArray(row.change_impact) ? row.change_impact.includes('Integration') : false,
          description: row.description || '',
          dbImpact: toYesNo(row.is_db_changed),
          tableFieldChange: toYesNo(row.db_default_handled),
          oldDataCompatible: toYesNo(row.old_data_compatible),
          logicImpact: toYesNo(row.logic_impact),
          fallbackLogic: toYesNo(row.has_fallback_logic),
          reportTested: toYesNo(row.report_tested_old_data),
          testNewData: Boolean(row.test_new_data),
          testOldData: Boolean(row.test_old_data),
          regression: Boolean(row.regression_tested),
          riskLevel: row.risk_level || prev.riskLevel,
          rollbackPlan: row.rollback_plan || '',
          devSubmitBy: row.requested_by || prev.devSubmitBy,
          saDbImpact: toYesNo(row.sa_is_db_changed),
          saOldDataCompatible: toYesNo(row.sa_old_data_compatible),
          saLogicImpact: toYesNo(row.sa_logic_impact),
          saFallbackLogic: toYesNo(row.sa_has_fallback_logic),
          saReportTested: toYesNo(row.sa_report_tested_old_data),
          saTestNewData: toPassFailNullable(row.sa_test_new_data),
          saTestOldData: toPassFailNullable(row.sa_test_old_data),
          saRegression: toPassFailNullable(row.sa_regression_tested),
          saSubmitBy: row.sa_review_by || prev.saSubmitBy,
        }));
      } catch {
        // Ignore fetch error in prefill and keep current local state.
      }
    };

    void run();
  }, [currentRequestId]);

  useEffect(() => {
    if (!isHistoryMode) {
      return;
    }

    if (!Number.isInteger(currentRequestId) || currentRequestId <= 0) {
      setRequestDetail(null);
      setAuditItems([]);
      setHistoryError('Save New Request first to view this request history.');
      return;
    }

    const run = async () => {
      setHistoryLoading(true);
      setHistoryError('');

      try {
        const response = await authFetch(apiUrl(`/api/deploy-requests/${currentRequestId}`));
        const result = await response.json();

        if (!response.ok || !result?.ok) {
          throw new Error(result?.message || 'Failed to load request history');
        }

        setRequestDetail(result?.data || null);
      } catch (error) {
        setHistoryError(error instanceof Error ? error.message : 'Unexpected error');
      } finally {
        setHistoryLoading(false);
      }
    };

    void run();
  }, [isHistoryMode, currentRequestId]);

  useEffect(() => {
    if (!isHistoryMode || !Number.isInteger(currentRequestId) || currentRequestId <= 0) {
      return;
    }

    const run = async () => {
      setAuditLoading(true);
      try {
        const response = await authFetch(apiUrl(`/api/deploy-requests/${currentRequestId}/audits`));
        const result = await response.json();

        if (!response.ok || !result?.ok) {
          throw new Error(result?.message || 'Failed to load audit logs');
        }

        setAuditItems(result?.data || []);
      } catch {
        setAuditItems([]);
      } finally {
        setAuditLoading(false);
      }
    };

    void run();
  }, [isHistoryMode, currentRequestId]);

  const buildChangeImpact = () => {
    const result: string[] = [];
    if (form.impactCode) result.push('Code');
    if (form.impactDatabase) result.push('DB');
    if (form.impactReport) result.push('Report');
    if (form.impactIntegration) result.push('Integration');
    return result;
  };

  const toggleEnvironment = (value: 'Dev' | 'UAT' | 'Prod') => {
    setForm((prev) => {
      const exists = prev.environment.includes(value)
      const next = exists
        ? prev.environment.filter((item) => item !== value)
        : [...prev.environment, value]

      return {
        ...prev,
        environment: next.length > 0 ? next : [value],
      }
    })
  }

  const persistDeployRequest = async (submit: boolean) => {
    const payload = {
      requestName: form.requestName,
      systemModule: form.systemModule,
      environment: form.environment,
      versionNo: form.versionNo,
      deployType: form.deployType,
      description: form.description,
      changeImpact: buildChangeImpact(),
      dbImpact: form.dbImpact,
      tableFieldChange: form.tableFieldChange,
      oldDataCompatible: form.oldDataCompatible,
      logicImpact: form.logicImpact,
      fallbackLogic: form.fallbackLogic,
      reportTested: form.reportTested,
      testNewData: form.testNewData,
      testOldData: form.testOldData,
      regression: form.regression,
      riskLevel: form.riskLevel,
      rollbackPlan: form.rollbackPlan,
      devSubmitBy: user?.id || form.devSubmitBy,
      saSubmitBy: form.saSubmitBy,
      submit,
      status: submit ? 'SA Review' : 'Draft',
    };

    const requestId = Number(form.requestId);
    const hasExistingRequest = Number.isInteger(requestId) && requestId > 0;
    const targetUrl = hasExistingRequest
      ? apiUrl(`/api/deploy-requests/${requestId}`)
      : apiUrl('/api/deploy-requests');
    const method = hasExistingRequest ? 'PATCH' : 'POST';

    const response = await authFetch(targetUrl, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok || !result?.ok) {
      throw new Error(result?.message || 'Save failed');
    }

    const savedId = String(result?.data?.id || form.requestId || '');
    setForm((prev) => ({
      ...prev,
      requestId: savedId || prev.requestId,
      status: result?.data?.status || prev.status,
    }));
    setSubmitState({
      saving: false,
      message: submit
        ? `Submitted to next step. Request ID: ${savedId}`
        : `Draft saved. Request ID: ${savedId}`,
      isError: false,
    });
  };

  const persistSaChecklist = async (submit: boolean) => {
    const requestId = Number(form.requestId);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      throw new Error('SA Checklist requires a valid Request ID. Save New Request first.');
    }

    const payload = {
      saDbImpact: form.saDbImpact,
      saOldDataCompatible: form.saOldDataCompatible,
      saLogicImpact: form.saLogicImpact,
      saFallbackLogic: form.saFallbackLogic,
      saReportTested: form.saReportTested,
      saTestNewData: form.saTestNewData,
      saTestOldData: form.saTestOldData,
      saRegression: form.saRegression,
      saSubmitBy: user?.id || form.saSubmitBy,
      submit,
      status: submit ? 'Tech Lead Review' : form.status,
    };

    const response = await authFetch(apiUrl(`/api/deploy-requests/${requestId}/sa-checklist`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok || !result?.ok) {
      throw new Error(result?.message || 'SA checklist save failed');
    }

    setForm((prev) => ({
      ...prev,
      status: result?.data?.status || prev.status,
    }));

    setSubmitState({
      saving: false,
      message: submit
        ? `SA checklist submitted. Request ID: ${requestId}`
        : `SA checklist draft saved. Request ID: ${requestId}`,
      isError: false,
    });
  };

  const submitSaRecheck = async () => {
    const requestId = Number(form.requestId);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      throw new Error('SA Recheck requires a valid Request ID.');
    }

    const response = await authFetch(apiUrl(`/api/deploy-requests/${requestId}/workflow-action`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sa_recheck_submit' }),
    });

    const result = await response.json();
    if (!response.ok || !result?.ok) {
      throw new Error(result?.message || 'SA recheck submit failed');
    }

    setForm((prev) => ({
      ...prev,
      status: result?.data?.status || prev.status,
    }));

    setSubmitState({
      saving: false,
      message: `SA recheck submitted. Request ID: ${requestId}`,
      isError: false,
    });
  };

  const submitDevDeployed = async () => {
    const requestId = Number(form.requestId);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      throw new Error('Dev deploy update requires a valid Request ID.');
    }

    const response = await authFetch(apiUrl(`/api/deploy-requests/${requestId}/workflow-action`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dev_deploy_submit' }),
    });

    const result = await response.json();
    if (!response.ok || !result?.ok) {
      throw new Error(result?.message || 'Dev deploy update failed');
    }

    setForm((prev) => ({
      ...prev,
      status: result?.data?.status || prev.status,
    }));

    setSubmitState({
      saving: false,
      message: `Marked as deployed. Request ID: ${requestId}`,
      isError: false,
    });
  };

  const pullBackToDraft = async () => {
    const requestId = Number(form.requestId);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      throw new Error('Pull back requires a valid Request ID.');
    }

    const response = await authFetch(apiUrl(`/api/deploy-requests/${requestId}/workflow-action`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dev_pullback_to_draft' }),
    });

    const result = await response.json();
    if (!response.ok || !result?.ok) {
      throw new Error(result?.message || 'Pull back failed');
    }

    setForm((prev) => ({
      ...prev,
      status: result?.data?.status || prev.status,
    }));

    setSubmitState({
      saving: false,
      message: `Pulled back to Draft for editing. Request ID: ${requestId}`,
      isError: false,
    });
  };

  const handleSubmit = async () => {
    if (!isSaMode && !canCreateRequest) {
      setSubmitState({
        saving: false,
        message: 'Only Dev and Tech Lead roles can create deploy requests (เฉพาะ Dev และ Tech Lead เท่านั้น).',
        isError: true,
      });
      return;
    }

    if (!isSaMode && !canEditRequestTab) {
      setSubmitState({
        saving: false,
        message: isSaPendingLock
          ? 'Request is pending SA Review (รอ SA Review). Pull back to Draft to edit again (ดึงกลับ Draft เพื่อแก้ไข).'
          : 'Only the original requester can edit/submit this request in Request tab (เฉพาะผู้ยื่นคำขอเดิมเท่านั้น).',
        isError: true,
      });
      return;
    }

    if (isSaMode && !canSubmitSaChecklist) {
      setSubmitState({
        saving: false,
        message: 'Only SA, Tech Lead, and PM roles can submit SA checklist (เฉพาะ SA, Tech Lead, PM เท่านั้น).',
        isError: true,
      });
      return;
    }

    if (isSaMode && !isSaReviewStage && !isSaRecheckStage) {
      setSubmitState({
        saving: false,
        message: `SA action is locked at current status: ${form.status} (ไม่สามารถทำรายการ SA ในสถานะนี้).`,
        isError: true,
      });
      return;
    }

    if (isSaMode && !canEditSaTab) {
      setSubmitState({
        saving: false,
        message: `Only assigned SA (${form.saSubmitBy || '-'}) can submit SA checklist (เฉพาะ SA ที่ถูกมอบหมาย).`,
        isError: true,
      });
      return;
    }

    const hasMainTesting = form.testNewData || form.testOldData || form.regression;
    const hasAllSaTestingDecisions =
      form.saTestNewData !== null &&
      form.saTestOldData !== null &&
      form.saRegression !== null;

    if (!isSaMode && !isDevDeployStage && !form.requestName.trim()) {
      setSubmitState({
        saving: false,
        message: 'Request Name is required before submit (ต้องระบุชื่อคำขอก่อน submit).',
        isError: true,
      });
      return;
    }

    if (!isSaMode && !isDevDeployStage && !form.saSubmitBy.trim()) {
      setSubmitState({
        saving: false,
        message: 'SA is required before submit (ต้องเลือก SA ก่อน submit).',
        isError: true,
      });
      return;
    }

    if (!isSaMode && !isDevDeployStage && !form.description.trim()) {
      setSubmitState({
        saving: false,
        message: 'Description is required before submit (ต้องกรอกรายละเอียดก่อน submit).',
        isError: true,
      });
      return;
    }

    if (!isSaMode && !isDevDeployStage && !form.rollbackPlan.trim()) {
      setSubmitState({
        saving: false,
        message: 'Rollback Plan is required before submit (ต้องกรอกแผน rollback ก่อน submit).',
        isError: true,
      });
      return;
    }

    if (!isSaMode && !isDevDeployStage && !hasMainTesting) {
      setSubmitState({
        saving: false,
        message: 'Section 4 การทดสอบ (TESTING): กรุณาเลือกอย่างน้อย 1 รายการก่อน submit.',
        isError: true,
      });
      return;
    }

    if (isSaMode && !isSaRecheckStage && !hasAllSaTestingDecisions) {
      setSubmitState({
        saving: false,
        message: 'Section 4 การทดสอบ (TESTING): SA ต้องเลือก Pass หรือ Fail ให้ครบทุกข้อ.',
        isError: true,
      });
      return;
    }

    setSubmitState({ saving: true, message: '', isError: false });
    try {
      if (isSaMode) {
        if (isSaRecheckStage) {
          await submitSaRecheck();
        } else {
          await persistSaChecklist(true);
        }
      } else {
        if (isDevDeployStage) {
          await submitDevDeployed();
        } else {
          await persistDeployRequest(true);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error';
      setSubmitState({ saving: false, message, isError: true });
    }
  };

  const handleSaveDraft = async () => {
    if (!isSaMode && !canCreateRequest) {
      setSubmitState({
        saving: false,
        message: 'Only Dev and Tech Lead roles can save request drafts (เฉพาะ Dev และ Tech Lead เท่านั้น).',
        isError: true,
      });
      return;
    }

    if (!isSaMode && !canEditRequestTab) {
      setSubmitState({
        saving: false,
        message: isSaPendingLock
          ? 'Request is pending SA Review (รอ SA Review). Pull back to Draft to edit again (ดึงกลับ Draft เพื่อแก้ไข).'
          : 'Only the original requester can save this request draft in Request tab (เฉพาะผู้ยื่นคำขอเดิมเท่านั้น).',
        isError: true,
      });
      return;
    }

    if (isSaMode && !canSubmitSaChecklist) {
      setSubmitState({
        saving: false,
        message: 'Only SA, Tech Lead, and PM roles can save SA checklist draft (เฉพาะ SA, Tech Lead, PM เท่านั้น).',
        isError: true,
      });
      return;
    }

    if (isSaMode && !isSaReviewStage) {
      setSubmitState({
        saving: false,
        message: `SA save is locked at current status: ${form.status} (ไม่สามารถบันทึก SA ในสถานะนี้).`,
        isError: true,
      });
      return;
    }

    if (isSaMode && !canEditSaTab) {
      setSubmitState({
        saving: false,
        message: `Only assigned SA (${form.saSubmitBy || '-'}) can save SA checklist draft (เฉพาะ SA ที่ถูกมอบหมาย).`,
        isError: true,
      });
      return;
    }

    setSubmitState({ saving: true, message: '', isError: false });
    try {
      if (isSaMode) {
        await persistSaChecklist(false);
      } else {
        await persistDeployRequest(false);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error';
      setSubmitState({ saving: false, message, isError: true });
    }
  };

  return (
    <>
      <p className="page-caption">Short Form (ฟอร์มย่อ)</p>
      <div className="role-perm-banner">
        <strong>Role (บทบาท): {role || 'Unknown (ไม่ทราบ)'}</strong>
        <span>{permissionSummary}</span>
        <div className={`status-popout ${statusToneClass}`}>
          <small>Current Status (สถานะปัจจุบัน)</small>
          <strong>{form.status || '-'}</strong>
        </div>
      </div>
      {isNonRequesterOnRequestTab ? (
        <p className="submit-msg info">Request tab is read-only (แก้ไขไม่ได้). Only requester {form.devSubmitBy} can edit this record (เฉพาะผู้ยื่นคำขอเดิม).</p>
      ) : null}
        <nav className="tabs" aria-label="Form mode">
          {allowedModes.includes('new-request') ? (
            <button className={mode === 'new-request' ? 'tab active' : 'tab'} onClick={() => setMode('new-request')}>
              {requestTabLabel}
            </button>
          ) : null}
          {canShowSaTab ? (
            <button className={mode === 'sa-checklist' ? 'tab active' : 'tab'} onClick={() => setMode('sa-checklist')}>
              SA Checklist (เช็กลิสต์ SA)
            </button>
          ) : null}
          {allowedModes.includes('history') ? (
            <button className={mode === 'history' ? 'tab active' : 'tab'} onClick={() => setMode('history')}>
              History (ประวัติ)
            </button>
          ) : null}
        </nav>

        {isHistoryMode ? (
          <section className="panel history-panel">
            <h2>History (ประวัติ)</h2>

            {historyLoading ? <p>Loading history... (กำลังโหลดประวัติ...)</p> : null}
            {historyError ? <p className="submit-msg error">{historyError}</p> : null}

            {!historyLoading && requestDetail ? (
              <div className="history-card on">
                <div>
                  <strong>#{requestDetail.id}</strong>
                  <span>{requestDetail.status}</span>
                </div>
                <p>{requestDetail.name}</p>
                <small>
                  {requestDetail.module} | {requestDetail.environment} | {requestDetail.requested_by}
                </small>
              </div>
            ) : null}

            <div className="audit-box">
              <h3>Audit Log (บันทึกการเปลี่ยนแปลง)</h3>
              {auditLoading ? <p>Loading audit log... (กำลังโหลดบันทึก...)</p> : null}
              {!auditLoading && auditItems.length === 0 ? <p>No audit entries yet (ยังไม่มีรายการ).</p> : null}
              {!auditLoading && auditItems.length > 0 ? (
                <div className="audit-table-wrap">
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Requested At</th>
                        <th>Action By</th>
                        <th>Assigned To</th>
                        <th>Actions / Status</th>
                        <th>Completed At</th>
                        <th>Comment</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditItems.map((audit) => (
                        <tr key={audit.id}>
                          <td>{formatDateTime(audit.requested_at || audit.action_at)}</td>
                          <td>{formatActionBy(audit)}</td>
                          <td>{formatAssignedTo(audit)}</td>
                          <td>{formatActionStatus(audit)}</td>
                          <td>{formatDateTime(audit.completed_at || audit.action_at)}</td>
                          <td>{audit.comment || '-'}</td>
                          <td>{audit.description || `Status: ${audit.from_status || '-'} -> ${audit.to_status || '-'}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </section>
        ) : (
          <>
            <section className="panel">
              <SectionTitle index={1} title="Basic Info (ข้อมูลพื้นฐาน)" />

              <label className="field">
                <span>Request ID (เลขที่คำขอ)</span>
                <input value={form.requestId} disabled />
              </label>

              <label className="field">
                <span>Status (สถานะ)</span>
                <input value={form.status} disabled />
              </label>

              <label className="field">
                <span>Request Name (ชื่อคำขอ)</span>
                <textarea
                  value={form.requestName}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(e) => setFlag('requestName', e.target.value)}
                />
              </label>

              <label className="field">
                <span>System / Module (ระบบ / โมดูล)</span>
                <input
                  placeholder="e.g. Inventory, Billing (เช่น Inventory, Billing)"
                  value={form.systemModule}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(e) => setFlag('systemModule', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Version No (เวอร์ชัน)</span>
                <input
                  placeholder="e.g. 1.0.0, v2.1 (เช่น 1.0.0, v2.1)"
                  value={form.versionNo}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(e) => setFlag('versionNo', e.target.value)}
                />
              </label>

              <div className="field-inline">
                <span>Environment (สภาพแวดล้อม)</span>
                <div className="chip-row">
                  {(['Dev', 'UAT', 'Prod'] as const).map((env) => (
                    <button
                      key={env}
                      className={form.environment.includes(env) ? `chip on env env-${env.toLowerCase()}` : `chip env env-${env.toLowerCase()}`}
                      disabled={isSaMode || !canEditRequestTab}
                      onClick={() => toggleEnvironment(env)}
                    >
                      {env}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-inline">
                <span>Type (ประเภท)</span>
                <div className="chip-row">
                  {(['Hotfix', 'Minor', 'Major'] as const).map((type) => (
                    <button
                      key={type}
                      className={form.deployType === type ? `chip on deploy type-${type.toLowerCase()}` : `chip deploy type-${type.toLowerCase()}`}
                      disabled={isSaMode || !canEditRequestTab}
                      onClick={() => setFlag('deployType', type)}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="panel">
              <SectionTitle index={2} title="Change Impact (ผลกระทบจากการเปลี่ยนแปลง)" />

              <div className="check-grid">
                <ToggleBox
                  label="Code Logic (ตรรกะโค้ด)"
                  checked={form.impactCode}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(checked) => setFlag('impactCode', checked)}
                />
                <ToggleBox
                  label="Database (ฐานข้อมูล)"
                  checked={form.impactDatabase}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(checked) => setFlag('impactDatabase', checked)}
                />
                <ToggleBox
                  label="Report (รายงาน)"
                  checked={form.impactReport}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(checked) => setFlag('impactReport', checked)}
                />
                <ToggleBox
                  label="Integration (การเชื่อมต่อระบบ)"
                  checked={form.impactIntegration}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(checked) => setFlag('impactIntegration', checked)}
                />
              </div>

              <p className="hint">Selected impacts (จำนวนผลกระทบที่เลือก): {changeImpactCount}</p>

              <label className="field">
                <span>Description (1-2 lines, required) (รายละเอียด 1-2 บรรทัด, จำเป็น)</span>
                <textarea
                  placeholder="Describe what is changing and why (อธิบายสิ่งที่เปลี่ยนและเหตุผล)"
                  value={form.description}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(e) => setFlag('description', e.target.value)}
                />
              </label>
            </section>

            <section className="panel">
              <SectionTitle index={3} title="Critical Check (การตรวจสอบที่สำคัญ)" notice="required (จำเป็น)" />
              <div className={isSaMode || !canEditRequestTab ? 'readonly-mask' : ''}>
                {criticalCheckGroups.map((group) => (
                  <div key={group.title}>
                    <p className="yn-group-title">{group.title}</p>
                    {group.items.map((item) => (
                      isSaMode ? (
                        <SaReviewYesNoRow
                          key={`${group.title}-${item.label}`}
                          label={item.label}
                          devValue={form[item.devKey] as YesNo}
                          saValue={form[item.saKey] as YesNo}
                          disabled={!canEditSaTab}
                          onPick={(value) => setFlag(item.saKey, value)}
                        />
                      ) : (
                        <YesNoRow
                          key={`${group.title}-${item.label}`}
                          label={item.label}
                          value={form[item.devKey] as YesNo}
                          disabled={!canEditRequestTab}
                          onPick={(value) => setFlag(item.devKey, value)}
                        />
                      )
                    ))}
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <SectionTitle index={4} title="Testing (การทดสอบ)" notice={isSaMode ? 'with SA result (พร้อมผลจาก SA)' : 'choose at least 1 (เลือกอย่างน้อย 1)'} />
              <div className={isSaMode || !canEditRequestTab ? 'readonly-mask' : ''}>
                {isSaMode ? (
                  testingReviewItems.map((item) => (
                    <SaReviewPassFailRow
                      key={item.label}
                      label={item.label}
                      devChecked={Boolean(form[item.devKey])}
                      saPassed={form[item.saKey] as boolean | null}
                      disabled={!canEditSaTab}
                      onPick={(passed) => setFlag(item.saKey, passed)}
                    />
                  ))
                ) : (
                  <>
                    <ToggleBox
                      label="Test with new data (ทดสอบด้วยข้อมูลใหม่)"
                      checked={form.testNewData}
                      disabled={!canEditRequestTab}
                      onChange={(checked) => setFlag('testNewData', checked)}
                    />
                    <ToggleBox
                      label="Test with old data (ทดสอบด้วยข้อมูลเดิม)"
                      checked={form.testOldData}
                      disabled={!canEditRequestTab}
                      onChange={(checked) => setFlag('testOldData', checked)}
                    />
                    <ToggleBox
                      label="Regression flow tested (ทดสอบ Regression flow แล้ว)"
                      checked={form.regression}
                      disabled={!canEditRequestTab}
                      onChange={(checked) => setFlag('regression', checked)}
                    />
                  </>
                )}
              </div>
            </section>

            <section className="panel">
              <SectionTitle index={5} title="Risk + Rollback (ความเสี่ยง + แผนย้อนกลับ)" />

              <div className="field-inline">
                <span>Risk Level (ระดับความเสี่ยง)</span>
                <div className="chip-row">
                  {(['Low', 'Med', 'High'] as const).map((risk) => (
                    <button
                      key={risk}
                      className={form.riskLevel === risk ? 'chip on risk' : 'chip risk'}
                      disabled={isSaMode || !canEditRequestTab}
                      onClick={() => setFlag('riskLevel', risk)}
                    >
                      {risk}
                    </button>
                  ))}
                </div>
              </div>

              <label className="field">
                <span>Rollback Plan (required, 1 line) (แผน Rollback, จำเป็น 1 บรรทัด)</span>
                <input
                  placeholder="e.g. Revert commit abc123, restore DB snapshot (เช่น revert commit, restore DB snapshot)"
                  value={form.rollbackPlan}
                  disabled={isSaMode || !canEditRequestTab}
                  onChange={(e) => setFlag('rollbackPlan', e.target.value)}
                />
              </label>
            </section>

            <section className="panel">
              <SectionTitle index={6} title="Approval (การอนุมัติ)" />

              <ToggleBox
                label="Tech Lead (หัวหน้าทีมเทคนิค)"
                checked={true}
                disabled
                onChange={(checked) => setFlag('approveTechLead', checked)}
              />
              <ToggleBox
                label="Project Manager (ผู้จัดการโครงการ)"
                checked={true}
                disabled
                onChange={(checked) => setFlag('approvePm', checked)}
              />
            </section>

            <footer className="panel footer-panel">
              <label className="field footer-field">
                <span>SA (ผู้ตรวจสอบระบบ)</span>
                <div className="login-select-wrap" ref={saComboRef}>
                  <input
                    className="login-select"
                    type="text"
                    role="combobox"
                    aria-expanded={saOpen}
                    aria-controls="sa-user-list"
                    placeholder="Search SA / Tech Lead / PM (ค้นหา SA / Tech Lead / PM)"
                    value={saSearch}
                    disabled={isSaMode || !canEditRequestTab || saCandidates.length === 0}
                    onFocus={() => setSaOpen(true)}
                    onChange={(e) => {
                      setSaSearch(e.target.value);
                      if (form.saSubmitBy) {
                        setFlag('saSubmitBy', '');
                      }
                      setSaOpen(true);
                    }}
                    onKeyDown={handleSaKeyDown}
                  />
                  {form.saSubmitBy && !(isSaMode || !canEditRequestTab || saCandidates.length === 0) ? (
                    <button
                      type="button"
                      className="login-select-clear"
                      aria-label="Clear SA selection (ล้างรายการ SA)"
                      title="Clear selection (ล้างรายการ)"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={clearSaCandidate}
                    >
                      x
                    </button>
                  ) : null}
                  <span className="login-select-caret" aria-hidden="true">▾</span>

                  {saOpen ? (
                    <div id="sa-user-list" className="login-combobox-list" role="listbox">
                      {filteredSaCandidates.length === 0 ? (
                        <div className="login-combobox-empty">No SA/Tech Lead/PM user (ไม่พบผู้ใช้).</div>
                      ) : (
                        filteredSaCandidates.map((item, index) => (
                          <button
                            key={item.id}
                            type="button"
                            className={index === saActiveIndex ? 'login-combobox-item active' : 'login-combobox-item'}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              pickSaCandidate(item);
                            }}
                          >
                            <span>{item.id} | {item.search_name || item.name}</span>
                            <small>{item.role}</small>
                          </button>
                        ))
                      )}
                    </div>
                  ) : null}
                </div>
              </label>

              <label className="field footer-field">
                <span>Submitted by (ผู้บันทึก/ผู้ส่ง)</span>
                <input
                  placeholder="Employee ID | Name (รหัสพนักงาน | ชื่อ)"
                  value={submittedByDisplay}
                  disabled
                  onChange={(e) => setFlag('devSubmitBy', e.target.value)}
                />
              </label>

              {submitState.message ? (
                <p className={submitState.isError ? 'submit-msg error' : 'submit-msg success'}>{submitState.message}</p>
              ) : null}

              {!hideFooterActions ? (
                <div className="footer-actions">
                  {canPullBackForEdit ? (
                    <button
                      className="submit-btn outline"
                      disabled={submitState.saving}
                      onClick={async () => {
                        setSubmitState({ saving: true, message: '', isError: false });
                        try {
                          await pullBackToDraft();
                        } catch (error) {
                          const message = error instanceof Error ? error.message : 'Unexpected error';
                          setSubmitState({ saving: false, message, isError: true });
                        }
                      }}
                    >
                      {submitState.saving ? 'Saving... (กำลังบันทึก...)' : 'Pull Back for Edit (ดึงกลับเพื่อแก้ไข)'}
                    </button>
                  ) : (
                    <>
                      <button className="submit-btn outline" disabled={submitState.saving || (isSaMode && !canEditSaTab)} onClick={handleSaveDraft}>
                        {submitState.saving ? 'Saving... (กำลังบันทึก...)' : 'Save (บันทึก)'}
                      </button>

                      <button className="submit-btn" disabled={submitState.saving || (isSaMode && !canEditSaTab)} onClick={handleSubmit}>
                        {submitState.saving
                          ? 'Saving... (กำลังบันทึก...)'
                          : isSaMode
                            ? (isSaRecheckStage ? 'SA Rechecked (SA ตรวจซ้ำแล้ว)' : 'Submit to Tech Lead Review (ส่งให้ Tech Lead ตรวจ)')
                            : (isDevDeployStage ? 'Deployed (นำขึ้นระบบแล้ว)' : 'Submit to SA Review (ส่งให้ SA ตรวจ)')}
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </footer>
          </>
        )}
    </>
  );
}

function SectionTitle({ index, title, notice }: { index: number; title: string; notice?: string }) {
  return (
    <div className="section-title">
      <span>{index}</span>
      <h2>{title}</h2>
      {notice ? <small>{notice}</small> : null}
    </div>
  );
}

function ToggleBox({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={disabled ? 'toggle-row disabled' : 'toggle-row'}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function YesNoRow({
  label,
  value,
  disabled,
  onPick,
}: {
  label: string;
  value: YesNo;
  disabled?: boolean;
  onPick: (value: YesNo) => void;
}) {
  return (
    <div className={disabled ? 'yn-row disabled' : 'yn-row'}>
      <p>{label}</p>
      <div>
        <button className={value === 'Y' ? 'yn yes on' : 'yn yes'} disabled={disabled} onClick={() => onPick('Y')}>
          Y
        </button>
        <button className={value === 'N' ? 'yn no on' : 'yn no'} disabled={disabled} onClick={() => onPick('N')}>
          N
        </button>
      </div>
    </div>
  );
}

function SaReviewYesNoRow({
  label,
  devValue,
  saValue,
  disabled,
  onPick,
}: {
  label: string;
  devValue: YesNo;
  saValue: YesNo;
  disabled?: boolean;
  onPick: (value: YesNo) => void;
}) {
  return (
    <div className={disabled ? 'review-row disabled' : 'review-row'}>
      <p>{label}</p>
      <span className={devValue === 'Y' ? 'review-badge yn-y' : 'review-badge yn-n'}>
        {devValue === 'Y' ? 'Y' : 'N'}
      </span>
      <div className="review-actions">
        <button className={saValue === 'Y' ? 'yn yes on' : 'yn yes'} disabled={disabled} onClick={() => onPick('Y')}>
          Pass
        </button>
        <button className={saValue === 'N' ? 'yn no on' : 'yn no'} disabled={disabled} onClick={() => onPick('N')}>
          Fail
        </button>
      </div>
    </div>
  );
}

function SaReviewPassFailRow({
  label,
  devChecked,
  saPassed,
  disabled,
  onPick,
}: {
  label: string;
  devChecked: boolean;
  saPassed: boolean | null;
  disabled?: boolean;
  onPick: (passed: boolean) => void;
}) {
  return (
    <div className={disabled ? 'review-row disabled' : 'review-row'}>
      <p>{label}</p>
      <span className={devChecked ? 'review-badge yn-y' : 'review-badge yn-n'}>{devChecked ? 'Y' : 'N'}</span>
      <div className="review-actions">
        <button className={saPassed === true ? 'yn yes on' : 'yn yes'} disabled={disabled} onClick={() => onPick(true)}>
          Pass
        </button>
        <button className={saPassed === false ? 'yn no on' : 'yn no'} disabled={disabled} onClick={() => onPick(false)}>
          Fail
        </button>
      </div>
    </div>
  );
}