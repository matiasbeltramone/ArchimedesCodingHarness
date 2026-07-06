import express from 'express';
import cors from 'cors';
import { initDb, getTelemetryData, pool } from './db.ts';
import { SessionService } from './src/services/session.service.ts';
import { PhaseHandlers, runLearningMode } from './src/orchestrator/phase.runner.ts';
import { clearUpdatesQueue, emitStatus, pendingResolvers } from './events.ts';
import { setActiveWorkspacePath, getActiveWorkspacePath } from './tools.ts';
import { activeAbortControllers, setShouldAbortExecution } from './llm.ts';
import { requireAuth, AuthRequest, requireAdmin } from './src/middlewares/auth.middleware.ts';
import { AuthService } from './src/services/auth.service.ts';

initDb().catch(err => console.error('Error initializing db:', err));

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Helper para nombres
const getOrchestratorName = (lang: string) => lang === 'es' ? 'Orquestador' : 'Orchestrator';

// ==========================================
// AUTH ROUTES (PÚBLICAS)
// ==========================================
app.post('/auth/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    res.json(await AuthService.register(email, password));
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    res.json(await AuthService.login(email, password));
  } catch (err: any) { res.status(401).json({ error: err.message }); }
});

// ==========================================
// API ROUTES (PROTEGIDAS)
// ==========================================

app.get('/events', requireAuth, (req, res) => {
  res.json(clearUpdatesQueue());
});

app.get('/telemetry', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    const data = await getTelemetryData(req.user!.userId, isAdmin);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/admin/users', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const usersRes = await pool.query('SELECT id, email, role, created_at FROM users ORDER BY id ASC');
    res.json(usersRes.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/admin/sessions', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sessionsRes = await pool.query(`
      SELECT ds.id, ds.user_id, u.email, ds.workspace_path, ds.current_phase, ds.learning_mode, ds.updated_at
      FROM dev_sessions ds
      JOIN users u ON ds.user_id = u.id
      ORDER BY ds.updated_at DESC
    `);
    res.json(sessionsRes.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/users/role', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { userId, role } = req.body;
    if (!userId || !role) {
      return res.status(400).json({ error: 'Faltan parámetros' });
    }
    if (role !== 'admin' && role !== 'user') {
      return res.status(400).json({ error: 'Rol inválido' });
    }
    if (Number(userId) === req.user!.userId) {
      return res.status(400).json({ error: 'No puedes cambiar tu propio rol' });
    }
    await pool.query('UPDATE users SET role = $1 WHERE id = $2', [role, userId]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/state', requireAuth, async (req: AuthRequest, res) => {
  const session = await SessionService.getOrCreateSession(req.user!.userId, getActiveWorkspacePath());
  res.json(session);
});

app.post('/language', requireAuth, async (req: AuthRequest, res) => {
  const { lang } = req.body;
  const session = await SessionService.setLanguage(req.user!.userId, getActiveWorkspacePath(), lang);
  emitStatus(getOrchestratorName(session.language), lang === 'es' ? `Idioma: Español` : `Language: English`, 'info');
  res.json({ success: true, language: lang });
});

app.post('/learning-mode', requireAuth, async (req: AuthRequest, res) => {
  const { active } = req.body;
  const session = await SessionService.setLearningMode(req.user!.userId, getActiveWorkspacePath(), active);
  emitStatus(getOrchestratorName(session.language), `Learning Mode: ${active}`, 'info');
  res.json({ success: true, learningMode: active });
});

app.post('/phase/transition', requireAuth, async (req: AuthRequest, res) => {
  const { phase } = req.body;
  const session = await SessionService.transitionPhase(req.user!.userId, getActiveWorkspacePath(), phase);
  emitStatus(getOrchestratorName(session.language), `Phase: ${phase}`, 'success');
  res.json({ success: true, currentPhase: phase });
});

app.post('/approve', requireAuth, (req, res) => {
  const { actionId, approved, feedback } = req.body;
  const resolve = pendingResolvers.get(actionId);
  if (resolve) {
    resolve(approved, feedback);
    pendingResolvers.delete(actionId);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Action not found' });
  }
});

app.post('/chat/stop', requireAuth, (req, res) => {
  setShouldAbortExecution(true);
  activeAbortControllers.forEach(c => c.abort());
  activeAbortControllers.clear();
  res.json({ success: true });
});

app.post('/workspace/setup', requireAuth, (req: AuthRequest, res) => {
  const { workspacePath } = req.body;
  if (workspacePath) setActiveWorkspacePath(workspacePath);
  res.json({ status: 'processing' });

  (async () => {
    try {
      const session = await SessionService.getOrCreateSession(req.user!.userId, getActiveWorkspacePath());
      const handler = PhaseHandlers['COACH'];
      const updates = await handler(session, "Initialize workspace scan.");
      await SessionService.updateSession(req.user!.userId, session.workspace_path, updates);
      emitStatus('AgentCoach', 'Workspace scan complete.', 'finish_success');
    } catch (err: any) {
      emitStatus('System', `Error: ${err.message}`, 'finish_error');
    }
  })();
});

app.post('/chat', requireAuth, (req: AuthRequest, res) => {
  const { prompt, workspacePath, image } = req.body;
  if (workspacePath) setActiveWorkspacePath(workspacePath);
  res.json({ status: 'processing' });

  (async () => {
    try {
      const session = await SessionService.getOrCreateSession(req.user!.userId, getActiveWorkspacePath());
      const handler = PhaseHandlers[session.current_phase];

      const updates = await handler(session, prompt, image);
      const updatedSession = await SessionService.updateSession(req.user!.userId, session.workspace_path, updates);

      if (updatedSession.learning_mode) {
        await runLearningMode(updatedSession, prompt, image);
      }
      emitStatus(getOrchestratorName(session.language), 'Phase completed.', 'finish_success');
    } catch (err: any) {
      emitStatus('System', `Error: ${err.message}`, 'finish_error');
    }
  })();
});

export function startServer(port: number = 8080) {
  app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
}