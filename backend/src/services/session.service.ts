import { loadSession, saveSession, DevSession, loadSessionById, loadLatestSession } from '../../db.js';

export class SessionService {
    /**
     * Obtiene la sesión actual del usuario en un workspace específico.
     * Si no existe o no se encuentra por id, inicializa una sesión por defecto vinculada al userId.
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
     * Crea explícitamente una nueva sesión/conversación.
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
     * Actualiza propiedades de la sesión para un usuario específico.
     */
    static async updateSession(
        userId: number,
        workspacePath: string,
        updates: Partial<DevSession>,
        sessionId?: number
    ): Promise<DevSession> {
        // Primero obtenemos la sesión existente
        const current = await this.getOrCreateSession(userId, workspacePath, 'es', sessionId || updates.id);

        // Fusionamos con los cambios
        const updatedSession: DevSession = {
            ...current,
            ...updates,
            user_id: userId, // Aseguramos que la integridad se mantenga
            workspace_path: workspacePath
        };

        await saveSession(updatedSession);
        return updatedSession;
    }

    /**
     * Helpers específicos para acciones comunes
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