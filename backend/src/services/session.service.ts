import { loadSession, saveSession, DevSession, loadSessionById, loadLatestSession } from '../../db.js';

export class SessionService {
    /**
     * Gets the current session for the user in a specific workspace.
     * If it does not exist or is not found by ID, initializes a default session linked to the userId.
     */
    static async getOrCreateSession(
        userId: number,
        workspacePath: string,
        defaultLang: string = 'es',
        sessionId?: number
    ): Promise<DevSession> {
        let session: DevSession | null = null;
        if (sessionId) {
            session = await loadSessionById(sessionId, userId);
        }
        if (!session) {
            session = await loadLatestSession(userId, workspacePath);
        }
        if (session) {
            return session;
        }

        return this.createNewSession(userId, workspacePath, defaultLang);
    }

    /**
     * Explicitly creates a new session/conversation.
     */
    static async createNewSession(
        userId: number,
        workspacePath: string,
        defaultLang: string = 'es'
    ): Promise<DevSession> {
        const newSession: DevSession = {
            user_id: userId,
            workspace_path: workspacePath,
            current_phase: 'COACH',
            learning_mode: false,
            workspace_context: '',
            especificacion_feature: '',
            language: defaultLang
        };

        const id = await saveSession(newSession);
        newSession.id = id;
        return newSession;
    }

    /**
     * Updates session properties for a specific user.
     */
    static async updateSession(
        userId: number,
        workspacePath: string,
        updates: Partial<DevSession>,
        sessionId?: number
    ): Promise<DevSession> {
        // First get the existing session
        const current = await this.getOrCreateSession(userId, workspacePath, 'es', sessionId || updates.id);

        // Merge with the updates
        const updatedSession: DevSession = {
            ...current,
            ...updates,
            user_id: userId, // Ensure integrity is maintained
            workspace_path: workspacePath
        };

        await saveSession(updatedSession);
        return updatedSession;
    }

    /**
     * Specific helpers for common actions
     */
    static async setLearningMode(userId: number, workspacePath: string, active: boolean, sessionId?: number): Promise<DevSession> {
        return this.updateSession(userId, workspacePath, { learning_mode: active }, sessionId);
    }

    static async setLanguage(userId: number, workspacePath: string, lang: string, sessionId?: number): Promise<DevSession> {
        return this.updateSession(userId, workspacePath, { language: lang }, sessionId);
    }

    static async transitionPhase(userId: number, workspacePath: string, phase: string, sessionId?: number): Promise<DevSession> {
        return this.updateSession(userId, workspacePath, { current_phase: phase }, sessionId);
    }
}