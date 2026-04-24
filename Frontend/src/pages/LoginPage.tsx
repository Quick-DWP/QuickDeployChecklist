import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PublicClientApplication } from '@azure/msal-browser';
import { useAuth } from '../auth';
import { apiUrl, getAzureAdConfig } from '../config';

type UserOption = {
  id: string;
  name: string;
  search_name: string | null;
  email: string;
  role: string;
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, user } = useAuth();
  const comboRef = useRef<HTMLDivElement | null>(null);
  const azureMsalRef = useRef<PublicClientApplication | null>(null);

  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [msLoading, setMsLoading] = useState(false);
  const [error, setError] = useState(() => {
    const stored = sessionStorage.getItem('msLoginError');
    if (stored) {
      sessionStorage.removeItem('msLoginError');
      return stored;
    }
    return '';
  });

  const azureAdConfig = getAzureAdConfig();

  const formatOptionLabel = (item: UserOption) => `${item.id} | ${item.search_name || item.name}`;

  const mapMicrosoftError = (err: unknown) => {
    const code = typeof err === 'object' && err && 'errorCode' in err ? String((err as { errorCode?: string }).errorCode || '') : '';
    const message = err instanceof Error ? err.message : String(err || '');

    if (code === 'interaction_in_progress' || message.includes('interaction_in_progress')) {
      return 'Microsoft sign-in is already in progress. Please wait a moment and try again once.';
    }

    if (code === 'popup_window_error' || code === 'user_cancelled') {
      return 'Microsoft sign-in was cancelled. Please try again.';
    }

    return 'Microsoft login failed. Please try again.';
  };

  useEffect(() => {
    if (user) {
      navigate('/requests', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch(apiUrl('/api/auth/mock-users?limit=200'));
        const result = await response.json();
        if (!response.ok || !result?.ok) {
          throw new Error(result?.message || 'Failed to load users');
        }

        const rows: UserOption[] = result?.data || [];
        setUsers(rows);
        setSelectedId('');
        setQuery('');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unexpected error');
      } finally {
        setLoading(false);
      }
    };

    void run();
  }, []);

  const selectedUser = useMemo(() => users.find((item) => item.id === selectedId) || null, [users, selectedId]);

  const filteredUsers = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) {
      return users;
    }

    return users.filter((item) => {
      const haystack = `${item.id} ${item.name} ${item.search_name || ''} ${item.email} ${item.role}`.toLowerCase();
      return haystack.includes(keyword);
    });
  }, [users, query]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!comboRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen]);

  const pickUser = (item: UserOption) => {
    setSelectedId(item.id);
    setQuery(formatOptionLabel(item));
    setIsOpen(false);
    setError('');
  };

  const clearPickedUser = () => {
    setSelectedId('');
    setQuery('');
    setActiveIndex(0);
    setIsOpen(true);
    setError('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }

    if (!isOpen) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(filteredUsers.length - 1, 0)));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
      return;
    }

    if (event.key === 'Enter') {
      if (filteredUsers[activeIndex]) {
        event.preventDefault();
        pickUser(filteredUsers[activeIndex]);
      }
      return;
    }

    if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleLogin = () => {
    if (!selectedUser) {
      setError('Please select a user to continue.');
      return;
    }

    const run = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch(apiUrl('/api/auth/mock-login'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: selectedUser.id }),
        });

        const result = await response.json();
        if (!response.ok || !result?.ok) {
          throw new Error(result?.message || 'Login failed');
        }

        login({
          user: result.data.user,
          accessToken: result.data.accessToken,
          provider: result.data.provider,
        });

        navigate('/requests', { replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unexpected error');
      } finally {
        setLoading(false);
      }
    };

    void run();
  };

  const handleMicrosoftLogin = () => {
    if (!azureAdConfig.isConfigured) {
      setError('Azure AD login is not configured.');
      return;
    }

    const run = async () => {
      setMsLoading(true);
      setError('');

      try {
        if (!azureMsalRef.current) {
          azureMsalRef.current = new PublicClientApplication({
            auth: {
              clientId: azureAdConfig.client_id,
              authority: `https://login.microsoftonline.com/${azureAdConfig.tenant_id}`,
              redirectUri: window.location.origin,
              postLogoutRedirectUri: window.location.origin,
            },
            cache: {
              cacheLocation: 'sessionStorage',
            },
          });
          await azureMsalRef.current.initialize();
        }

        await azureMsalRef.current.loginRedirect({
          scopes: ['openid', 'profile', 'email'],
          redirectUri: window.location.origin,
        });
      } catch (e) {
        setError(mapMicrosoftError(e));
        setMsLoading(false);
      } finally {
        // Redirect flow navigates away, so we keep state changes only on local error.
      }
    };

    void run();
  };

  return (
    <section className="panel login-panel">
      <div className="login-head">
        <p className="login-kicker">AppDeployChecklist</p>
        <h2>Sign In</h2>
        <p className="hint">Select your employee account to continue.</p>
        <div className="login-provider">Mock + Azure AD · JWT Session</div>
      </div>

      <label className="field">
        <span>Employee Account</span>
        <div className="login-select-wrap" ref={comboRef}>
          <input
            className="login-select"
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-controls="login-user-list"
            placeholder="Search by ID, name, email, or role"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              if (selectedId) {
                setSelectedId('');
              }
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            disabled={loading || users.length === 0}
          />
          {selectedId && !(loading || users.length === 0) ? (
            <button
              type="button"
              className="login-select-clear"
              aria-label="Clear selected account"
              title="Clear selection"
              onMouseDown={(e) => e.preventDefault()}
              onClick={clearPickedUser}
            >
              x
            </button>
          ) : null}
          <span className="login-select-caret" aria-hidden="true">▾</span>

          {isOpen ? (
            <div id="login-user-list" className="login-combobox-list" role="listbox">
              {filteredUsers.length === 0 ? (
                <div className="login-combobox-empty">No matching user found.</div>
              ) : (
                filteredUsers.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className={index === activeIndex ? 'login-combobox-item active' : 'login-combobox-item'}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickUser(item);
                    }}
                  >
                    <span>{formatOptionLabel(item)}</span>
                    <small>{item.role}</small>
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
      </label>

      {selectedUser ? (
        <div className="login-user-card login-preview-card">
          <strong>{selectedUser.search_name || selectedUser.name}</strong>
          <div className="login-user-grid">
            <div className="login-user-row">
              <span>Employee ID</span>
              <b>{selectedUser.id}</b>
            </div>
            <div className="login-user-row">
              <span>Name</span>
              <b>{selectedUser.name}</b>
            </div>
            <div className="login-user-row">
              <span>Email</span>
              <b>{selectedUser.email}</b>
            </div>
            <div className="login-user-row">
              <span>Role</span>
              <b>{selectedUser.role}</b>
            </div>
          </div>
        </div>
      ) : null}

      {loading ? <p>Loading users...</p> : null}
      {error ? <p className="submit-msg error">{error}</p> : null}

      <button className="submit-btn" onClick={handleLogin} disabled={loading || !selectedUser}>
        {loading ? 'Signing in...' : 'Continue'}
      </button>

      {azureAdConfig.isConfigured ? (
        <>
          <div className="login-divider" role="presentation">
            <span>or</span>
          </div>
          <button
            className="submit-btn secondary"
            onClick={handleMicrosoftLogin}
            disabled={msLoading}
            type="button"
          >
            {msLoading ? 'Connecting Microsoft...' : 'Continue with Microsoft'}
          </button>
        </>
      ) : null}

      <p className="login-footnote">This is mock authentication for development. Role-based routing can be layered on top later.</p>
    </section>
  );
}
