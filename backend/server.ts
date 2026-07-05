import express from 'express';
import cors from 'cors';
import { InMemoryRunner, LlmAgent } from '@google/adk';
import * as path from 'path';
import * as fs from 'fs';
import { 
  updatesQueue, 
  emitStatus, 
  clearUpdatesQueue, 
  pendingResolvers, 
  startTrackingRun, 
  recordThought, 
  finishTrackingRun 
} from './events.js';
import { setActiveWorkspacePath, getActiveWorkspacePath, clearReadCache } from './tools.js';
import {
  agentCoach,
  agentGitFlowManager,
  agentAnalyst,
  agentDeveloper,
  agentCodeReviewer,
  agentValidator,
  agentReleaseManager,
  agentSocrates
} from './agents.js';
import { saveSession, loadSession, initDb, createAgentRun, updateAgentRun, logAgentEvent, getTelemetryData } from './db.js';
import { activeAbortControllers, setShouldAbortExecution, getShouldAbortExecution } from './llm.js';

// Initialize Database connection/table
initDb().catch(err => console.error('Error initializing db on startup:', err));

// Global development session state
let currentPhase = 'COACH'; // COACH, ANALYST, DEVELOPER, VALIDATOR, RELEASE
let learningMode = false; // learning mode toggle
let workspaceContext = '';
let especificacionFeature = '';
let language = 'es'; // 'es' or 'en'

async function persistCurrentState() {
  const currentPath = getActiveWorkspacePath();
  if (currentPath) {
    await saveSession({
      workspace_path: currentPath,
      current_phase: currentPhase,
      learning_mode: learningMode,
      workspace_context: workspaceContext,
      especificacion_feature: especificacionFeature,
      language
    });
  }
}

async function syncStateFromDb() {
  const currentPath = getActiveWorkspacePath();
  if (currentPath) {
    const saved = await loadSession(currentPath);
    if (saved) {
      currentPhase = saved.current_phase;
      learningMode = saved.learning_mode;
      workspaceContext = saved.workspace_context;
      especificacionFeature = saved.especificacion_feature;
      language = saved.language;
      console.log(`[PostgreSQL] Restored state from database for: ${currentPath}`);
      return true;
    }
  }
  return false;
}

function getOrchestratorName(): string {
  return language === 'es' ? 'Orquestador' : 'Orchestrator';
}

function scanWorkspacePath(dirPath: string): string {
  try {
    const resolvedPath = path.resolve(dirPath);
    if (!fs.existsSync(resolvedPath)) {
      return `Directory does not exist: ${resolvedPath}`;
    }
    const files = fs.readdirSync(resolvedPath);
    let summary = `Workspace Path: ${resolvedPath}\nFiles and folders in root:\n` + files.map(f => `- ${f}`).join('\n');

    // Check for package.json
    const packageJsonPath = path.join(resolvedPath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
        summary += `\n\nFound package.json. Name: ${pkg.name || 'N/A'}, Version: ${pkg.version || 'N/A'}`;
        summary += `\nDependencies: ${JSON.stringify(pkg.dependencies || {})}`;
        summary += `\nDevDependencies: ${JSON.stringify(pkg.devDependencies || {})}`;
      } catch (e: any) {
        summary += `\n\nFound package.json, but failed to parse: ${e.message}`;
      }
    }

    // Check for requirements.txt
    const reqPath = path.join(resolvedPath, 'requirements.txt');
    if (fs.existsSync(reqPath)) {
      const reqs = fs.readFileSync(reqPath, 'utf-8');
      summary += `\n\nFound requirements.txt:\n${reqs}`;
    }

    return summary;
  } catch (err: any) {
    return `Error scanning workspace: ${err.message}`;
  }
}

async function ejecutarAgente(agent: LlmAgent, prompt: string, image?: string): Promise<string> {
  clearReadCache();
  setShouldAbortExecution(false);
  const orchestrator = getOrchestratorName();
  const initMsg = language === 'es' 
    ? `Iniciando tarea de ${agent.name}...` 
    : `Starting task for ${agent.name}...`;
  emitStatus(orchestrator, initMsg, 'action');

  const runId = await createAgentRun({
    workspace_path: getActiveWorkspacePath(),
    agent_name: agent.name,
    prompt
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
  let maxTurns = 5;
  if (agent.name === 'AgentCoach' || agent.name === 'AgentAnalyst') {
    maxTurns = 4;
  } else if (agent.name === 'AgentDeveloper') {
    maxTurns = 10;
  }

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

      // 1. Process thoughts/reasoning and texts
      if (event && (event as any).content && (event as any).content.parts) {
        for (const part of (event as any).content.parts) {
          if (part.thought && part.text) {
            // Live reasoning
            const reasoningStr = part.text.trim();
            emitStatus(agent.name, `Reasoning: ${reasoningStr}`, 'info');
            await logAgentEvent(runId, { event_type: 'thought', message: reasoningStr });
          } else if (part.text && !part.thought) {
            const chunk = part.text.trim();
            if (chunk.length > 0) {
              finalResponse = chunk;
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

    await updateAgentRun(runId, { response: finalResponse, status: 'success', turns_count: turnCount });
  } catch (err: any) {
    await updateAgentRun(runId, { response: finalResponse, status: 'error', turns_count: turnCount });
    throw err;
  }

  finishTrackingRun();
  emitStatus(agent.name, finalResponse, 'response');
  return finalResponse;
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

app.get('/events', (req, res) => {
  res.json(clearUpdatesQueue());
});

app.get('/state', (req, res) => {
  res.json({ currentPhase, workspaceContext, especificacionFeature, learningMode, language });
});

app.get('/telemetry', async (req, res) => {
  try {
    const data = await getTelemetryData();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/language', async (req, res) => {
  const { lang } = req.body;
  if (['es', 'en'].includes(lang)) {
    language = lang;
    await persistCurrentState();
    const orchestrator = getOrchestratorName();
    const msg = language === 'es'
      ? `Idioma cambiado a Español 🇪🇸`
      : `Language changed to English 🇬🇧`;
    emitStatus(orchestrator, msg, 'info');
    res.json({ success: true, language });
  } else {
    res.status(400).json({ error: 'Language not supported' });
  }
});

app.post('/learning-mode', async (req, res) => {
  const { active } = req.body;
  if (typeof active === 'boolean') {
    learningMode = active;
    await persistCurrentState();
    const orchestrator = getOrchestratorName();
    const msg = language === 'es'
      ? `Modo aprendizaje (Learning Mode) ${learningMode ? 'activado 🎓' : 'desactivado 🛑'}`
      : `Learning Mode ${learningMode ? 'activated 🎓' : 'disabled 🛑'}`;
    emitStatus(orchestrator, msg, 'info');
    res.json({ success: true, learningMode });
  } else {
    res.status(400).json({ error: 'Parámetro active no válido' });
  }
});

app.post('/phase/transition', async (req, res) => {
  const { phase } = req.body;
  if (['COACH', 'ANALYST', 'DEVELOPER', 'VALIDATOR', 'RELEASE'].includes(phase)) {
    // Recover state from database before transitioning to have context
    await syncStateFromDb();

    currentPhase = phase;
    
    // Save updated phase transition back to database
    await persistCurrentState();

    const orchestrator = getOrchestratorName();
    const msg = language === 'es'
      ? `Transición de fase exitosa a: ${phase} (contexto recuperado de BD)`
      : `Successful phase transition to: ${phase} (context recovered from DB)`;
    emitStatus(orchestrator, msg, 'success');
    res.json({ success: true, currentPhase });
  } else {
    res.status(400).json({ error: 'Fase no válida' });
  }
});

app.post('/approve', (req, res) => {
  const { actionId, approved, feedback } = req.body;
  const resolve = pendingResolvers.get(actionId);
  if (resolve) {
    resolve(approved, feedback);
    pendingResolvers.delete(actionId);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Acción no encontrada o ya procesada' });
  }
});

app.post('/workspace/setup', (req, res) => {
  const { workspacePath } = req.body;
  if (workspacePath) {
    setActiveWorkspacePath(workspacePath);
    console.log(`[Workspace Setup] Workspace path set to: ${workspacePath}`);
  }

  res.json({ status: 'processing' });

  // Run initial scan in the background
  (async () => {
    try {
      const currentPath = getActiveWorkspacePath();
      
      // Try to recover state from database
      const hasSession = await syncStateFromDb();
      
      const actionMsg = language === 'es'
        ? `Analizando workspace en la ruta: ${currentPath}...`
        : `Analyzing workspace at path: ${currentPath}...`;
      emitStatus('AgentCoach', actionMsg, 'action');

      if (hasSession) {
        const restoreMsg = language === 'es'
          ? `Sesión de desarrollo recuperada de PostgreSQL. Fase actual: ${currentPhase}`
          : `Development session recovered from PostgreSQL. Current phase: ${currentPhase}`;
        emitStatus('AgentCoach', restoreMsg, 'info');
      }

      const scanSummary = scanWorkspacePath(currentPath);
      const promptCoach = `Here is the actual scanned structure of the workspace:\n${scanSummary}\n\nPerform a thorough analysis of this actual workspace based on these files and dependencies. Tell the user what kind of project this is, what technologies are present, and confirm in ${language === 'es' ? 'Spanish' : 'English'} that you understand the structure, libraries, and design. Do not list or talk about technologies (like React 19, Express, Python) unless they are actually present in the scanned structure above.`;
      const resCoach = await ejecutarAgente(agentCoach, promptCoach);
      workspaceContext = resCoach;
      
      // Save state to database
      await persistCurrentState();

      const finishMsg = language === 'es'
        ? `¡Workspace analizado con éxito! Listo para tu solicitud de feature o comandos.`
        : `Workspace analyzed successfully! Ready for your feature request or commands.`;
      emitStatus('AgentCoach', finishMsg, 'finish_success');
    } catch (err: any) {
      const errMsg = language === 'es'
        ? `Error analizando el workspace: ${err.message}`
        : `Error analyzing workspace: ${err.message}`;
      emitStatus('AgentCoach', errMsg, 'finish_error');
    }
  })();
});

app.post('/chat/stop', (req, res) => {
  setShouldAbortExecution(true);
  for (const controller of activeAbortControllers) {
    try {
      controller.abort();
    } catch (e) {
      console.error('Error aborting LLM request:', e);
    }
  }
  activeAbortControllers.clear();

  const msg = language === 'es'
    ? 'Solicitud de cancelación recibida. Deteniendo la ejecución...'
    : 'Cancellation request received. Stopping execution...';
  emitStatus(getOrchestratorName(), msg, 'warning');
  res.json({ success: true });
});

app.post('/chat', (req, res) => {
  const { prompt, workspacePath, image } = req.body;
  if (workspacePath) {
    setActiveWorkspacePath(workspacePath);
    console.log(`[Chat] Workspace path configurado en: ${getActiveWorkspacePath()}`);
  }

  res.json({ status: 'processing' });

  // Execute in background based on active phase
  (async () => {
    const orchestrator = getOrchestratorName();
    try {
      // Sync state from database before processing
      await syncStateFromDb();

      if (currentPhase === 'COACH') {
        const actionMsg = language === 'es'
          ? `El Coach está evaluando el workspace actual...`
          : `The Coach is evaluating the current workspace...`;
        emitStatus(orchestrator, actionMsg, 'action');
        const currentPath = getActiveWorkspacePath();
        const scanSummary = scanWorkspacePath(currentPath);
        const promptCoach = `Scanned structure of the workspace:\n${scanSummary}\n\nThe user asks/comments: "${prompt}". Explain the structure and respond in ${language === 'es' ? 'Spanish' : 'English'}. Your response MUST begin by confirming that you understand the files, dependencies, and structure of this project. Do not mention technologies (like React 19, Express, Python) unless they are actually present in the scanned structure above.`;
        const resCoach = await ejecutarAgente(agentCoach, promptCoach, image);
        workspaceContext = resCoach;
      }
      else if (currentPhase === 'ANALYST') {
        const actionMsg = language === 'es'
          ? `El Analista está elaborando la especificación técnica...`
          : `The Analyst is preparing the technical specification...`;
        emitStatus(orchestrator, actionMsg, 'action');
        const promptAnalyst = `Context of Workspace: ${workspaceContext}\nUser requirements for the feature: "${prompt}". Elaborate or edit the detailed technical specifications in ${language === 'es' ? 'Spanish' : 'English'}.`;
        const resAnalyst = await ejecutarAgente(agentAnalyst, promptAnalyst, image);
        especificacionFeature = resAnalyst;
      }
      else if (currentPhase === 'DEVELOPER') {
        // Step 1: Write/Modify Code
        const actionMsg = language === 'es'
          ? `El Desarrollador está aplicando cambios en el código...`
          : `The Developer is applying changes to the code...`;
        emitStatus(orchestrator, actionMsg, 'action');
        const promptDev = `Context of Workspace: ${workspaceContext}\nFeature to build: ${especificacionFeature}\nUser development feedback: "${prompt}". Implement the solution accurately. Make sure code comments/documentation you write are strictly in English as per rules.`;
        await ejecutarAgente(agentDeveloper, promptDev, image);

        // Step 2: Quality Review & Validation/Testing (DISABLED FOR NOW)
        /*
        const reviewMsg = language === 'es'
          ? `El Code Reviewer y Validator están revisando la calidad y ejecutando pruebas...`
          : `The Code Reviewer and Validator are reviewing the quality and running test suites...`;
        emitStatus(orchestrator, reviewMsg, 'action');
        const promptReview = `Review the code built based on the feature: ${especificacionFeature}. User feedback: "${prompt}". Provide review in ${language === 'es' ? 'Spanish' : 'English'}.`;
        await ejecutarAgente(agentCodeReviewer, promptReview, image);

        const promptVal = `Execute tests and validate workspace functionality. Requirement: ${especificacionFeature}. Additional feedback: "${prompt}". Provide feedback in ${language === 'es' ? 'Spanish' : 'English'}.`;
        await ejecutarAgente(agentValidator, promptVal, image);
        */

        // Step 3: Versioning & Committing Changes (DISABLED FOR NOW)
        /*
        const releaseMsg = language === 'es'
          ? `El ReleaseManager y GitFlowManager están finalizando la feature y versionado...`
          : `The ReleaseManager and GitFlowManager are finalizing the feature and versioning...`;
        emitStatus(orchestrator, releaseMsg, 'action');
        const promptRelease = `Determine the version bump and update package.json and CHANGELOG.md for the feature: ${especificacionFeature}. Provide explanations in ${language === 'es' ? 'Spanish' : 'English'} but keep CHANGELOG.md itself in English.`;
        await ejecutarAgente(agentReleaseManager, promptRelease, image);

        const promptGit = `Prepare and make the commit and merge following GitFlow conventions for: ${especificacionFeature}. Explain in ${language === 'es' ? 'Spanish' : 'English'}.`;
        await ejecutarAgente(agentGitFlowManager, promptGit, image);
        */
      }

      if (learningMode) {
        const actionMsg = language === 'es'
          ? `Iniciando momento de aprendizaje con AgentSocrates...`
          : `Starting learning moment with AgentSocrates...`;
        emitStatus(orchestrator, actionMsg, 'action');
        const promptSocrates = `Context of Workspace: ${workspaceContext}
Active Phase: ${currentPhase}
Specification: ${especificacionFeature}
User input: "${prompt}"

Based on the active phase and context, provide a brief micro-learning moment. Explain an underlying software development concept or design pattern, and ask one or two thought-provoking Socratic questions. Explain the concept in English, but you can introduce it in ${language === 'es' ? 'Spanish' : 'English'} to match user language.`;
        await ejecutarAgente(agentSocrates, promptSocrates, image);
      }

      // Persist state to PostgreSQL database
      await persistCurrentState();

      const successMsg = language === 'es'
        ? `Fase ${currentPhase} completada con éxito.`
        : `Phase ${currentPhase} completed successfully.`;
      emitStatus(orchestrator, successMsg, 'finish_success');
    } catch (err: any) {
      const failMsg = language === 'es'
        ? `Fallo ejecutando la fase ${currentPhase}: ${err.message}`
        : `Failed executing phase ${currentPhase}: ${err.message}`;
      emitStatus(orchestrator, failMsg, 'finish_error');
    }
  })();
});

export function startServer(port: number = 8080) {
  app.listen(port, () => {
    console.log(`============================================================`);
    console.log(`  Servidor Express TS iniciado en http://localhost:${port}`);
    console.log(`============================================================`);
  });
}
