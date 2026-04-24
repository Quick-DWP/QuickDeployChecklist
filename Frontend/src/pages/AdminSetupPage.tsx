import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth";
import { apiUrl } from "../config";

type AdminUser = {
    id: string;
    name: string;
    search_name: string | null;
    email: string;
    role: string;
};

type DeployRequestRow = {
    id: number;
    name: string;
    status: string;
    requested_by: string;
    requested_date: string;
};

type StatusOptions = {
    statuses: string[];
    roles: string[];
};

export default function AdminSetupPage() {
    const { authFetch, user } = useAuth();
    const isAdmin = user?.role === "Admin";

    const [statusOptions, setStatusOptions] = useState<StatusOptions>({
        statuses: [],
        roles: [],
    });
    const [userRows, setUserRows] = useState<AdminUser[]>([]);
    const [requestRows, setRequestRows] = useState<DeployRequestRow[]>([]);
    const [selectedUserId, setSelectedUserId] = useState("");
    const [userDraft, setUserDraft] = useState({
        name: "",
        search_name: "",
        email: "",
        role: "",
    });
    const [statusDraftById, setStatusDraftById] = useState<
        Record<number, string>
    >({});
    const [reasonDraftById, setReasonDraftById] = useState<
        Record<number, string>
    >({});
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [isError, setIsError] = useState(false);

    const selectedUser = useMemo(
        () => userRows.find((item) => item.id === selectedUserId) || null,
        [userRows, selectedUserId],
    );

    const refreshData = async () => {
        setLoading(true);
        setMessage("");
        setIsError(false);

        try {
            const [metaRes, usersRes, reqRes] = await Promise.all([
                authFetch(apiUrl("/api/admin/setup/status-options")),
                authFetch(apiUrl("/api/admin/setup/users?limit=500")),
                authFetch(apiUrl("/api/admin/setup/deploy-requests?limit=250")),
            ]);

            const [meta, users, reqs] = await Promise.all([
                metaRes.json(),
                usersRes.json(),
                reqRes.json(),
            ]);

            if (!metaRes.ok || !meta?.ok) {
                throw new Error(
                    meta?.message || "Failed to load admin options",
                );
            }
            if (!usersRes.ok || !users?.ok) {
                throw new Error(users?.message || "Failed to load users");
            }
            if (!reqRes.ok || !reqs?.ok) {
                throw new Error(
                    reqs?.message || "Failed to load deploy requests",
                );
            }

            setStatusOptions(meta.data || { statuses: [], roles: [] });
            setUserRows(users.data || []);
            setRequestRows(reqs.data || []);

            if (
                !selectedUserId &&
                Array.isArray(users.data) &&
                users.data.length > 0
            ) {
                setSelectedUserId(users.data[0].id);
            }

            const statusDraft: Record<number, string> = {};
            for (const row of reqs.data || []) {
                statusDraft[row.id] = row.status;
            }
            setStatusDraftById(statusDraft);
        } catch (error) {
            setIsError(true);
            setMessage(
                error instanceof Error ? error.message : "Unexpected error",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!isAdmin) {
            return;
        }
        void refreshData();
    }, [isAdmin]);

    useEffect(() => {
        if (!selectedUser) {
            setUserDraft({ name: "", search_name: "", email: "", role: "" });
            return;
        }

        setUserDraft({
            name: selectedUser.name || "",
            search_name: selectedUser.search_name || "",
            email: selectedUser.email || "",
            role: selectedUser.role || "",
        });
    }, [selectedUser]);

    const saveUser = async () => {
        if (!selectedUserId) {
            return;
        }

        setLoading(true);
        setMessage("");
        setIsError(false);

        try {
            const response = await authFetch(
                apiUrl(`/api/admin/setup/users/${selectedUserId}`),
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(userDraft),
                },
            );

            const result = await response.json();
            if (!response.ok || !result?.ok) {
                throw new Error(result?.message || "Failed to update user");
            }

            setMessage(`User ${selectedUserId} updated.`);
            await refreshData();
        } catch (error) {
            setIsError(true);
            setMessage(
                error instanceof Error ? error.message : "Unexpected error",
            );
        } finally {
            setLoading(false);
        }
    };

    const saveRequestStatus = async (requestId: number) => {
        const status = String(statusDraftById[requestId] || "").trim();
        const reason = String(reasonDraftById[requestId] || "").trim();
        if (!status) {
            setIsError(true);
            setMessage(`Status is required for request #${requestId}`);
            return;
        }

        setLoading(true);
        setMessage("");
        setIsError(false);

        try {
            const response = await authFetch(
                apiUrl(`/api/admin/setup/deploy-requests/${requestId}/status`),
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status, reason }),
                },
            );

            const result = await response.json();
            if (!response.ok || !result?.ok) {
                throw new Error(
                    result?.message || "Failed to update request status",
                );
            }

            setMessage(`Request #${requestId} status set to ${status}.`);
            await refreshData();
        } catch (error) {
            setIsError(true);
            setMessage(
                error instanceof Error ? error.message : "Unexpected error",
            );
        } finally {
            setLoading(false);
        }
    };

    if (!isAdmin) {
        return (
            <section className="panel">
                <h2>Admin Setup</h2>
                <p className="submit-msg error">
                    Forbidden: Admin role required.
                </p>
            </section>
        );
    }

    return (
        <section className="panel list-panel">
            <div className="list-head">
                <h2>Admin Setup</h2>
                <button
                    className="list-new-btn"
                    disabled={loading}
                    onClick={() => void refreshData()}
                >
                    Refresh
                </button>
            </div>

            <p className="hint">
                Manage users and force-set request transaction status for
                setup/testing.
            </p>
            {message ? (
                <p
                    className={
                        isError ? "submit-msg error" : "submit-msg success"
                    }
                >
                    {message}
                </p>
            ) : null}

            <div className="admin-grid">
                <section className="panel admin-card">
                    <h3>User Setup</h3>
                    <label className="field">
                        <span>User</span>
                        <select
                            value={selectedUserId}
                            onChange={(e) => setSelectedUserId(e.target.value)}
                            disabled={loading || userRows.length === 0}
                        >
                            {userRows.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.id} | {item.search_name || item.name}{" "}
                                    | {item.role}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="field">
                        <span>Name</span>
                        <input
                            value={userDraft.name}
                            onChange={(e) =>
                                setUserDraft((prev) => ({
                                    ...prev,
                                    name: e.target.value,
                                }))
                            }
                            disabled={loading || !selectedUserId}
                        />
                    </label>

                    <label className="field">
                        <span>Search Name</span>
                        <input
                            value={userDraft.search_name}
                            onChange={(e) =>
                                setUserDraft((prev) => ({
                                    ...prev,
                                    search_name: e.target.value,
                                }))
                            }
                            disabled={loading || !selectedUserId}
                        />
                    </label>

                    <label className="field">
                        <span>Email</span>
                        <input
                            value={userDraft.email}
                            onChange={(e) =>
                                setUserDraft((prev) => ({
                                    ...prev,
                                    email: e.target.value,
                                }))
                            }
                            disabled={loading || !selectedUserId}
                        />
                    </label>

                    <label className="field">
                        <span>Role</span>
                        <select
                            value={userDraft.role}
                            onChange={(e) =>
                                setUserDraft((prev) => ({
                                    ...prev,
                                    role: e.target.value,
                                }))
                            }
                            disabled={loading || !selectedUserId}
                        >
                            <option value="">Select role</option>
                            {statusOptions.roles.map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>
                    </label>

                    <button
                        className="submit-btn"
                        disabled={loading || !selectedUserId}
                        onClick={() => void saveUser()}
                    >
                        {loading ? "Saving..." : "Save User"}
                    </button>
                </section>

                <section className="panel admin-card">
                    <h3>Transaction Status Override</h3>
                    <div className="list-table-wrap">
                        <table className="list-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Name</th>
                                    <th>Current</th>
                                    <th>New Status</th>
                                    <th>Reason</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {requestRows.map((row) => (
                                    <tr key={row.id}>
                                        <td>#{row.id}</td>
                                        <td>{row.name}</td>
                                        <td>{row.status}</td>
                                        <td>
                                            <select
                                                value={
                                                    statusDraftById[row.id] ||
                                                    row.status
                                                }
                                                onChange={(e) =>
                                                    setStatusDraftById(
                                                        (prev) => ({
                                                            ...prev,
                                                            [row.id]:
                                                                e.target.value,
                                                        }),
                                                    )
                                                }
                                                disabled={loading}
                                            >
                                                {statusOptions.statuses.map(
                                                    (status) => (
                                                        <option
                                                            key={status}
                                                            value={status}
                                                        >
                                                            {status}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </td>
                                        <td>
                                            <input
                                                placeholder="Optional reason"
                                                value={
                                                    reasonDraftById[row.id] ||
                                                    ""
                                                }
                                                onChange={(e) =>
                                                    setReasonDraftById(
                                                        (prev) => ({
                                                            ...prev,
                                                            [row.id]:
                                                                e.target.value,
                                                        }),
                                                    )
                                                }
                                                disabled={loading}
                                            />
                                        </td>
                                        <td>
                                            <button
                                                className="submit-btn outline"
                                                disabled={loading}
                                                onClick={() =>
                                                    void saveRequestStatus(
                                                        row.id,
                                                    )
                                                }
                                            >
                                                Set
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </section>
    );
}
