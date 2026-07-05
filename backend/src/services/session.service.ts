import { loadSession, saveSession, DevSession } from '../../db.js';

export class SessionService {
    /**
     * Obtiene la sesión actual del usuario en un workspace específico.
     * Si no existe, inicializa una sesión por defecto vinculada al userId.
     */
    static async getOrCreateSession(
        userId: number,
        workspacePath: string,
        defaultLang: string = 'es'
    ): Promise<DevSession> {
        const session = await loadSession(userId, workspacePath);
        if (session) {
            return session;
        }

        const newSession: DevSession = {
            user_id: userId,
            workspace_path: workspacePath,
            current_phase: 'COACH',
            learning_mode: false,
            workspace_context: '',
            especificacion_feature: '',
            language: defaultLang
        };

        await saveSession(newSession);
        return newSession;
    }

    /**
     * Actualiza propiedades de la sesión para un usuario específico.
     */
    static async updateSession(
        userId: number,
        workspacePath: string,
        updates: Partial<DevSession>
    ): Promise<DevSession> {
        // Primero obtenemos la sesión existente
        const current = await this.getOrCreateSession(userId, workspacePath);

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
    static async setLearningMode(userId: number, workspacePath: string, active: boolean): Promise<DevSession> {
        return this.updateSession(userId, workspacePath, { learning_mode: active });
    }

    static async setLanguage(userId: number, workspacePath: string, lang: string): Promise<DevSession> {
        return this.updateSession(userId, workspacePath, { language: lang });
    }

    static async transitionPhase(userId: number, workspacePath: string, phase: string): Promise<DevSession> {
        return this.updateSession(userId, workspacePath, { current_phase: phase });
    }
}