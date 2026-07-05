import express from 'express';
import cors from 'cors';
import { initDb, getTelemetryData } from './db.js';
import { SessionService } from './src/services/session.service.js';
import { PhaseHandlers, runLearningMode } from './src/orchestrator/phase.runner.js';
import {
  clearUpdatesQueue,
  emitStatus,
  pendingResolvers
} from './events.js';
import { setActiveWorkspacePath, getActiveWorkspacePath } from './tools.js';
import { activeAbortControllers, setShouldAbortExecution } from './llm.js';

// Inicializar DB al arrancar
initDb().catch(err => console.error('Error initializing db on startup:', err));

function getOrchestratorName(lang: string): string {
  return lang === 'es' ? 'Orquestador' : 'Orchestrator';
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// ==========================================
// ENDPOINTS DE ESTADO Y CONFIGURACIÓN
// ==========================================

app.get('/events', (req, res) => {
  res.json(clearUpdatesQueue());
});

app.get('/state', async (req, res) => {
  const currentPath = getActiveWorkspacePath();
  const session = await SessionService.getOrCreateSession(currentPath);
  res.json(session);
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
    const currentPath = getActiveWorkspacePath();
    await SessionService.setLanguage(currentPath, lang);

    const orchestrator = getOrchestratorName(lang);
    const msg = lang === 'es' ? `Idioma cambiado a Español 🇪🇸` : `Language changed to English 🇬🇧`;
    emitStatus(orchestrator, msg, 'info');

    res.json({ success: true, language: lang });
  } else {
    res.status(400).json({ error: 'Language not supported' });
  }
});

app.post('/learning-mode', async (req, res) => {
  const { active } = req.body;
  if (typeof active === 'boolean') {
    const currentPath = getActiveWorkspacePath();
    const session = await SessionService.setLearningMode(currentPath, active);

    const orchestrator = getOrchestratorName(session.language);
    const msg = session.language === 'es'
      ? `Modo aprendizaje (Learning Mode) ${active ? 'activado 🎓' : 'desactivado 🛑'}`
      : `Learning Mode ${active ? 'activated 🎓' : 'disabled 🛑'}`;
    emitStatus(orchestrator, msg, 'info');

    res.json({ success: true, learningMode: active });
  } else {
    res.status(400).json({ error: 'Parámetro active no válido' });
  }
});

app.post('/phase/transition', async (req, res) => {
  const { phase } = req.body;
  if (['COACH', 'ANALYST', 'DEVELOPER', 'VALIDATOR', 'RELEASE'].includes(phase)) {
    const currentPath = getActiveWorkspacePath();
    const session = await SessionService.updateSession(currentPath, { current_phase: phase });

    const orchestrator = getOrchestratorName(session.language);
    const msg = session.language === 'es'
      ? `Transición manual exitosa a: ${phase}`
      : `Successful manual phase transition to: ${phase}`;
    emitStatus(orchestrator, msg, 'success');

    res.json({ success: true, currentPhase: phase });
  } else {
    res.status(400).json({ error: 'Fase no válida' });
  }
});

// ==========================================
// ENDPOINTS DE CONTROL E INTERACCIÓN
// ==========================================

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

app.post('/chat/stop', (req, res) => {
  setShouldAbortExecution(true);
  for (const controller of activeAbortControllers) {
    try { controller.abort(); } catch (e) { console.error('Error aborting:', e); }
  }
  activeAbortControllers.clear();

  // Obtenemos idioma asumiendo que el cliente configuró el path
  SessionService.getOrCreateSession(getActiveWorkspacePath()).then(session => {
    const msg = session.language === 'es'
      ? 'Solicitud de cancelación recibida. Deteniendo la ejecución...'
      : 'Cancellation request received. Stopping execution...';
    emitStatus(getOrchestratorName(session.language), msg, 'warning');
  });

  res.json({ success: true });
});

app.post('/workspace/setup', (req, res) => {
  const { workspacePath } = req.body;
  if (workspacePath) setActiveWorkspacePath(workspacePath);

  res.json({ status: 'processing' });

  (async () => {
    try {
      const currentPath = getActiveWorkspacePath();
      const session = await SessionService.getOrCreateSession(currentPath);
      const orchestrator = getOrchestratorName(session.language);

      emitStatus(orchestrator, `Analizando workspace en: ${currentPath}...`, 'action');

      // Forzamos la fase inicial
      const handler = PhaseHandlers['COACH'];
      const sessionUpdates = await handler(session, "Please analyze my workspace configuration.");
      await SessionService.updateSession(currentPath, sessionUpdates);

      const finishMsg = session.language === 'es'
        ? `¡Workspace analizado con éxito! Listo para tu solicitud.`
        : `Workspace analyzed successfully! Ready for your request.`;
      emitStatus(orchestrator, finishMsg, 'finish_success');
    } catch (err: any) {
      emitStatus('System', `Error en setup: ${err.message}`, 'finish_error');
    }
  })();
});

app.post('/chat', (req, res) => {
  const { prompt, workspacePath, image } = req.body;
  if (workspacePath) setActiveWorkspacePath(workspacePath);

  res.json({ status: 'processing' });

  (async () => {
    try {
      const currentPath = getActiveWorkspacePath();
      const session = await SessionService.getOrCreateSession(currentPath);
      const orchestrator = getOrchestratorName(session.language);

      const handler = PhaseHandlers[session.current_phase];
      if (!handler) {
        throw new Error(`Handler not implemented for phase: ${session.current_phase}`);
      }

      emitStatus(orchestrator, `Ejecutando fase: ${session.current_phase}...`, 'action');

      // Ejecutar la fase actual
      const sessionUpdates = await handler(session, prompt, image);
      const updatedSession = await SessionService.updateSession(currentPath, sessionUpdates);

      // Ejecutar modo aprendizaje si está activo
      if (updatedSession.learning_mode) {
        await runLearningMode(updatedSession, prompt, image);
      }

      const successMsg = session.language === 'es'
        ? `Fase ${session.current_phase} completada con éxito.`
        : `Phase ${session.current_phase} completed successfully.`;
      emitStatus(orchestrator, successMsg, 'finish_success');

    } catch (err: any) {
      emitStatus('System', `Fallo ejecutando la fase: ${err.message}`, 'finish_error');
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