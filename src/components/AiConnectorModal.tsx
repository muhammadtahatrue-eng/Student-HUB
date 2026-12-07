import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  KeyRound,
  Copy,
  Check,
  Plus,
  Trash2,
  Ban,
  Play,
  Database,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Terminal,
  ShieldAlert,
  ExternalLink,
  FileSearch,
  Globe
} from 'lucide-react';
import { StudentUser, SupabaseConfig } from '../types/index.ts';
import { getSupabaseInstance } from '../lib/supabaseClient.ts';

export interface ConnectorKeyRecord {
  id: string;
  name: string;
  key_prefix: string;
  owner_id: string | null;
  scopes: string[];
  rate_limit_per_minute: number;
  is_active: boolean;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ExtractionHealthData {
  schema_ready: boolean;
  schema_details: {
    notes_view_ready: boolean;
    connector_keys_table_ready: boolean;
  };
  total_public_notes: number;
  with_extracted_text: number;
  with_search_vector: number;
  fully_indexed: number;
  missing_extraction_count: number;
  missing_search_vector_count: number;
  missing_notes: Array<{
    id: string;
    title: string;
    course_code: string;
    subject: string;
    missing_extracted_text: boolean;
    missing_search_vector: boolean;
  }>;
  checked_at: string;
}

interface BackfillSummary {
  processed: number;
  updated: number;
  skipped: number;
  failed: number;
  remaining_missing: number;
  items: Array<{
    id: string;
    title: string;
    status: 'updated' | 'skipped' | 'failed';
    chars: number;
    source: string;
  }>;
}

interface AiConnectorPanelProps {
  user: StudentUser | null;
  supabaseConfig: SupabaseConfig;
  onRequestSignIn?: () => void;
}

type ConsoleTab = 'keys' | 'setup' | 'health';

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const AiConnectorPanel: React.FC<AiConnectorPanelProps> = ({
  user,
  supabaseConfig,
  onRequestSignIn
}) => {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('keys');
  const [connectorBaseUrl, setConnectorBaseUrl] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3000'
  );

  // API keys state
  const [keys, setKeys] = useState<ConnectorKeyRecord[]>([]);
  const [isLoadingKeys, setIsLoadingKeys] = useState(false);
  const [keysError, setKeysError] = useState<string | null>(null);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [newKeyRateLimit, setNewKeyRateLimit] = useState<number>(60);
  const [isCreatingKey, setIsCreatingKey] = useState(false);
  const [deletingKeyId, setDeletingKeyId] = useState<string | null>(null);

  // One-time newly created raw key reveal modal/banner
  const [createdRawKey, setCreatedRawKey] = useState<{
    rawKey: string;
    label: string;
    prefix: string;
  } | null>(null);

  // Copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live Tester state
  const [testQuery, setTestQuery] = useState('discrete structures');
  const [testSubject, setTestSubject] = useState('');
  const [testCourseCode, setTestCourseCode] = useState('');
  const [testDocType, setTestDocType] = useState('');
  const [testLimit, setTestLimit] = useState<number>(5);
  const [testApiKey, setTestApiKey] = useState('');
  const [isTestingSearch, setIsTestingSearch] = useState(false);
  const [testResponse, setTestResponse] = useState<{
    status: number;
    latencyMs: number;
    rateRemaining: string | null;
    rateLimit: string | null;
    body: unknown;
  } | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  // Extraction Health & Backfill state
  const [healthData, setHealthData] = useState<ExtractionHealthData | null>(null);
  const [isLoadingHealth, setIsLoadingHealth] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [isBackfilling, setIsBackfilling] = useState(false);
  const [backfillResult, setBackfillResult] = useState<BackfillSummary | null>(null);

  const isAuthenticated = Boolean(user && !user.isGuest && user.emailConfirmed);

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, [supabaseConfig]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const fetchKeys = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingKeys(true);
    setKeysError(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setKeysError('Active Supabase session unavailable. Please sign in again.');
        return;
      }
      const resp = await fetch('/api/connector/keys', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setKeysError('Connector API server requires restart/reload to serve /api/connector/keys.');
        return;
      }
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setKeysError(payload?.message || `Failed to load connector keys (HTTP ${resp.status}).`);
        return;
      }
      setKeys(Array.isArray(payload.keys) ? payload.keys : []);
      if (typeof payload.connector_base_url === 'string' && payload.connector_base_url.trim()) {
        setConnectorBaseUrl(payload.connector_base_url.trim().replace(/\/+$/, ''));
      }
    } catch (err: any) {
      setKeysError(err?.message || 'Network error while fetching API keys.');
    } finally {
      setIsLoadingKeys(false);
    }
  }, [getAccessToken, isAuthenticated]);

  const fetchExtractionHealth = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingHealth(true);
    setHealthError(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setHealthError('Active Supabase session unavailable. Please sign in again.');
        return;
      }
      const resp = await fetch('/api/connector/extraction-health', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setHealthError('Connector API server requires restart/reload to serve /api/connector/extraction-health.');
        return;
      }
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setHealthError(payload?.message || `Health check failed (HTTP ${resp.status}).`);
        return;
      }
      setHealthData(payload as ExtractionHealthData);
    } catch (err: any) {
      setHealthError(err?.message || 'Network error while checking extraction health.');
    } finally {
      setIsLoadingHealth(false);
    }
  }, [getAccessToken, isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchKeys();
      fetchExtractionHealth();
    }
  }, [isAuthenticated, fetchKeys, fetchExtractionHealth]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newKeyLabel.trim();
    if (label.length < 2) {
      setKeysError('Please enter a label of at least 2 characters (e.g. Claude MCP).');
      return;
    }

    setIsCreatingKey(true);
    setKeysError(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setKeysError('Active Supabase session unavailable. Please sign in again.');
        return;
      }
      const resp = await fetch('/api/connector/keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: label,
          rate_limit_per_minute: newKeyRateLimit
        })
      });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setKeysError(payload?.message || `Failed to create API key (HTTP ${resp.status}).`);
        return;
      }

      if (payload.key) {
        setKeys((prev) => [payload.key as ConnectorKeyRecord, ...prev]);
      }
      if (typeof payload.raw_key === 'string' && payload.raw_key) {
        setCreatedRawKey({
          rawKey: payload.raw_key,
          label,
          prefix: payload.key?.key_prefix || `${payload.raw_key.slice(0, 18)}...`
        });
        // Convenience for live tester during this session only
        setTestApiKey(payload.raw_key);
      }
      if (typeof payload.connector_base_url === 'string' && payload.connector_base_url.trim()) {
        setConnectorBaseUrl(payload.connector_base_url.trim().replace(/\/+$/, ''));
      }
      setNewKeyLabel('');
    } catch (err: any) {
      setKeysError(err?.message || 'Network error creating API key.');
    } finally {
      setIsCreatingKey(false);
    }
  };

  const handleRemoveKey = async (keyId: string, mode: 'delete' | 'revoke') => {
    setDeletingKeyId(keyId);
    setKeysError(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setKeysError('Active Supabase session unavailable.');
        return;
      }
      const query = mode === 'revoke' ? '?mode=revoke' : '';
      const resp = await fetch(`/api/connector/keys/${encodeURIComponent(keyId)}${query}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setKeysError(payload?.message || `Unable to ${mode} API key.`);
        return;
      }
      if (mode === 'revoke') {
        setKeys((prev) =>
          prev.map((k) =>
            k.id === keyId
              ? { ...k, is_active: false, revoked_at: new Date().toISOString() }
              : k
          )
        );
      } else {
        setKeys((prev) => prev.filter((k) => k.id !== keyId));
      }
    } catch (err: any) {
      setKeysError(err?.message || 'Network error updating API key.');
    } finally {
      setDeletingKeyId(null);
    }
  };

  const handleRunSearchTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = testApiKey.trim();
    if (!trimmedKey) {
      setTestError('Enter or create a Connector API key (xeusar_live_...) first.');
      return;
    }

    setIsTestingSearch(true);
    setTestError(null);
    const params = new URLSearchParams();
    if (testQuery.trim()) params.set('q', testQuery.trim());
    if (testSubject.trim()) params.set('subject', testSubject.trim());
    if (testCourseCode.trim()) params.set('course_code', testCourseCode.trim());
    if (testDocType.trim()) params.set('document_type', testDocType.trim());
    params.set('limit', String(testLimit));

    const startedAt = performance.now();
    try {
      const resp = await fetch(`/api/connector/notes/search?${params.toString()}`, {
        method: 'GET',
        headers: {
          'x-api-key': trimmedKey
        }
      });
      const latencyMs = Math.round(performance.now() - startedAt);
      const body = await resp.json().catch(() => ({ error: 'invalid_json' }));
      setTestResponse({
        status: resp.status,
        latencyMs,
        rateRemaining: resp.headers.get('X-RateLimit-Remaining'),
        rateLimit: resp.headers.get('X-RateLimit-Limit'),
        body
      });
      // Refresh keys list so last_used_at reflects the test request
      fetchKeys();
    } catch (err: any) {
      setTestError(err?.message || 'Request failed.');
    } finally {
      setIsTestingSearch(false);
    }
  };

  const handleBackfill = async () => {
    setIsBackfilling(true);
    setHealthError(null);
    setBackfillResult(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setHealthError('Active Supabase session unavailable.');
        return;
      }
      const resp = await fetch('/api/connector/backfill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ limit: 20 })
      });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setHealthError(payload?.message || `Backfill failed (HTTP ${resp.status}).`);
        return;
      }
      setBackfillResult(payload as BackfillSummary);
      await fetchExtractionHealth();
    } catch (err: any) {
      setHealthError(err?.message || 'Network error while running backfill.');
    } finally {
      setIsBackfilling(false);
    }
  };

  const openApiUrl = `${connectorBaseUrl}/api/connector/openapi.json`;
  const remoteMcpUrl = `${connectorBaseUrl}/api/connector/mcp`;
  const wellKnownDiscoveryUrl = `${connectorBaseUrl}/.well-known/oauth-protected-resource`;
  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        'xeusar-academic-notes': {
          command: 'npx',
          args: ['tsx', 'mcp-server.ts'],
          env: {
            XEUSAR_CONNECTOR_BASE_URL: connectorBaseUrl,
            XEUSAR_API_KEY: testApiKey.trim() || 'YOUR_XEUSAR_CONNECTOR_API_KEY'
          }
        }
      }
    },
    null,
    2
  );

  if (!isAuthenticated) {
    return (
      <div className="p-6 rounded-2xl bg-white/[0.025] border border-white/10 text-center space-y-4">
        <KeyRound className="w-8 h-8 text-cyan-400 mx-auto" />
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-white">Sign in required for AI Connector &amp; API Keys</h3>
          <p className="text-xs text-white/60 max-w-md mx-auto">
            Connector API keys and database extraction health controls are bound to verified Xeusar accounts.
          </p>
        </div>
        {onRequestSignIn && (
          <button
            type="button"
            onClick={onRequestSignIn}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-bold text-xs cursor-pointer"
          >
            Sign In to Continue
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5 font-outfit text-white">
      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="AI Connector sections"
        className="flex items-center gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/10 overflow-x-auto"
      >
        {(
          [
            { id: 'keys', label: 'API Keys', icon: KeyRound, count: keys.length },
            { id: 'setup', label: 'AI Setup & Live Tester', icon: Terminal },
            {
              id: 'health',
              label: 'Extraction Health',
              icon: Database,
              count: healthData ? healthData.missing_extraction_count + healthData.missing_search_vector_count : undefined
            }
          ] as Array<{ id: ConsoleTab; label: string; icon: React.FC<{ className?: string }>; count?: number }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] flex-1 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-cyan-400 text-black'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded ${
                    active
                      ? 'bg-black/15 text-black'
                      : tab.id === 'health' && tab.count > 0
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-white/10 text-white/75'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* One-time Raw API Key Reveal Modal Overlay Banner */}
      {createdRawKey && (
        <div
          role="region"
          aria-label="New API Key Created"
          className="p-4 sm:p-5 rounded-2xl bg-[#07151c] border border-cyan-400/50 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-cyan-200 uppercase tracking-wide font-jetbrains">
                  Save Your New API Key — Shown Once ({createdRawKey.label})
                </h4>
                <p className="text-[11px] text-white/70 mt-0.5">
                  We store only a salted SHA-256 hash in Supabase. Copy this key now — it cannot be displayed again.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCreatedRawKey(null)}
              aria-label="Dismiss raw key banner"
              className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <code className="flex-1 px-3 py-2.5 rounded-xl bg-black/70 border border-white/15 font-mono text-xs text-cyan-300 break-all select-all">
              {createdRawKey.rawKey}
            </code>
            <button
              type="button"
              onClick={() => handleCopy('raw-key', createdRawKey.rawKey)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              {copiedId === 'raw-key' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Key</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-white/60">
            <span>Pre-loaded into AI Setup &amp; Live Tester for this session.</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('setup');
              }}
              className="text-cyan-300 hover:text-cyan-200 font-semibold whitespace-nowrap cursor-pointer"
            >
              Test Key Now &rarr;
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: API KEY MANAGEMENT */}
      {activeTab === 'keys' && (
        <div className="space-y-4">
          {/* Create Form */}
          <form
            onSubmit={handleCreateKey}
            className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-white/10 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider font-jetbrains text-white">
                Create Read-Only Connector Key
              </h3>
              <span className="text-[11px] font-mono text-white/50 tabular-nums">
                {keys.length}/25 keys
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_140px_auto] gap-2.5 items-end">
              <div>
                <label
                  htmlFor="connector-key-label"
                  className="block text-[11px] font-medium text-white/70 mb-1"
                >
                  Client Label
                </label>
                <input
                  id="connector-key-label"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={newKeyLabel}
                  onChange={(e) => setNewKeyLabel(e.target.value)}
                  placeholder="e.g. Claude MCP or Custom GPT"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-white/35 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label
                  htmlFor="connector-key-rate"
                  className="block text-[11px] font-medium text-white/70 mb-1"
                >
                  Rate Limit
                </label>
                <select
                  id="connector-key-rate"
                  value={newKeyRateLimit}
                  onChange={(e) => setNewKeyRateLimit(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0d1017] border border-white/15 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
                >
                  <option value={30}>30 req/min</option>
                  <option value={60}>60 req/min</option>
                  <option value={120}>120 req/min</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isCreatingKey}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-black font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {isCreatingKey ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Generate Key</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {keysError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{keysError}</span>
            </div>
          )}

          {/* Keys List */}
          <div className="rounded-2xl bg-white/[0.025] border border-white/10 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider font-jetbrains text-white/85">
                Issued Keys
              </span>
              <button
                type="button"
                onClick={fetchKeys}
                disabled={isLoadingKeys}
                className="text-[11px] text-white/65 hover:text-white flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingKeys ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {isLoadingKeys && keys.length === 0 ? (
              <div className="p-8 text-center text-xs text-white/50 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                <span>Loading API keys from Supabase...</span>
              </div>
            ) : keys.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <p className="text-xs font-semibold text-white/75">No Connector API Keys yet</p>
                <p className="text-[11px] text-white/45">
                  Create a key above to authenticate Custom GPTs, Claude MCP, or external research agents.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {keys.map((item) => {
                  const isActive = item.is_active && !item.revoked_at;
                  const isBusy = deletingKeyId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-white truncate">
                            {item.name}
                          </span>
                          <span
                            className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border ${
                              isActive
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                            }`}
                          >
                            {isActive ? 'Active' : 'Revoked'}
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-white/45">
                            {item.rate_limit_per_minute} req/min
                          </span>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap text-[11px] text-white/50 font-mono">
                          <span className="text-cyan-300/90">{item.key_prefix}</span>
                          <span>Created: {formatTimestamp(item.created_at)}</span>
                          <span>Last used: {formatTimestamp(item.last_used_at)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isActive && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemoveKey(item.id, 'revoke')}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/15 border border-white/10 hover:border-amber-500/35 text-[11px] font-semibold text-white/75 hover:text-amber-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <Ban className="w-3 h-3" />
                            <span>Revoke</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRemoveKey(item.id, 'delete')}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-[11px] font-semibold text-rose-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AI CLIENT SETUP & LIVE TESTER */}
      {activeTab === 'setup' && (
        <div className="space-y-4">
          {/* Web AI Connectors (claude.ai & ChatGPT Remote MCP + OAuth 2.1) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#07151c]/70 border border-cyan-400/35 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider font-jetbrains text-cyan-200">
                    Web AI Connectors (claude.ai &amp; ChatGPT) — Remote MCP
                  </h3>
                  <p className="text-[11px] text-white/65 mt-0.5">
                    Add this Streamable HTTP MCP endpoint directly inside <strong className="text-white">claude.ai</strong> or <strong className="text-white">ChatGPT</strong> web connectors using built-in OAuth 2.1 + PKCE.
                  </p>
                </div>
              </div>
              <a
                href={wellKnownDiscoveryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1 whitespace-nowrap"
              >
                <span>OAuth Metadata</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-white/50">
                Remote MCP Server URL
              </span>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <code className="flex-1 px-3 py-2.5 rounded-xl bg-black/70 border border-white/15 font-mono text-xs text-cyan-300 break-all">
                  {remoteMcpUrl}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('remote-mcp-url', remoteMcpUrl)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                >
                  {copiedId === 'remote-mcp-url' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy MCP URL</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <ol className="text-[11px] text-white/70 space-y-1 list-decimal list-inside pt-1">
              <li>
                In <strong className="text-white">claude.ai</strong>, open{' '}
                <code className="text-cyan-300">Customize &rarr; Connectors &rarr; Add custom connector</code>.
              </li>
              <li>
                Paste the Remote MCP Server URL above and click <strong className="text-white">Connect</strong>.
              </li>
              <li>
                When prompted by the Xeusar OAuth screen, paste an active <code className="text-cyan-300">xeusar_live_...</code> key from the API Keys tab.
              </li>
            </ol>

            <p className="text-[11px] text-white/50 border-t border-white/10 pt-2">
              Note: Web AI cloud servers require this app&apos;s Node backend (<code className="text-white/75">server.ts</code>) to be reachable over public HTTPS matching <code className="text-white/75">XEUSAR_CONNECTOR_BASE_URL</code>.
            </p>
          </div>

          {/* OpenAPI Spec Snippet */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider font-jetbrains text-white">
                  Custom GPT Actions — OpenAPI 3.1 Spec URL
                </h3>
                <p className="text-[11px] text-white/55 mt-0.5">
                  Configure Custom GPT Authentication as <code className="text-cyan-300">API Key</code> &rarr; Custom Header <code className="text-cyan-300">x-api-key</code>.
                </p>
              </div>
              <a
                href={openApiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1 whitespace-nowrap"
              >
                <span>Open Spec</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <code className="flex-1 px-3 py-2.5 rounded-xl bg-black/60 border border-white/15 font-mono text-xs text-cyan-300 break-all">
                {openApiUrl}
              </code>
              <button
                type="button"
                onClick={() => handleCopy('openapi-url', openApiUrl)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedId === 'openapi-url' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* MCP Client JSON Block */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider font-jetbrains text-white">
                  MCP Client Configuration (<code className="text-cyan-300">mcp-server.ts</code>)
                </h3>
                <p className="text-[11px] text-white/55 mt-0.5">
                  Exposes <code className="text-white/80">search_academic_notes</code> and <code className="text-white/80">read_academic_note</code> over stdio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('mcp-config', mcpConfigJson)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedId === 'mcp-config' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-black/70 border border-white/10 font-mono text-[11px] leading-relaxed text-white/85 overflow-x-auto">
              {mcpConfigJson}
            </pre>
          </div>

          {/* Live Test Connector Box */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <FileSearch className="w-4 h-4 text-cyan-400 shrink-0" />
                <h3 className="text-xs font-bold uppercase tracking-wider font-jetbrains text-white">
                  Test Connector (<code className="text-cyan-300">GET /api/connector/notes/search</code>)
                </h3>
              </div>
            </div>

            <form onSubmit={handleRunSearchTest} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="test-query" className="block text-[11px] font-medium text-white/70 mb-1">
                    Search Query (<code className="text-cyan-300">q</code>)
                  </label>
                  <input
                    id="test-query"
                    type="text"
                    value={testQuery}
                    onChange={(e) => setTestQuery(e.target.value)}
                    placeholder="discrete structures"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-white/35 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label htmlFor="test-apikey" className="block text-[11px] font-medium text-white/70 mb-1">
                    API Key (<code className="text-cyan-300">x-api-key</code>)
                  </label>
                  <input
                    id="test-apikey"
                    type="password"
                    required
                    value={testApiKey}
                    onChange={(e) => setTestApiKey(e.target.value)}
                    placeholder="Paste xeusar_live_... key"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs font-mono text-white placeholder-white/35 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={testSubject}
                  onChange={(e) => setTestSubject(e.target.value)}
                  placeholder="Subject (optional)"
                  aria-label="Optional subject filter"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-white/35 focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={testCourseCode}
                  onChange={(e) => setTestCourseCode(e.target.value)}
                  placeholder="Course code (optional)"
                  aria-label="Optional course code filter"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-white/35 focus:outline-none focus:border-cyan-400"
                />
                <select
                  value={testDocType}
                  onChange={(e) => setTestDocType(e.target.value)}
                  aria-label="Optional document type filter"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0d1017] border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="">All Doc Types</option>
                  <option value="Lecture Notes">Lecture Notes</option>
                  <option value="Past Paper">Past Paper</option>
                  <option value="Lab Manual">Lab Manual</option>
                  <option value="Summary">Summary</option>
                  <option value="Cheat Sheet">Cheat Sheet</option>
                </select>
                <select
                  value={testLimit}
                  onChange={(e) => setTestLimit(Number(e.target.value))}
                  aria-label="Result limit"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0d1017] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value={3}>Limit: 3</option>
                  <option value={5}>Limit: 5</option>
                  <option value={10}>Limit: 10</option>
                </select>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isTestingSearch}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-black font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {isTestingSearch ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Querying API...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Run Search Test</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {testError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{testError}</span>
              </div>
            )}

            {testResponse && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span
                      className={
                        testResponse.status >= 200 && testResponse.status < 300
                          ? 'text-emerald-300 font-bold'
                          : 'text-rose-300 font-bold'
                      }
                    >
                      HTTP {testResponse.status}
                    </span>
                    <span className="text-white/55 tabular-nums">{testResponse.latencyMs} ms</span>
                    {testResponse.rateRemaining !== null && testResponse.rateLimit !== null && (
                      <span className="text-cyan-300/85 tabular-nums">
                        Rate Limit: {testResponse.rateRemaining}/{testResponse.rateLimit} remaining
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('test-json', JSON.stringify(testResponse.body, null, 2))
                    }
                    className="text-white/70 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === 'test-json' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Response</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="p-3.5 rounded-xl bg-black/80 border border-white/10 font-mono text-[11px] leading-relaxed text-white/90 max-h-72 overflow-auto">
                  {JSON.stringify(testResponse.body, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DATABASE & EXTRACTION HEALTH */}
      {activeTab === 'health' && (
        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap border-b border-white/10 pb-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider font-jetbrains text-white">
                  Supabase Index &amp; Text Extraction Health
                </h3>
                <p className="text-[11px] text-white/55 mt-0.5">
                  Verifies live public <code className="text-cyan-300">study_notes</code> have <code className="text-cyan-300">extracted_text</code> and weighted <code className="text-cyan-300">search_vector</code> populated.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchExtractionHealth}
                  disabled={isLoadingHealth}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHealth ? 'animate-spin' : ''}`} />
                  <span>Check Health</span>
                </button>
                <button
                  type="button"
                  onClick={handleBackfill}
                  disabled={isBackfilling || isLoadingHealth}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-black font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {isBackfilling ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Backfilling...</span>
                    </>
                  ) : (
                    <>
                      <Database className="w-3.5 h-3.5" />
                      <span>Backfill Missing Text</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {healthError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{healthError}</span>
              </div>
            )}

            {isLoadingHealth && !healthData ? (
              <div className="p-6 text-center text-xs text-white/55 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                <span>Inspecting Supabase study_notes and FTS indexes...</span>
              </div>
            ) : (
              healthData && (
                <div className="space-y-4">
                  {/* Live Coverage Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3.5 rounded-xl bg-black/50 border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-white/50">Public Notes</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                        {healthData.total_public_notes}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-black/50 border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-white/50">extracted_text</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-cyan-300 mt-0.5">
                        {healthData.with_extracted_text}/{healthData.total_public_notes}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-black/50 border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-white/50">search_vector</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-cyan-300 mt-0.5">
                        {healthData.with_search_vector}/{healthData.total_public_notes}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-black/50 border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-white/50">Schema Status</p>
                      <p
                        className={`text-sm font-bold font-mono mt-1 ${
                          healthData.schema_ready ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {healthData.schema_ready ? 'Migrated' : 'Pending SQL'}
                      </p>
                    </div>
                  </div>

                  {!healthData.schema_ready && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        Run{' '}
                        <code className="font-mono text-amber-100">
                          supabase/migrations/20261206000000_ai_connector_retrieval_layer.sql
                        </code>{' '}
                        in your Supabase SQL Editor to create <code className="font-mono">connector_api_keys</code>,{' '}
                        <code className="font-mono">public.notes</code>, and the <code className="font-mono">search_vector</code> FTS index before generating keys or running backfill.
                      </span>
                    </div>
                  )}

                  {healthData.missing_notes.length === 0 ? (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        All {healthData.total_public_notes} public study notes have clean{' '}
                        <code className="font-mono">extracted_text</code> and weighted{' '}
                        <code className="font-mono">search_vector</code> populated.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-amber-200">
                        {healthData.missing_notes.length} public note(s) missing text extraction or search vector:
                      </p>
                      <div className="rounded-xl border border-white/10 divide-y divide-white/10 bg-black/40 max-h-48 overflow-y-auto">
                        {healthData.missing_notes.map((n) => (
                          <div
                            key={n.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-white truncate">{n.title}</p>
                              <p className="text-[11px] font-mono text-white/45 truncate">
                                {n.course_code || n.subject} · {n.id}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono text-amber-300 shrink-0">
                              {n.missing_extracted_text ? 'No extracted_text' : 'No search_vector'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {backfillResult && (
                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/15 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="text-cyan-300 font-bold">
                          Backfill Complete: {backfillResult.updated} updated · {backfillResult.skipped} skipped · {backfillResult.failed} failed
                        </span>
                        <span className="text-white/55 tabular-nums">
                          {backfillResult.remaining_missing} remaining
                        </span>
                      </div>
                      {backfillResult.items.length > 0 && (
                        <div className="space-y-1 max-h-32 overflow-y-auto text-[11px] font-mono text-white/70">
                          {backfillResult.items.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">{item.title}</span>
                              <span className="shrink-0 text-white/55">
                                {item.status} ({item.chars} chars via {item.source})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface AiConnectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: StudentUser | null;
  supabaseConfig: SupabaseConfig;
  onRequestSignIn?: () => void;
}

export const AiConnectorModal: React.FC<AiConnectorModalProps> = ({
  isOpen,
  onClose,
  user,
  supabaseConfig,
  onRequestSignIn
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-connector-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md font-outfit"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-[#080a0f] border border-white/15 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 bg-[#0b0e14]">
          <div className="min-w-0">
            <h2
              id="ai-connector-modal-title"
              className="text-base font-bold text-white tracking-tight truncate"
            >
              AI Connector &amp; API
            </h2>
            <p className="text-xs text-white/55 truncate">
              Manage read-only retrieval keys, MCP / OpenAPI configs, and FTS extraction health.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Connector & API modal"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Console Body */}
        <div className="p-4 sm:p-6 overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <AiConnectorPanel
            user={user}
            supabaseConfig={supabaseConfig}
            onRequestSignIn={() => {
              onClose();
              if (onRequestSignIn) onRequestSignIn();
            }}
          />
        </div>
      </div>
    </div>
  );
};
