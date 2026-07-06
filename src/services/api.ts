const BASE_URL = 'http://localhost:8080';

/**
 * Helper para obtener los headers autorizados.
 * Si no hay token, el backend rechazará la petición con 401.
 */
const getHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
});

export const api = {
    async fetchState(sessionId?: number) {
        const url = sessionId ? `${BASE_URL}/state?sessionId=${sessionId}` : `${BASE_URL}/state`;
        const res = await fetch(url, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch state');
        return res.json();
    },

    async fetchEvents() {
        const res = await fetch(`${BASE_URL}/events`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch events');
        return res.json();
    },

    async fetchTelemetry() {
        const res = await fetch(`${BASE_URL}/telemetry`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch telemetry');
        return res.json();
    },

    async fetchUsers() {
        const res = await fetch(`${BASE_URL}/admin/users`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch users');
        return res.json();
    },

    async fetchSessions() {
        const res = await fetch(`${BASE_URL}/admin/sessions`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch sessions');
        return res.json();
    },

    async fetchUserSessions() {
        const res = await fetch(`${BASE_URL}/sessions`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch user sessions');
        return res.json();
    },

    async createNewSession(workspacePath: string) {
        const res = await fetch(`${BASE_URL}/sessions/new`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ workspacePath })
        });
        if (!res.ok) throw new Error('Failed to create new session');
        return res.json();
    },

    async selectWorkspace(workspacePath: string, sessionId?: number) {
        const res = await fetch(`${BASE_URL}/workspace/select`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ workspacePath, sessionId })
        });
        if (!res.ok) throw new Error('Failed to select workspace');
        return res.json();
    },

    async fetchSessionHistory(sessionId: number) {
        const res = await fetch(`${BASE_URL}/sessions/${sessionId}/history`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch session history');
        return res.json();
    },


    async updateUserRole(userId: number, role: 'admin' | 'user') {
        const res = await fetch(`${BASE_URL}/admin/users/role`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ userId, role })
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || 'Failed to update user role');
        }
        return res.json();
    },

    async setupWorkspace(workspacePath: string, sessionId?: number) {
        const res = await fetch(`${BASE_URL}/workspace/setup`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ workspacePath, sessionId })
        });
        if (!res.ok) throw new Error('Setup failed');
        return res;
    },

    async sendMessage(prompt: string, workspacePath: string, image: string | null, sessionId?: number) {
        const res = await fetch(`${BASE_URL}/chat`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ prompt, workspacePath, image, sessionId })
        });
        if (!res.ok) throw new Error('Chat failed');
        return res;
    },

    async stopAgent() {
        const res = await fetch(`${BASE_URL}/chat/stop`, {
            method: 'POST',
            headers: getHeaders(),
        });
        if (!res.ok) throw new Error('Failed to stop agent');
        return res;
    },

    async approveAction(actionId: string, approved: boolean, feedback?: string) {
        const res = await fetch(`${BASE_URL}/approve`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ actionId, approved, feedback })
        });
        if (!res.ok) throw new Error('Approval failed');
        return res;
    },

    async toggleLanguage(lang: 'es' | 'en', sessionId?: number) {
        const res = await fetch(`${BASE_URL}/language`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ lang, sessionId })
        });
        if (!res.ok) throw new Error('Failed to change language');
        return res.json();
    },

    async toggleLearningMode(active: boolean, sessionId?: number) {
        const res = await fetch(`${BASE_URL}/learning-mode`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ active, sessionId })
        });
        if (!res.ok) throw new Error('Failed to toggle learning mode');
        return res.json();
    },

    async transitionPhase(phase: string, sessionId?: number) {
        const res = await fetch(`${BASE_URL}/phase/transition`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ phase, sessionId })
        });
        if (!res.ok) throw new Error('Phase transition failed');
        return res.json();
    }
};











