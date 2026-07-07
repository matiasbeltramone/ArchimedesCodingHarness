import { DevSession, getCorporateRules } from '../../db.js';
import { agentCoach, agentAnalyst, agentDeveloper, agentSocrates, agentValidator, agentReleaseManager } from '../../agents.ts';
import { ejecutarAgente } from '../utils/llm-runner.js';
import { scanWorkspacePath } from '../../tools.js';
import { emitStatus } from '../../events.js';

export type PhaseHandler = (session: DevSession, prompt: string, image?: string) => Promise<Partial<DevSession>>;

export const PhaseHandlers: Record<string, PhaseHandler> = {

    COACH: async (session, prompt, image) => {
        const scanSummary = scanWorkspacePath(session.workspace_path);

        let promptCoach = `Scanned structure of the workspace:\n${scanSummary}\n\nThe user asks/comments: "${prompt}".`;

        if (session.learning_mode) {
            const rules = await getCorporateRules();
            promptCoach += `\n\n[MODE: LEARNING] 
            Return ONLY a valid JSON object. No other text.
            Structure:
            {
              "summary": "String",
              "insights": [
                { 
                  "title": "String", 
                  "description": "String", 
                  "isImprovement": boolean, 
                  "actionable": "String or null" 
                }
              ]
            }
            Rules to evaluate: ${rules}.
            Only set 'isImprovement' to true if it requires developer action to improve the code.`;
        } else {
            promptCoach += `\n\nExplain the structure and dependencies. Confirm understanding.`;
        }

        const result = await ejecutarAgente(agentCoach, promptCoach, session.workspace_path, session.language, session.user_id, image, session.id);

        return { workspace_context: result, current_phase: 'ANALYST' };
    },

    ANALYST: async (session, prompt, image) => {
        const promptAnalyst = `Context: ${session.workspace_context}\nRequirements: "${prompt}". Redacta una especificación técnica.`;
        const result = await ejecutarAgente(agentAnalyst, promptAnalyst, session.workspace_path, session.language, session.user_id, image, session.id);

        emitStatus('AgentAnalyst', 'Especificación lista para revisión.', 'require_confirmation_phase', {
            actionId: `phase_${Date.now()}`,
            requestedPhase: 'DEVELOPER',
            assignedAgent: 'AgentAnalyst',
            currentSpec: result
        });

        return { especificacion_feature: result, current_phase: 'DEVELOPER' };
    },

    DEVELOPER: async (session, prompt, image) => {
        const promptDev = `Context: ${session.workspace_context}\nSpec: ${session.especificacion_feature}\nFeedback: "${prompt}". Implement accurately.`;
        await ejecutarAgente(agentDeveloper, promptDev, session.workspace_path, session.language, session.user_id, image, session.id);
        return { current_phase: 'COACH' };
    },

    VALIDATOR: async (session, prompt, image) => {
        const promptVal = `Context: ${session.workspace_context}\nSpec: ${session.especificacion_feature}\nVerification: "${prompt}".`;
        await ejecutarAgente(agentValidator, promptVal, session.workspace_path, session.language, session.user_id, image, session.id);
        return { current_phase: 'RELEASE' };
    },

    RELEASE: async (session, prompt, image) => {
        const promptRelease = `Context: ${session.workspace_context}\nSpec: ${session.especificacion_feature}\nRelease: "${prompt}".`;
        await ejecutarAgente(agentReleaseManager, promptRelease, session.workspace_path, session.language, session.user_id, image, session.id);
        return { current_phase: 'COACH' };
    }
};

export async function runLearningMode(session: DevSession, prompt: string, image?: string) {
    if (!session.learning_mode) return;
    const promptSocrates = `Context: ${session.workspace_context}. Provide Socratic micro-learning. Language: ${session.language}`;
    emitStatus('AgentSocrates', `Iniciando momento de reflexión...`, 'info');
    await ejecutarAgente(agentSocrates, promptSocrates, session.workspace_path, session.language, session.user_id, image, session.id);
}