const BASE_URL = 'http://localhost:8080';

// Helper to get headers with the updated token
const getHeaders = () => {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
};

export const api = {
    // ==========================================
    // AUTHENTICATION
    // ==========================================
    login: async (email: string, password: string) => {
        const res = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    register: async (email: string, password: string) => {
        const res = await fetch(`${BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    // ==========================================
    // SESSION & WORKSPACE MANAGEMENT
    // ==========================================
    fetchState: async (sessionId?: number) => {
        const url = new URL(`${BASE_URL}/state`);
        if (sessionId) url.searchParams.append('sessionId', sessionId.toString());

        const res = await fetch(url.toString(), { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch state');
        return res.json();
    },

    fetchUserSessions: async () => {
        const res = await fetch(`${BASE_URL}/sessions`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch user sessions');
        return res.json();
    },

    fetchSessions: async () => {
        const res = await fetch(`${BASE_URL}/admin/sessions`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch admin sessions');
        return res.json();
    },

    fetchSessionHistory: async (sessionId: number) => {
        const res = await fetch(`${BASE_URL}/sessions/${sessionId}/history`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch session history');
        return res.json();
    },

    createNewSession: async (workspacePath: string) => {
        const res = await fetch(`${BASE_URL}/sessions/new`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ workspacePath })
        });
        if (!res.ok) throw new Error('Failed to create new session');
        return res.json();
    },

    selectWorkspace: async (workspacePath: string, sessionId?: number) => {
        const res = await fetch(`${BASE_URL}/workspace/select`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ workspacePath, sessionId })
        });
        if (!res.ok) throw new Error('Failed to select workspace');
        return res.json();
    },

    setupWorkspace: async (workspacePath: string, sessionId?: number) => {
        const res = await fetch(`${BASE_URL}/workspace/setup`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ workspacePath, sessionId })
        });
        if (!res.ok) throw new Error('Failed to setup workspace');
        return res.json();
    },

    // ==========================================
    // CHAT & AGENT EXECUTION
    // ==========================================
    sendMessage: async (prompt: string, workspacePath: string, image?: string | null, sessionId?: number) => {
        const res = await fetch(`${BASE_URL}/chat`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ prompt, workspacePath, image, sessionId })
        });
        if (!res.ok) throw new Error('Failed to send message');
        return res.json();
    },

    stopAgent: async () => {
        const res = await fetch(`${BASE_URL}/chat/stop`, {
            method: 'POST',
            headers: getHeaders()
        });
        if (!res.ok) throw new Error('Failed to stop agent');
        return res.json();
    },

    fetchEvents: async () => {
        const res = await fetch(`${BASE_URL}/events`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch events');
        return res.json();
    },

    // ==========================================
    // APPROVALS & TRANSITIONS (Modified)
    // ==========================================

    // Key change: accepts `feedback` as an optional third parameter.
    approveAction: async (actionId: string, approved: boolean, feedback?: string) => {
        const res = await fetch(`${BASE_URL}/approve`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ actionId, approved, feedback })
        });
        if (!res.ok) throw new Error('Failed to approve action');
        return res.json();
    },

    transitionPhase: async (phase: string, sessionId?: number) => {
        const res = await fetch(`${BASE_URL}/phase/transition`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ phase, sessionId })
        });
        if (!res.ok) throw new Error('Failed to transition phase');
        return res.json();
    },

    // ==========================================
    // SETTINGS
    // ==========================================
    setLanguage: async (lang: string, sessionId?: number) => {
        const res = await fetch(`${BASE_URL}/language`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ lang, sessionId })
        });
        if (!res.ok) throw new Error('Failed to set language');
        return res.json();
    },

    setLearningMode: async (active: boolean, sessionId?: number) => {
        const res = await fetch(`${BASE_URL}/learning-mode`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ active, sessionId })
        });
        if (!res.ok) throw new Error('Failed to set learning mode');
        return res.json();
    },

    // ==========================================
    // TELEMETRY & ADMIN
    // ==========================================
    fetchTelemetry: async () => {
        const res = await fetch(`${BASE_URL}/telemetry`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch telemetry');
        return res.json();
    },

    fetchUsers: async () => {
        const res = await fetch(`${BASE_URL}/admin/users`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch users');
        return res.json();
    },

    updateUserRole: async (userId: number, role: 'admin' | 'user') => {
        const res = await fetch(`${BASE_URL}/admin/users/role`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ userId, role })
        });
        if (!res.ok) throw new Error('Failed to update user role');
        return res.json();
    },

    fetchSystemSettings: async () => {
        const res = await fetch(`${BASE_URL}/admin/settings`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch system settings');
        return res.json();
    },

    updateSystemSettings: async (settings: { llm_model: string; external_grounding?: boolean }) => {
        const res = await fetch(`${BASE_URL}/admin/settings`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(settings)
        });
        if (!res.ok) throw new Error('Failed to update system settings');
        return res.json();
    },

    submitFeedback: async (runId: number, phase: string, rating: 'good' | 'bad', comment?: string, sessionId?: number) => {
        const res = await fetch(`${BASE_URL}/feedback`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ runId, phase, rating, comment, sessionId })
        });
        if (!res.ok) throw new Error('Failed to submit feedback');
        return res.json();
    },

    fetchAnalytics: async () => {
        const res = await fetch(`${BASE_URL}/admin/analytics`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch analytics');
        return res.json();
    },

    // ==========================================
    // WELL-LIT PATHS (ADMIN CRUD + USER READ)
    // ==========================================
    fetchWellLitPaths: async () => {
        const res = await fetch(`${BASE_URL}/well-lit-paths`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch well-lit paths');
        return res.json();
    },

    fetchAdminWellLitPaths: async () => {
        const res = await fetch(`${BASE_URL}/admin/well-lit-paths`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch admin well-lit paths');
        return res.json();
    },

    createWellLitPath: async (path: { title: string; description: string; category: string; pattern: string; example: string; tags: string[] }) => {
        const res = await fetch(`${BASE_URL}/admin/well-lit-paths`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(path)
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    updateWellLitPath: async (id: number, path: { title?: string; description?: string; category?: string; pattern?: string; example?: string; tags?: string[] }) => {
        const res = await fetch(`${BASE_URL}/admin/well-lit-paths/${id}`, {
            method: 'PUT',
            headers: getHeaders(),
            body: JSON.stringify(path)
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    deleteWellLitPath: async (id: number) => {
        const res = await fetch(`${BASE_URL}/admin/well-lit-paths/${id}`, {
            method: 'DELETE',
            headers: getHeaders()
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    }
};