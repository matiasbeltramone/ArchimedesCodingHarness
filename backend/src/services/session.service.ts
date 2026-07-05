// Asumiendo que tu db.ts está un nivel arriba. Ajusta el path si es necesario.
import { loadSession, saveSession, DevSession } from '../../db.ts';

export class SessionService {
    /**
     * Obtiene la sesión actual de la base de datos.
     * Si no existe una sesión para ese workspace, inicializa una nueva.
     */
    static async getOrCreateSession(workspacePath: string, defaultLang: string = 'es'): Promise<DevSession> {
        const session = await loadSession(workspacePath);
        if (session) {
            return session;
        }

        // Estado inicial por defecto
        const newSession: DevSession = {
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
     * Actualiza propiedades específicas de la sesión sin sobrescribir el resto.
     */
    static async updateSession(workspacePath: string, updates: Partial<DevSession>): Promise<DevSession> {
        const current = await this.getOrCreateSession(workspacePath);
        const updatedSession = { ...current, ...updates };

        await saveSession(updatedSession);
        return updatedSession;
    }

    /**
     * Toggle seguro para el modo aprendizaje
     */
    static async setLearningMode(workspacePath: string, active: boolean): Promise<DevSession> {
        return this.updateSession(workspacePath, { learning_mode: active });
    }

    /**
     * Cambio de idioma seguro
     */
    static async setLanguage(workspacePath: string, lang: string): Promise<DevSession> {
        return this.updateSession(workspacePath, { language: lang });
    }
}