import { DevSession } from '../../db.js';
import { agentCoach, agentAnalyst, agentDeveloper, agentSocrates, agentValidator, agentReleaseManager } from '../../agents.js'; // Ajusta el path a tu agent.ts
import { ejecutarAgente } from '../utils/llm-runner.js';
import { scanWorkspacePath } from '../../tools.js';
import { emitStatus } from '../../events.js';

export type PhaseHandler = (session: DevSession, prompt: string, image?: string) => Promise<Partial<DevSession>>;

export const PhaseHandlers: Record<string, PhaseHandler> = {

    COACH: async (session, prompt, image) => {
        const scanSummary = scanWorkspacePath(session.workspace_path);
        const promptCoach = `Scanned structure of the workspace:\n${scanSummary}\n\nThe user asks/comments: "${prompt}". Explain the structure and respond in ${session.language === 'es' ? 'Spanish' : 'English'}. Your response MUST begin by confirming that you understand the files, dependencies, and structure of this project. Do not mention technologies unless they are actually present in the scanned structure above.`;

        const result = await ejecutarAgente(agentCoach, promptCoach, session.workspace_path, session.language, session.user_id, image, session.id);

        // Retornamos el nuevo estado que se guardará en BD
        return {
            workspace_context: result,
            current_phase: 'ANALYST' // Preparamos la siguiente fase
        };
    },

    ANALYST: async (session, prompt, image) => {
        const promptAnalyst = `Context of Workspace: ${session.workspace_context}\nUser requirements for the feature: "${prompt}". Elaborate or edit the detailed technical specifications in ${session.language === 'es' ? 'Spanish' : 'English'}.`;

        const result = await ejecutarAgente(agentAnalyst, promptAnalyst, session.workspace_path, session.language, session.user_id, image, session.id);

        return {
            especificacion_feature: result,
            current_phase: 'DEVELOPER'
        };
    },

    DEVELOPER: async (session, prompt, image) => {
        const promptDev = `Context of Workspace: ${session.workspace_context}\nFeature to build: ${session.especificacion_feature}\nUser development feedback: "${prompt}". Implement the solution accurately. Make sure code comments/documentation you write are strictly in English as per rules.`;

        await ejecutarAgente(agentDeveloper, promptDev, session.workspace_path, session.language, session.user_id, image, session.id);

        // El Developer no cambia el contexto de texto en la BD, pero avanza la fase
        return {
            current_phase: 'VALIDATOR'
        };
    },

    VALIDATOR: async (session, prompt, image) => {
        const promptVal = `Context of Workspace: ${session.workspace_context}\nSpecification: ${session.especificacion_feature}\nValidation prompt: "${prompt}". Verify the implementation and ensure all tests and lint checks pass.`;

        await ejecutarAgente(agentValidator, promptVal, session.workspace_path, session.language, session.user_id, image, session.id);

        return {
            current_phase: 'RELEASE'
        };
    },

    RELEASE: async (session, prompt, image) => {
        const promptRelease = `Context of Workspace: ${session.workspace_context}\nSpecification: ${session.especificacion_feature}\nRelease prompt: "${prompt}". Bump the package version, update CHANGELOG.md, and document the changes.`;

        await ejecutarAgente(agentReleaseManager, promptRelease, session.workspace_path, session.language, session.user_id, image, session.id);

        return {
            current_phase: 'COACH' // Loop back to the beginning
        };
    }
};

/**
 * Función auxiliar para correr el modo aprendizaje (AgentSocrates) 
 * independientemente de la fase actual.
 */
export async function runLearningMode(session: DevSession, prompt: string, image?: string) {
    const promptSocrates = `Context of Workspace: ${session.workspace_context}
Active Phase: ${session.current_phase}
Specification: ${session.especificacion_feature}
User input: "${prompt}"

Based on the active phase and context, provide a brief micro-learning moment. Explain an underlying software development concept or design pattern, and ask one or two thought-provoking Socratic questions. Explain the concept in English, but you can introduce it in ${session.language === 'es' ? 'Spanish' : 'English'} to match user language.`;

    emitStatus('Orchestrator', `Iniciando momento de aprendizaje con AgentSocrates...`, 'action');
    await ejecutarAgente(agentSocrates, promptSocrates, session.workspace_path, session.language, session.user_id, image, session.id);
}