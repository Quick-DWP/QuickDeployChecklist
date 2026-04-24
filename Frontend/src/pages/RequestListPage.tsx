import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { apiUrl } from '../config';

type RequestRow = {
  id: number;
  name: string;
  module: string;
  environment: string;
  deployment_type: string;
  status: string;
  requested_by: string;
  requested_by_name?: string;
  sa_review_by?: string | null;
  sa_review_by_name?: string;
  requested_date: string;
};

export default function RequestListPage() {
  const navigate = useNavigate();
  const { authFetch, user } = useAuth();
  const role = String(user?.role || '');
  const isAdmin = role === 'Admin';
  const canCreateRequest = role === 'Dev' || role === 'Tech Lead' || isAdmin;
  const canActAsSa = role === 'SA' || role === 'Tech Lead' || role === 'PM' || isAdmin;
  const rowOpenMode = canActAsSa ? 'sa-checklist' : 'new-request';

  const [rows, setRows] = useState<RequestRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const formatListDate = (value: string) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return '-';
    }

    return parsed.toLocaleString(undefined, {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  };

  const loadRows = async () => {
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams();
      params.set('limit', '100');
      if (statusFilter) params.set('status', statusFilter);
      if (keyword.trim()) params.set('q', keyword.trim());

      const response = await authFetch(apiUrl(`/api/deploy-requests?${params.toString()}`));
      const result = await response.json();

      if (!response.ok || !result?.ok) {
        throw new Error(result?.message || 'Failed to load requests');
      }

      setRows(result?.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unexpected error');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRows();
    }, 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [statusFilter, keyword]);

  return (
    <section className="panel list-panel">
      <div className="list-head">
        <h2>Request List</h2>
        {canCreateRequest ? (
          <button className="list-new-btn" onClick={() => navigate('/form?mode=new-request')}>
            New Request
          </button>
        ) : null}
      </div>
      <p className="hint">All requests page with quick search and status filtering.</p>
      {!canCreateRequest ? <p className="hint">Your role is read/checklist focused. New request creation is limited to Dev, Tech Lead, and Admin.</p> : null}

      <div className="list-toolbar">
        <input
          placeholder="Search by request, module, or requested by"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              void loadRows();
            }
          }}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          {['Draft', 'SA Review', 'Tech Lead Review', 'PM Review', 'Dev Deploy', 'SA Recheck', 'Rejected', 'Completed'].map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <button
          className="list-refresh-btn"
          onClick={() => void loadRows()}
          title="Refresh requests"
          aria-label="Refresh requests"
          disabled={loading}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M20 12a8 8 0 1 1-2.34-5.66" />
            <path d="M20 4v4h-4" />
          </svg>
        </button>
      </div>

      {loading ? <p>Loading requests...</p> : null}
      {error ? <p className="submit-msg error">{error}</p> : null}
      {!loading && !error && rows.length === 0 ? <p>No requests found.</p> : null}

      {!loading && rows.length > 0 ? (
        <div className="list-table-wrap">
          <table className="list-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Module</th>
                <th>Env</th>
                <th>Type</th>
                <th>Status</th>
                <th>Requested By</th>
                <th>SA</th>
                <th>Requested Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="selectable-row"
                  tabIndex={0}
                  onClick={() => navigate(`/form?requestId=${row.id}&mode=${rowOpenMode}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/form?requestId=${row.id}&mode=${rowOpenMode}`);
                    }
                  }}
                >
                  <td>#{row.id}</td>
                  <td>{row.name}</td>
                  <td>{row.module}</td>
                  <td>{row.environment}</td>
                  <td>{row.deployment_type}</td>
                  <td>{row.status}</td>
                  <td>
                    {row.requested_by_name && row.requested_by_name !== row.requested_by
                      ? `${row.requested_by} | ${row.requested_by_name}`
                      : row.requested_by}
                  </td>
                  <td>
                    {row.sa_review_by
                      ? row.sa_review_by_name && row.sa_review_by_name !== row.sa_review_by
                        ? `${row.sa_review_by} | ${row.sa_review_by_name}`
                        : row.sa_review_by
                      : '-'}
                  </td>
                  <td>{formatListDate(row.requested_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
