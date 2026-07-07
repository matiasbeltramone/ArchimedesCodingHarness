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
            1. Provide your standard technical summary in Markdown.
            2. IF there are actionable improvements, append a JSON block at the very end:
            {
              "insights": [
                { "title": "String", "description": "String", "isImprovement": true, "actionable": "String" }
              ]
            }
            Do not include general stack evaluation in the JSON, ONLY actual improvements requiring developer action.`;
        } else {
            promptCoach += `\n\nExplain the structure and dependencies. Confirm understanding.`;
        }

        const result = await ejecutarAgente(agentCoach, promptCoach, session.workspace_path, session.language, session.user_id, image, session.id);
        return { workspace_context: result, current_phase: 'ANALYST' };
    },
    // ... (ANALYST, DEVELOPER, VALIDATOR, RELEASE remain the same)
};

export async function runLearningMode(session: DevSession, prompt: string, image?: string) {
    if (!session.learning_mode) return;
    const promptSocrates = `Context: ${session.workspace_context}. Provide Socratic micro-learning. Language: ${session.language}`;
    emitStatus('AgentSocrates', `Initiating reflection moment...`, 'info');
    await ejecutarAgente(agentSocrates, promptSocrates, session.workspace_path, session.language, session.user_id, image, session.id);
}