const BASE_URL = 'http://localhost:8080';

export const api = {
    async fetchState() {
        const res = await fetch(`${BASE_URL}/state`);
        if (!res.ok) throw new Error('Failed to fetch state');
        return res.json();
    },

    async fetchEvents() {
        const res = await fetch(`${BASE_URL}/events`);
        if (!res.ok) throw new Error('Failed to fetch events');
        return res.json();
    },

    async fetchTelemetry() {
        const res = await fetch(`${BASE_URL}/telemetry`);
        if (!res.ok) throw new Error('Failed to fetch telemetry');
        return res.json();
    },

    async setupWorkspace(workspacePath: string) {
        const res = await fetch(`${BASE_URL}/workspace/setup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ workspacePath })
        });
        if (!res.ok) throw new Error('Setup failed');
        return res;
    },

    async sendMessage(prompt: string, workspacePath: string, image: string | null) {
        const res = await fetch(`${BASE_URL}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt, workspacePath, image })
        });
        if (!res.ok) throw new Error('Chat failed');
        return res;
    },

    async stopAgent() {
        const res = await fetch(`${BASE_URL}/chat/stop`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
        });
        if (!res.ok) throw new Error('Failed to stop agent');
        return res;
    },

    async approveAction(actionId: string, approved: boolean, feedback?: string) {
        const res = await fetch(`${BASE_URL}/approve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ actionId, approved, feedback })
        });
        if (!res.ok) throw new Error('Approval failed');
        return res;
    },

    async toggleLanguage(lang: 'es' | 'en') {
        const res = await fetch(`${BASE_URL}/language`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lang })
        });
        if (!res.ok) throw new Error('Failed to change language');
        return res.json();
    },

    async toggleLearningMode(active: boolean) {
        const res = await fetch(`${BASE_URL}/learning-mode`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ active })
        });
        if (!res.ok) throw new Error('Failed to toggle learning mode');
        return res.json();
    },

    async transitionPhase(phase: string) {
        const res = await fetch(`${BASE_URL}/phase/transition`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phase })
        });
        if (!res.ok) throw new Error('Phase transition failed');
        return res.json();
    }
};