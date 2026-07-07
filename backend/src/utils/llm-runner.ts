import { LlmAgent, InMemoryRunner } from '@google/adk';
import {
    emitStatus,
    startTrackingRun,
    recordThought,
    finishTrackingRun,
    recordReasoning
} from '../../events.js';
import { createAgentRun, updateAgentRun, logAgentEvent } from '../../db.js';
import { getShouldAbortExecution, setShouldAbortExecution } from '../../llm.js';
import { clearReadCache, setActiveUserId, setActiveWorkspacePath } from '../../tools.js';

function getOrchestratorName(lang: string): string {
    return lang === 'es' ? 'Orquestador' : 'Orchestrator';
}

function detectLoop(history: string[]): boolean {
    if (history.length < 3) return false;
    
    // 1. Check for 3 consecutive identical calls
    const last = history[history.length - 1];
    if (history.slice(-3).every(h => h === last)) {
        return true;
    }

    // 2. Check for repeating pattern of length 2 (e.g. A, B, A, B, A, B)
    if (history.length >= 6) {
        const len = history.length;
        const p1 = history[len - 1];
        const p2 = history[len - 2];
        if (history[len - 3] === p1 && history[len - 4] === p2 &&
            history[len - 5] === p1 && history[len - 6] === p2) {
            return true;
        }
    }

    // 3. Check for repeating pattern of length 3 (e.g. A, B, C, A, B, C, A, B, C)
    if (history.length >= 9) {
        const len = history.length;
        const p1 = history[len - 1];
        const p2 = history[len - 2];
        const p3 = history[len - 3];
        if (history[len - 4] === p1 && history[len - 5] === p2 && history[len - 6] === p3 &&
            history[len - 7] === p1 && history[len - 8] === p2 && history[len - 9] === p3) {
            return true;
        }
    }

    return false;
}

export async function ejecutarAgente(
    agent: LlmAgent,
    prompt: string,
    workspacePath: string,
    language: string,
    userId: number,
    image?: string,
    sessionId?: number
): Promise<string> {
    clearReadCache();
    setShouldAbortExecution(false);
    setActiveUserId(userId);
    setActiveWorkspacePath(workspacePath);

    const orchestrator = getOrchestratorName(language);
    const initMsg = language === 'es'
        ? `Iniciando tarea de ${agent.name}...`
        : `Starting task for ${agent.name}...`;

    emitStatus(orchestrator, initMsg, 'action');

    // Now we use the injected workspacePath, not the global one
    const runId = await createAgentRun({
        user_id: userId,
        workspace_path: workspacePath,
        agent_name: agent.name,
        prompt,
        session_id: sessionId
    });

    startTrackingRun(agent.name);
    const thoughtStart = Date.now();
    let firstResponseReceived = false;

    const runner = new InMemoryRunner({ agent, appName: 'multi_agent_app' });
    const parts: any[] = [{ text: prompt }];

    if (image) {
        const match = image.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
            parts.push({
                inlineData: {
                    mimeType: match[1],
                    data: match[2]
                }
            });
        } else {
            parts.push({
                inlineData: {
                    mimeType: 'image/jpeg',
                    data: image
                }
            });
        }
    }
    const userMessage = { role: 'user', parts };

    let finalResponse = '';
    let turnCount = 0;
    let maxTurns = 30; // Default max turns for agents

    if (agent.name === 'AgentCoach' || agent.name === 'AgentAnalyst') {
        maxTurns = 15;
    } else if (agent.name === 'AgentDeveloper') {
        maxTurns = 60;
    }

    const toolCallHistory: string[] = [];

    try {
        for await (const event of runner.runEphemeral({
            userId: 'user_123',
            newMessage: userMessage
        })) {
            if (getShouldAbortExecution()) {
                setShouldAbortExecution(false);
                const abortWarning = language === 'es'
                    ? `[Cancelado] La ejecución del agente fue cancelada por el usuario.`
                    : `[Cancelled] Agent execution was cancelled by the user.`;
                emitStatus(agent.name, abortWarning, 'error');
                await logAgentEvent(runId, { event_type: 'error', message: abortWarning });
                await updateAgentRun(runId, { response: finalResponse, status: 'aborted', turns_count: turnCount });
                throw new Error(abortWarning);
            }

            if (!firstResponseReceived) {
                firstResponseReceived = true;
                recordThought(Date.now() - thoughtStart);
            }
            console.log(`[${agent.name} EVENT]:`, JSON.stringify(event));

            // Only increment the real turn counter of the model's interaction.
            // Intermediate streaming chunks (event.partial === true) or tool response events (which do not have content or toolCalls) are not counted.
            const isModelResponse = event && (
                ((event as any).content && (event as any).partial !== true) ||
                ((event as any).actions && (event as any).actions.toolCalls && (event as any).actions.toolCalls.length > 0)
            );

            if (isModelResponse) {
                turnCount++;
                if (turnCount > maxTurns) {
                    const loopWarning = language === 'es'
                        ? `[Bucle Detectado] El agente ${agent.name} ha alcanzado el límite de ${maxTurns} turnos. Deteniendo la ejecución para evitar consumo infinito.`
                        : `[Loop Detected] Agent ${agent.name} reached the threshold of ${maxTurns} turns. Halting execution to prevent infinite loop.`;
                    emitStatus(agent.name, loopWarning, 'error');
                    await logAgentEvent(runId, { event_type: 'error', message: loopWarning });
                    await updateAgentRun(runId, { response: finalResponse, status: 'error', turns_count: turnCount });
                    throw new Error(loopWarning);
                }
            }

            // 1. Process thoughts/reasoning and texts
            if (event && (event as any).content && (event as any).content.parts) {
                for (const part of (event as any).content.parts) {
                    if (part.thought && part.text) {
                        // Live reasoning
                        const reasoningStr = part.text.trim();
                        recordReasoning(reasoningStr);
                        await logAgentEvent(runId, { event_type: 'thought', message: reasoningStr });
                    } else if (part.text && !part.thought) {
                        const chunk = part.text.trim();
                        if (chunk.length > 0) {
                            // Concatenate chunks to build the full response
                            finalResponse = finalResponse ? `${finalResponse}\n${chunk}` : chunk;
                        }
                    }
                }
            }

            // 2. Process tool calls
            if (event && (event as any).actions && (event as any).actions.toolCalls) {
                for (const call of (event as any).actions.toolCalls) {
                    if (call.functionCall) {
                        const callMsg = language === 'es'
                            ? `Llamando herramienta: ${call.functionCall.name} con parámetros: ${JSON.stringify(call.functionCall.args)}`
                            : `Calling tool: ${call.functionCall.name} with parameters: ${JSON.stringify(call.functionCall.args)}`;
                        emitStatus(agent.name, callMsg, 'action');
                        await logAgentEvent(runId, {
                            event_type: 'tool_call',
                            message: callMsg,
                            meta: { name: call.functionCall.name, args: call.functionCall.args }
                        });

                        // Keep track of tool calls history to detect infinite loops
                        const callKey = `${call.functionCall.name}:${JSON.stringify(call.functionCall.args)}`;
                        toolCallHistory.push(callKey);
                        if (detectLoop(toolCallHistory)) {
                            const loopWarning = language === 'es'
                                ? `[Bucle Detectado] El agente ${agent.name} ha entrado en un bucle repetitivo de llamadas a herramientas.`
                                : `[Loop Detected] Agent ${agent.name} has entered a repetitive loop of tool calls.`;
                            emitStatus(agent.name, loopWarning, 'error');
                            await logAgentEvent(runId, { event_type: 'error', message: loopWarning });
                            await updateAgentRun(runId, { response: finalResponse, status: 'error', turns_count: turnCount });
                            throw new Error(loopWarning);
                        }
                    }
                }
            }

            // 3. Process tool responses
            if (event && (event as any).actions && (event as any).actions.toolResponses) {
                for (const resp of (event as any).actions.toolResponses) {
                    const respMsg = language === 'es'
                        ? `Respuesta de herramienta: ${JSON.stringify(resp.response || resp.output)}`
                        : `Tool response: ${JSON.stringify(resp.response || resp.output)}`;
                    emitStatus(agent.name, respMsg, 'info');
                    await logAgentEvent(runId, {
                        event_type: 'tool_response',
                        message: respMsg,
                        meta: { response: resp.response || resp.output }
                    });
                }
            }
        }

        // If the agent only called tools without generating a final text response,
        // produce a concise completion summary so the UI doesn't show a blank message.
        if (!finalResponse) {
            finalResponse = language === 'es'
                ? `✅ ${agent.name} completó la tarea en ${turnCount} turno(s). Las modificaciones han sido aplicadas.`
                : `✅ ${agent.name} completed the task in ${turnCount} turn(s). All modifications have been applied.`;
        }
        await updateAgentRun(runId, { response: finalResponse, status: 'success', turns_count: turnCount });
    } catch (err: any) {
        await updateAgentRun(runId, { response: finalResponse, status: 'error', turns_count: turnCount });
        throw err;
    }

    finishTrackingRun();
    emitStatus(agent.name, finalResponse, 'response', { runId });
    return finalResponse;
}