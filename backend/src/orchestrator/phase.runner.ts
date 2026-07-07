import { DevSession, getCorporateRules, createAgentRun, updateAgentRun } from '../../db.js';
import { agentCoach, agentAnalyst, agentDeveloper, agentSocrates, agentValidator, agentReleaseManager } from '../../agents.ts';
import { ejecutarAgente } from '../utils/llm-runner.js';
import { scanWorkspacePath } from '../../tools.js';
import { emitStatus, pendingResolvers } from '../../events.js';
import crypto from 'crypto';

export type PhaseHandler = (session: DevSession, prompt: string, image?: string) => Promise<Partial<DevSession>>;

export const PhaseHandlers: Record<string, PhaseHandler> = {
    COACH: async (session, prompt, image) => {
        const scanSummary = scanWorkspacePath(session.workspace_path);
        const currentHash = crypto.createHash('sha256').update(scanSummary).digest('hex');

        // Check if we have a cached analysis and the workspace hash matches
        const cachedHash = session.file_cache?.workspace_scan_hash;
        const hasCachedInsights = session.workspace_context && session.workspace_context.includes('"insights":');
        const shouldBypassCache = session.learning_mode && !hasCachedInsights;

        if (cachedHash === currentHash && session.workspace_context && !shouldBypassCache) {
            emitStatus('AgentCoach', 'Checking workspace modifications...', 'action');
            emitStatus('AgentCoach', 'No changes detected in workspace. Context restored from database cache.', 'info');
            
            // Create agent run entry for history/telemetry
            const runId = await createAgentRun({
                user_id: session.user_id,
                workspace_path: session.workspace_path,
                agent_name: 'AgentCoach',
                prompt: 'Workspace Scan (Cached: No modifications)',
                session_id: session.id
            });
            
            const cachedAnalysis = session.workspace_context;
            
            await updateAgentRun(runId, {
                response: cachedAnalysis,
                status: 'success',
                turns_count: 0
            });
            
            // Emit the response event so the UI displays it
            emitStatus('AgentCoach', cachedAnalysis, 'response', { runId });
            
            return { current_phase: 'ANALYST' };
        }

        emitStatus('AgentCoach', 'Workspace modification or first run detected. Performing deep analysis...', 'action');

        let promptCoach = `Scanned structure of the workspace:\n${scanSummary}\n\nThe user asks/comments: "${prompt}".`;

        if (session.workspace_context) {
            promptCoach += `\n\n[INTELLIGENCE SYSTEM - COMPARE WORKSPACE CHANGES]:
We have detected changes in the workspace files, configurations, or dependencies since the last analysis.
Here is the previous workspace analysis:\n${session.workspace_context}

Please:
1. Compare the new scanned structure and dependencies against the previous workspace analysis.
2. Identify specifically what changed (e.g., added/removed dependencies, new folders/files, config changes) and start your response with a clear "🔄 WORKSPACE CHANGES DETECTED" section summarizing these diffs.
3. Update and consolidate the entire architectural evaluation with the new changes, keeping it exceptionally structured, clean, and professional.`;
        }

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

        // Add format guidelines to avoid chaotic walls of text
        promptCoach += `\n\nFormatting guidelines:
- Use clear Markdown headings (e.g., ## Architectural Baseline, ## Tech Stack, ## Component Breakdown).
- Keep descriptions concise, utilizing lists, key-value highlights, or bullet points. Avoid long paragraphs.
- Highlight folders or key files in code tags.`;

        const result = await ejecutarAgente(agentCoach, promptCoach, session.workspace_path, session.language, session.user_id, image, session.id);
        
        // Save the new hash to the file cache
        const newFileCache = {
            ...(session.file_cache || {}),
            workspace_scan_hash: currentHash
        };

        return { 
            workspace_context: result, 
            current_phase: 'ANALYST',
            file_cache: newFileCache
        };
    },
    ANALYST: async (session, prompt, image) => {
        const promptAnalyst = `Context: ${session.workspace_context}\nRequirements: "${prompt}". Draft a detailed technical specification.`;
        let result = await ejecutarAgente(agentAnalyst, promptAnalyst, session.workspace_path, session.language, session.user_id, image, session.id);

        const actionId = `phase_${Date.now()}`;
        const approved = await new Promise<boolean>((resolve) => {
            pendingResolvers.set(actionId, (appr, feedback) => {
                // Only override the spec if the user actually provided non-empty feedback/edits
                if (feedback && feedback.trim().length > 0) {
                    result = feedback;
                }
                resolve(appr);
            });

            emitStatus('AgentAnalyst', 'Specification ready for review.', 'require_confirmation_phase', {
                actionId,
                requestedPhase: 'DEVELOPER',
                assignedAgent: 'AgentAnalyst',
                currentSpec: result
            });
        });

        if (!approved) {
            throw new Error('Phase transition rejected by user');
        }

        // Emit the final (possibly edited) spec as a response so it persists in chat history
        emitStatus('AgentAnalyst', `✅ Technical specification approved. Handing off to developer.\n\n---\n\n${result}`, 'response');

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
    emitStatus('AgentSocrates', `Initiating reflection moment...`, 'info');
    await ejecutarAgente(agentSocrates, promptSocrates, session.workspace_path, session.language, session.user_id, image, session.id);
}