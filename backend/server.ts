import express from 'express';
import cors from 'cors';
import { initDb, getTelemetryData, pool, getSystemSetting, setSystemSetting, savePhaseFeedback, getFeedbackForRun, getAnalyticsData, getWellLitPaths, createWellLitPath, updateWellLitPath, deleteWellLitPath } from './db.ts';
import { SessionService } from './src/services/session.service.ts';
import { PhaseHandlers, runLearningMode } from './src/orchestrator/phase.runner.ts';
import { clearUpdatesQueue, emitStatus, pendingResolvers, resolveAllPending } from './events.ts';
import { setActiveWorkspacePath, getActiveWorkspacePath } from './tools.ts';
import { activeAbortControllers, setShouldAbortExecution } from './llm.ts';
import { requireAuth, AuthRequest, requireAdmin } from './src/middlewares/auth.middleware.ts';
import { AuthService } from './src/services/auth.service.ts';

initDb().catch(err => console.error('Error initializing db:', err));

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Helper for names
const getOrchestratorName = (lang: string) => lang === 'es' ? 'Orquestador' : 'Orchestrator';

// ==========================================
// AUTH ROUTES (PUBLIC)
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
// API ROUTES (PROTECTED)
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

// Feedback & Surveys
app.post('/feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { runId, sessionId, phase, rating, comment } = req.body;
    if (!phase || !rating) {
      return res.status(400).json({ error: 'Phase and Rating are required' });
    }
    if (rating !== 'good' && rating !== 'bad') {
      return res.status(400).json({ error: 'Rating must be either good or bad' });
    }
    const feedbackId = await savePhaseFeedback({
      run_id: runId ? Number(runId) : undefined,
      session_id: sessionId ? Number(sessionId) : undefined,
      user_id: req.user!.userId,
      phase,
      rating,
      comment
    });
    res.json({ success: true, feedbackId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/feedback/run/:runId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const runId = Number(req.params.runId);
    const feedback = await getFeedbackForRun(runId, req.user!.userId);
    res.json({ feedback });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/admin/analytics', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const analytics = await getAnalyticsData();
    res.json(analytics);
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
      return res.status(400).json({ error: 'Missing parameters' });
    }
    if (role !== 'admin' && role !== 'user') {
      return res.status(400).json({ error: 'Invalid role' });
    }
    if (Number(userId) === req.user!.userId) {
      return res.status(400).json({ error: 'You cannot change your own role' });
    }
    await pool.query('UPDATE users SET role = $1 WHERE id = $2', [role, userId]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/state', requireAuth, async (req: AuthRequest, res) => {
  const sessionId = req.query.sessionId ? Number(req.query.sessionId) : undefined;
  const session = await SessionService.getOrCreateSession(req.user!.userId, getActiveWorkspacePath(), 'es', sessionId);
  if (session && session.workspace_path) {
    setActiveWorkspacePath(session.workspace_path);
  }
  res.json(session);
});

app.get('/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionsRes = await pool.query(`
      SELECT id, user_id, workspace_path, current_phase, learning_mode, updated_at
      FROM dev_sessions
      WHERE user_id = $1
      ORDER BY updated_at DESC
    `, [req.user!.userId]);
    res.json(sessionsRes.rows);
  } catch (err: any) {
    console.error('[DEBUG /sessions] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/sessions/new', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { workspacePath } = req.body;
    const targetPath = workspacePath || getActiveWorkspacePath();
    setActiveWorkspacePath(targetPath);
    const session = await SessionService.createNewSession(req.user!.userId, targetPath);
    res.json(session);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/workspace/select', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { workspacePath, sessionId } = req.body;
    if (workspacePath) {
      setActiveWorkspacePath(workspacePath);
    }
    const session = await SessionService.getOrCreateSession(req.user!.userId, getActiveWorkspacePath(), 'es', sessionId);
    res.json(session);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

function cleanPrompt(prompt: string): string {
  const match = prompt.match(/(?:The user asks\/comments|User requirements for the feature|User development feedback|Validation prompt|Release prompt|User input):\s*"([^]*?)"(?:\.|\n|$)/i);
  if (match && match[1]) {
    return match[1];
  }
  return prompt;
}

app.get('/sessions/:id/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = req.params.id;
    const sessionRes = await pool.query(`
      SELECT workspace_path FROM dev_sessions WHERE id = $1 AND user_id = $2
    `, [sessionId, req.user!.userId]);

    if (sessionRes.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const workspacePath = sessionRes.rows[0].workspace_path;

    const runsRes = await pool.query(`
      SELECT id, agent_name, prompt, response, status, turns_count, created_at
      FROM agent_runs
      WHERE user_id = $1 AND (session_id = $2 OR (session_id IS NULL AND workspace_path = $3))
      ORDER BY created_at ASC
    `, [req.user!.userId, sessionId, workspacePath]);

    const runs = runsRes.rows;
    if (runs.length === 0) {
      return res.json([]);
    }

    const runIds = runs.map(r => r.id);

    const eventsRes = await pool.query(`
      SELECT run_id, event_type, message, meta, created_at
      FROM agent_events
      WHERE run_id = ANY($1::int[])
      ORDER BY created_at ASC
    `, [runIds]);

    const events = eventsRes.rows;
    
    // Fetch user feedback to map to the runs
    const feedbackRes = await pool.query(`
      SELECT run_id, rating, comment FROM phase_feedback WHERE user_id = $1
    `, [req.user!.userId]);
    const feedbackMap = new Map();
    for (const f of feedbackRes.rows) {
      if (f.run_id) feedbackMap.set(f.run_id, { rating: f.rating, comment: f.comment });
    }

    const historyLogs: any[] = [];

    for (const run of runs) {
      historyLogs.push({
        agent: 'user',
        message: cleanPrompt(run.prompt),
        type: 'user',
        created_at: run.created_at
      });

      const runEvents = events.filter(e => e.run_id === run.id);
      for (const ev of runEvents) {
        let type = 'info';
        if (ev.event_type === 'thought') type = 'agent_activity_thought';
        else if (ev.event_type === 'tool_call') type = 'action';
        else if (ev.event_type === 'tool_response') type = 'info';
        else if (ev.event_type === 'error') type = 'error';

        historyLogs.push({
          agent: ev.event_type === 'thought' ? 'AgentSocrates' : run.agent_name,
          message: ev.message,
          type: type,
          meta: ev.meta,
          created_at: ev.created_at
        });
      }

      if (run.response) {
        historyLogs.push({
          runId: run.id,
          agent: run.agent_name,
          message: run.response,
          type: 'response',
          created_at: run.created_at,
          feedback: feedbackMap.get(run.id) || null
        });
      }
    }

    res.json(historyLogs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


app.post('/language', requireAuth, async (req: AuthRequest, res) => {
  const { lang, sessionId } = req.body;
  const session = await SessionService.setLanguage(req.user!.userId, getActiveWorkspacePath(), lang, sessionId);
  emitStatus(getOrchestratorName(session.language), lang === 'es' ? `Idioma: Español` : `Language: English`, 'info');
  res.json({ success: true, language: lang });
});

app.post('/learning-mode', requireAuth, async (req: AuthRequest, res) => {
  const { active, sessionId } = req.body;
  const session = await SessionService.setLearningMode(req.user!.userId, getActiveWorkspacePath(), active, sessionId);
  emitStatus(getOrchestratorName(session.language), `Learning Mode: ${active}`, 'info');
  res.json({ success: true, learningMode: active });
});

app.post('/phase/transition', requireAuth, async (req: AuthRequest, res) => {
  const { phase, sessionId } = req.body;
  const session = await SessionService.transitionPhase(req.user!.userId, getActiveWorkspacePath(), phase, sessionId);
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

app.get('/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const model = await getSystemSetting('llm_model', 'google/gemma-4-e2b');
    const externalGrounding = await getSystemSetting('external_grounding', 'false');
    res.json({ llm_model: model, external_grounding: externalGrounding === 'true' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { llm_model, external_grounding } = req.body;
    if (!llm_model) {
      return res.status(400).json({ error: 'Missing llm_model parameter' });
    }
    await setSystemSetting('llm_model', llm_model);
    if (external_grounding !== undefined) {
      await setSystemSetting('external_grounding', external_grounding ? 'true' : 'false');
    }
    res.json({ success: true, llm_model, external_grounding: external_grounding === true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/workspace/setup', requireAuth, (req: AuthRequest, res) => {
  const { workspacePath, sessionId } = req.body;
  if (workspacePath) setActiveWorkspacePath(workspacePath);
  res.json({ status: 'processing' });

  (async () => {
    try {
      const session = await SessionService.getOrCreateSession(req.user!.userId, getActiveWorkspacePath(), 'es', sessionId);
      const handler = PhaseHandlers['COACH'];
      const updates = await handler(session, "Initialize workspace scan.");
      await SessionService.updateSession(req.user!.userId, session.workspace_path, updates, session.id);
      resolveAllPending();
      emitStatus('AgentCoach', 'Workspace scan complete.', 'finish_success');
    } catch (err: any) {
      resolveAllPending();
      emitStatus('System', `Error: ${err.message}`, 'finish_error');
    }
  })();
});

app.post('/chat', requireAuth, (req: AuthRequest, res) => {
  const { prompt, workspacePath, image, sessionId } = req.body;
  if (workspacePath) setActiveWorkspacePath(workspacePath);
  res.json({ status: 'processing' });

  (async () => {
    try {
      const session = await SessionService.getOrCreateSession(req.user!.userId, getActiveWorkspacePath(), 'es', sessionId);
      const handler = PhaseHandlers[session.current_phase];

      const updates = await handler(session, prompt, image);
      const updatedSession = await SessionService.updateSession(req.user!.userId, session.workspace_path, updates, session.id);

      if (updatedSession.learning_mode) {
        await runLearningMode(updatedSession, prompt, image);
      }
      resolveAllPending();
      emitStatus(getOrchestratorName(session.language), 'Phase completed.', 'finish_success');
    } catch (err: any) {
      resolveAllPending();
      emitStatus('System', `Error: ${err.message}`, 'finish_error');
    }
  })();
});

export function startServer(port: number = 8080) {
  app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
}

// ==========================================
// WELL-LIT PATHS ROUTES (ADMIN CRUD)
// ==========================================

// List all well-lit paths (admin-only)
app.get('/admin/well-lit-paths', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const paths = await getWellLitPaths();
    res.json(paths);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Read well-lit paths for learning mode (any authenticated user)
app.get('/well-lit-paths', requireAuth, async (_req, res) => {
  try {
    const paths = await getWellLitPaths();
    res.json(paths);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new well-lit path
app.post('/admin/well-lit-paths', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { title, description, category, pattern, example, tags } = req.body;
    if (!title || !description) {
      return res.status(400).json({ error: 'title and description are required' });
    }
    const created = await createWellLitPath({
      title,
      description,
      category: category || 'general',
      pattern: pattern || '',
      example: example || '',
      tags: Array.isArray(tags) ? tags : (tags ? String(tags).split(',').map((t: string) => t.trim()).filter(Boolean) : [])
    });
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update a well-lit path
app.put('/admin/well-lit-paths/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { title, description, category, pattern, example, tags } = req.body;
    const updated = await updateWellLitPath(id, {
      title,
      description,
      category,
      pattern,
      example,
      tags: Array.isArray(tags) ? tags : (tags ? String(tags).split(',').map((t: string) => t.trim()).filter(Boolean) : undefined)
    });
    if (!updated) return res.status(404).json({ error: 'Not found or nothing to update' });
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a well-lit path
app.delete('/admin/well-lit-paths/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const deleted = await deleteWellLitPath(id);
    if (!deleted) return res.status(404).json({ error: 'Well-lit path not found' });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});