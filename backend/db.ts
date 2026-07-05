import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'dev_user',
  password: process.env.DB_PASSWORD || 'dev_password',
  database: process.env.DB_NAME || 'dev_sessions_db',
});

let dbInitialized = false;

export async function initDb() {
  if (dbInitialized) return;
  try {
    // 1. Create sessions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS dev_sessions (
        workspace_path TEXT PRIMARY KEY,
        current_phase TEXT NOT NULL,
        learning_mode BOOLEAN NOT NULL DEFAULT false,
        workspace_context TEXT NOT NULL DEFAULT '',
        especificacion_feature TEXT NOT NULL DEFAULT '',
        language TEXT NOT NULL DEFAULT 'es',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Create agent runs table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS agent_runs (
        id SERIAL PRIMARY KEY,
        workspace_path TEXT NOT NULL,
        agent_name TEXT NOT NULL,
        prompt TEXT NOT NULL,
        response TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'processing',
        turns_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Create agent events table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS agent_events (
        id SERIAL PRIMARY KEY,
        run_id INTEGER REFERENCES agent_runs(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        message TEXT NOT NULL,
        meta JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    dbInitialized = true;
    console.log('[PostgreSQL] Database initialized and tables verified.');
  } catch (err: any) {
    console.error('[PostgreSQL] Failed to initialize database: ', err.message);
  }
}

export interface DevSession {
  workspace_path: string;
  current_phase: string;
  learning_mode: boolean;
  workspace_context: string;
  especificacion_feature: string;
  language: string;
}

export async function saveSession(session: DevSession) {
  await initDb();
  try {
    await pool.query(`
      INSERT INTO dev_sessions (workspace_path, current_phase, learning_mode, workspace_context, especificacion_feature, language, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      ON CONFLICT (workspace_path) 
      DO UPDATE SET 
        current_phase = EXCLUDED.current_phase,
        learning_mode = EXCLUDED.learning_mode,
        workspace_context = EXCLUDED.workspace_context,
        especificacion_feature = EXCLUDED.especificacion_feature,
        language = EXCLUDED.language,
        updated_at = CURRENT_TIMESTAMP;
    `, [
      session.workspace_path,
      session.current_phase,
      session.learning_mode,
      session.workspace_context,
      session.especificacion_feature,
      session.language
    ]);
    console.log(`[PostgreSQL] Session saved/updated for workspace: ${session.workspace_path}`);
  } catch (err: any) {
    console.error('[PostgreSQL] Error saving session to database: ', err.message);
  }
}

export async function loadSession(workspacePath: string): Promise<DevSession | null> {
  await initDb();
  try {
    const res = await pool.query(`
      SELECT workspace_path, current_phase, learning_mode, workspace_context, especificacion_feature, language
      FROM dev_sessions
      WHERE workspace_path = $1
    `, [workspacePath]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      return {
        workspace_path: row.workspace_path,
        current_phase: row.current_phase,
        learning_mode: row.learning_mode,
        workspace_context: row.workspace_context,
        especificacion_feature: row.especificacion_feature,
        language: row.language
      };
    }
  } catch (err: any) {
    console.error('[PostgreSQL] Error loading session from database: ', err.message);
  }
  return null;
}

// Telemetry Helpers
export async function createAgentRun(run: { workspace_path: string; agent_name: string; prompt: string }): Promise<number> {
  await initDb();
  try {
    const res = await pool.query(`
      INSERT INTO agent_runs (workspace_path, agent_name, prompt, status)
      VALUES ($1, $2, $3, 'processing')
      RETURNING id;
    `, [run.workspace_path, run.agent_name, run.prompt]);
    return res.rows[0].id;
  } catch (err: any) {
    console.error('[PostgreSQL] Error creating agent run entry:', err.message);
    return -1;
  }
}

export async function updateAgentRun(runId: number, update: { response: string; status: string; turns_count: number }) {
  if (runId < 0) return;
  await initDb();
  try {
    await pool.query(`
      UPDATE agent_runs
      SET response = $1, status = $2, turns_count = $3
      WHERE id = $4;
    `, [update.response, update.status, update.turns_count, runId]);
  } catch (err: any) {
    console.error('[PostgreSQL] Error updating agent run entry:', err.message);
  }
}

export async function logAgentEvent(runId: number, event: { event_type: string; message: string; meta?: any }) {
  if (runId < 0) return;
  await initDb();
  try {
    await pool.query(`
      INSERT INTO agent_events (run_id, event_type, message, meta)
      VALUES ($1, $2, $3, $4);
    `, [runId, event.event_type, event.message, JSON.stringify(event.meta || null)]);
  } catch (err: any) {
    console.error('[PostgreSQL] Error logging agent event:', err.message);
  }
}

export async function getTelemetryData() {
  await initDb();
  try {
    // Get all runs ordered by creation date
    const runsRes = await pool.query(`
      SELECT id, workspace_path, agent_name, prompt, response, status, turns_count, created_at
      FROM agent_runs
      ORDER BY created_at DESC
      LIMIT 100;
    `);

    // Get all events for these runs
    const eventsRes = await pool.query(`
      SELECT id, run_id, event_type, message, meta, created_at
      FROM agent_events
      ORDER BY created_at ASC;
    `);

    return {
      runs: runsRes.rows,
      events: eventsRes.rows
    };
  } catch (err: any) {
    console.error('[PostgreSQL] Error fetching telemetry data:', err.message);
    return { runs: [], events: [] };
  }
}
