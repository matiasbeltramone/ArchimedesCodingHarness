import pkg from 'pg';
const { Pool } = pkg;

// Export the pool so that AuthService can use the same connection
export const pool = new Pool({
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
    // 1. Create users table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Add role column if it does not exist
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user';
    `);

    // Assign admin role to users with 'admin' in their email
    await pool.query(`
      UPDATE users SET role = 'admin' WHERE email LIKE '%admin%';
    `);

    // 2. Create sessions table (Multi-Tenant)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS dev_sessions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        workspace_path TEXT NOT NULL,
        current_phase TEXT NOT NULL,
        learning_mode BOOLEAN NOT NULL DEFAULT false,
        workspace_context TEXT NOT NULL DEFAULT '',
        especificacion_feature TEXT NOT NULL DEFAULT '',
        language TEXT NOT NULL DEFAULT 'es',
        file_cache JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Create agent runs table (now linked to the user and session)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS agent_runs (
        id SERIAL PRIMARY KEY,
        session_id INTEGER REFERENCES dev_sessions(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        workspace_path TEXT NOT NULL,
        agent_name TEXT NOT NULL,
        prompt TEXT NOT NULL,
        response TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'processing',
        turns_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 4. Create events table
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

    // 5. Seed default admin user if not exists, or reset its credentials to ensure validity
    const adminEmail = 'admin@example.com';
    const adminPasswordRaw = 'admin123';
    const bcrypt = await import('bcryptjs');
    const hash = await bcrypt.default.hash(adminPasswordRaw, 10);
    const adminExists = await pool.query('SELECT * FROM users WHERE email = $1', [adminEmail]);
    if (adminExists.rows.length === 0) {
      await pool.query(
        'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)',
        [adminEmail, hash, 'admin']
      );
      console.log(`[PostgreSQL] Seeded default admin user: ${adminEmail} / ${adminPasswordRaw}`);
    } else {
      await pool.query(
        'UPDATE users SET password_hash = $1, role = $2 WHERE email = $3',
        [hash, 'admin', adminEmail]
      );
      console.log(`[PostgreSQL] Reset/Ensured default admin user credentials: ${adminEmail} / ${adminPasswordRaw}`);
    }

    // 6. Create system settings table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
    await pool.query(`
      INSERT INTO system_settings (key, value)
      VALUES ('llm_model', 'google/gemma-4-e2b')
      ON CONFLICT (key) DO NOTHING;
    `);

    // 7. Create phase feedback table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS phase_feedback (
        id SERIAL PRIMARY KEY,
        run_id INTEGER REFERENCES agent_runs(id) ON DELETE CASCADE,
        session_id INTEGER REFERENCES dev_sessions(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        phase TEXT NOT NULL,
        rating TEXT NOT NULL CHECK (rating IN ('good', 'bad')),
        comment TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 8. Create well_lit_paths table for learning mode improvements
    await pool.query(`
      CREATE TABLE IF NOT EXISTS well_lit_paths (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        pattern TEXT NOT NULL DEFAULT '',
        example TEXT NOT NULL DEFAULT '',
        tags TEXT[] NOT NULL DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    dbInitialized = true;
    console.log('[PostgreSQL] Database initialized and multi-tenant tables verified.');
  } catch (err: any) {
    console.error('[PostgreSQL] Failed to initialize database: ', err.message);
  }
}

export async function getSystemSetting(key: string, defaultValue: string): Promise<string> {
  await initDb();
  try {
    const res = await pool.query('SELECT value FROM system_settings WHERE key = $1', [key]);
    if (res.rows.length > 0) {
      return res.rows[0].value;
    }
  } catch (err: any) {
    console.error(`[PostgreSQL] Error getting system setting ${key}:`, err.message);
  }
  return defaultValue;
}

export async function setSystemSetting(key: string, value: string): Promise<void> {
  await initDb();
  try {
    await pool.query(`
      INSERT INTO system_settings (key, value)
      VALUES ($1, $2)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
    `, [key, value]);
  } catch (err: any) {
    console.error(`[PostgreSQL] Error setting system setting ${key}:`, err.message);
  }
}

export interface DevSession {
  id?: number;
  user_id: number;
  workspace_path: string;
  current_phase: string;
  learning_mode: boolean;
  workspace_context: string;
  especificacion_feature: string;
  language: string;
  file_cache?: Record<string, string>;
}

export async function saveSession(session: DevSession): Promise<number> {
  await initDb();
  try {
    if (session.id) {
      await pool.query(`
        UPDATE dev_sessions SET
          current_phase = $1,
          learning_mode = $2,
          workspace_context = $3,
          especificacion_feature = $4,
          language = $5,
          file_cache = $6,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $7 AND user_id = $8;
      `, [
        session.current_phase,
        session.learning_mode,
        session.workspace_context,
        session.especificacion_feature,
        session.language,
        JSON.stringify(session.file_cache || {}),
        session.id,
        session.user_id
      ]);
      return session.id;
    } else {
      const res = await pool.query(`
        INSERT INTO dev_sessions (user_id, workspace_path, current_phase, learning_mode, workspace_context, especificacion_feature, language, file_cache, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
        RETURNING id;
      `, [
        session.user_id,
        session.workspace_path,
        session.current_phase,
        session.learning_mode,
        session.workspace_context,
        session.especificacion_feature,
        session.language,
        JSON.stringify(session.file_cache || {})
      ]);
      const newId = res.rows[0].id;
      session.id = newId;
      return newId;
    }
  } catch (err: any) {
    console.error('[PostgreSQL] Error saving session to database: ', err.message);
    return -1;
  }
}

export async function loadSession(userId: number, workspacePath: string): Promise<DevSession | null> {
  return loadLatestSession(userId, workspacePath);
}

export async function loadSessionById(id: number, userId: number): Promise<DevSession | null> {
  await initDb();
  try {
    const res = await pool.query(`
      SELECT id, user_id, workspace_path, current_phase, learning_mode, workspace_context, especificacion_feature, language, file_cache
      FROM dev_sessions
      WHERE id = $1 AND user_id = $2
    `, [id, userId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      return {
        id: row.id,
        user_id: row.user_id,
        workspace_path: row.workspace_path,
        current_phase: row.current_phase,
        learning_mode: row.learning_mode,
        workspace_context: row.workspace_context,
        especificacion_feature: row.especificacion_feature,
        language: row.language,
        file_cache: typeof row.file_cache === 'string' ? JSON.parse(row.file_cache) : (row.file_cache || {})
      };
    }
  } catch (err: any) {
    console.error('[PostgreSQL] Error loading session by ID: ', err.message);
  }
  return null;
}

export async function loadLatestSession(userId: number, workspacePath?: string): Promise<DevSession | null> {
  await initDb();
  try {
    let query = `
      SELECT id, user_id, workspace_path, current_phase, learning_mode, workspace_context, especificacion_feature, language, file_cache
      FROM dev_sessions
      WHERE user_id = $1
    `;
    const params: any[] = [userId];
    if (workspacePath) {
      query += ` AND workspace_path = $2`;
      params.push(workspacePath);
    }
    query += ` ORDER BY updated_at DESC LIMIT 1`;
    const res = await pool.query(query, params);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      return {
        id: row.id,
        user_id: row.user_id,
        workspace_path: row.workspace_path,
        current_phase: row.current_phase,
        learning_mode: row.learning_mode,
        workspace_context: row.workspace_context,
        especificacion_feature: row.especificacion_feature,
        language: row.language,
        file_cache: typeof row.file_cache === 'string' ? JSON.parse(row.file_cache) : (row.file_cache || {})
      };
    }
  } catch (err: any) {
    console.error('[PostgreSQL] Error loading latest session: ', err.message);
  }
  return null;
}

// ==========================================
// TELEMETRY HELPERS (Now with User ID)
// ==========================================

export async function createAgentRun(run: { user_id: number; workspace_path: string; agent_name: string; prompt: string; session_id?: number }): Promise<number> {
  await initDb();
  try {
    const res = await pool.query(`
      INSERT INTO agent_runs (user_id, workspace_path, agent_name, prompt, status, session_id)
      VALUES ($1, $2, $3, $4, 'processing', $5)
      RETURNING id;
    `, [run.user_id, run.workspace_path, run.agent_name, run.prompt, run.session_id || null]);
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

export async function getTelemetryData(userId: number, isAdmin: boolean = false) {
  await initDb();
  try {
    let query = `
      SELECT id, user_id, workspace_path, agent_name, prompt, response, status, turns_count, created_at
      FROM agent_runs
    `;
    const params: any[] = [];
    if (!isAdmin) {
      query += ` WHERE user_id = $1`;
      params.push(userId);
    }
    query += ` ORDER BY created_at DESC LIMIT 100;`;

    const runsRes = await pool.query(query, params);

    if (runsRes.rows.length === 0) {
      return { runs: [], events: [] };
    }

    // Extract the IDs of those runs to fetch their nested events
    const runIds = runsRes.rows.map(r => r.id);
    const eventsRes = await pool.query(`
      SELECT id, run_id, event_type, message, meta, created_at
      FROM agent_events
      WHERE run_id = ANY($1::int[])
      ORDER BY created_at ASC;
    `, [runIds]);

    return {
      runs: runsRes.rows,
      events: eventsRes.rows
    };
  } catch (err: any) {
    console.error('[PostgreSQL] Error fetching telemetry data:', err.message);
    return { runs: [], events: [] };
  }
}

export async function getCorporateRules(): Promise<string> {
  return `
- **Well-lit path Frontend**: Astro, React, and TypeScript are prioritized for user interfaces.
- **Well-lit path Backend**: Node.js and Go are company standards. Do not use obsolete frameworks.
- **Security**: There must never be hardcoded API keys, tokens, or passwords in the source code.
- **Sustainability**: Evaluate the architectural impact (such as calculating the carbon footprint) according to European regulations.
- **Deployment**: All projects must be prepared for containers or isolated environments.
  `;
}

export async function savePhaseFeedback(feedback: {
  run_id?: number;
  session_id?: number;
  user_id: number;
  phase: string;
  rating: 'good' | 'bad';
  comment?: string;
}) {
  await initDb();
  try {
    // If run_id is provided, try to find session_id from agent_runs if not already provided
    let sessionId = feedback.session_id;
    if (feedback.run_id && !sessionId) {
      const runRes = await pool.query('SELECT session_id FROM agent_runs WHERE id = $1', [feedback.run_id]);
      if (runRes.rows.length > 0) {
        sessionId = runRes.rows[0].session_id;
      }
    }

    // Upsert feedback if it already exists for the same run_id / user_id
    if (feedback.run_id) {
      const existRes = await pool.query(
        'SELECT id FROM phase_feedback WHERE run_id = $1 AND user_id = $2',
        [feedback.run_id, feedback.user_id]
      );
      if (existRes.rows.length > 0) {
        await pool.query(
          `UPDATE phase_feedback
           SET rating = $1, comment = $2, created_at = CURRENT_TIMESTAMP
           WHERE id = $3`,
          [feedback.rating, feedback.comment || null, existRes.rows[0].id]
        );
        return existRes.rows[0].id;
      }
    }

    const res = await pool.query(
      `INSERT INTO phase_feedback (run_id, session_id, user_id, phase, rating, comment)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [feedback.run_id || null, sessionId || null, feedback.user_id, feedback.phase, feedback.rating, feedback.comment || null]
    );
    return res.rows[0].id;
  } catch (err: any) {
    console.error('[PostgreSQL] Error saving phase feedback:', err.message);
    throw err;
  }
}

export async function getFeedbackForRun(runId: number, userId: number) {
  await initDb();
  try {
    const res = await pool.query(
      'SELECT rating, comment FROM phase_feedback WHERE run_id = $1 AND user_id = $2',
      [runId, userId]
    );
    return res.rows.length > 0 ? res.rows[0] : null;
  } catch (err: any) {
    console.error('[PostgreSQL] Error fetching feedback for run:', err.message);
    return null;
  }
}

export async function getAnalyticsData() {
  await initDb();
  try {
    // 1. Ratings count per phase/agent
    const ratingsRes = await pool.query(`
      SELECT phase, rating, COUNT(*) as count
      FROM phase_feedback
      GROUP BY phase, rating
    `);

    // 2. Recent comments
    const commentsRes = await pool.query(`
      SELECT f.phase, f.rating, f.comment, f.created_at, u.email
      FROM phase_feedback f
      JOIN users u ON f.user_id = u.id
      WHERE f.comment IS NOT NULL AND f.comment <> ''
      ORDER BY f.created_at DESC
      LIMIT 20
    `);

    // 3. Development process completion ("complete" vs "incomplete" based on COACH/ANALYST run but no successful DEVELOPER)
    const sessionCompletionRes = await pool.query(`
      WITH session_phases AS (
        SELECT
          session_id,
          COUNT(CASE WHEN agent_name IN ('AgentCoach', 'AgentAnalyst') THEN 1 END) as prep_runs,
          COUNT(CASE WHEN agent_name = 'AgentDeveloper' AND status = 'success' THEN 1 END) as dev_success_runs
        FROM agent_runs
        WHERE session_id IS NOT NULL
        GROUP BY session_id
      )
      SELECT
        COALESCE(COUNT(CASE WHEN prep_runs > 0 AND dev_success_runs = 0 THEN 1 END), 0)::int as incomplete,
        COALESCE(COUNT(CASE WHEN dev_success_runs > 0 THEN 1 END), 0)::int as completed
      FROM session_phases
    `);

    // 4. Details of incomplete workspaces
    const incompleteDetailsRes = await pool.query(`
      WITH session_phases AS (
        SELECT
          session_id,
          COUNT(CASE WHEN agent_name IN ('AgentCoach', 'AgentAnalyst') THEN 1 END) as prep_runs,
          COUNT(CASE WHEN agent_name = 'AgentDeveloper' AND status = 'success' THEN 1 END) as dev_success_runs
        FROM agent_runs
        WHERE session_id IS NOT NULL
        GROUP BY session_id
      )
      SELECT
        ds.id,
        ds.workspace_path,
        u.email,
        ds.updated_at
      FROM session_phases sp
      JOIN dev_sessions ds ON sp.session_id = ds.id
      JOIN users u ON ds.user_id = u.id
      WHERE sp.prep_runs > 0 AND sp.dev_success_runs = 0
      ORDER BY ds.updated_at DESC
      LIMIT 20
    `);

    // 5. Agent reasoning performance stats
    const reasoningStatsRes = await pool.query(`
      SELECT
        agent_name,
        COALESCE(AVG(turns_count), 0)::float as avg_turns,
        COALESCE(MAX(turns_count), 0)::int as max_turns,
        COALESCE(MIN(turns_count), 0)::int as min_turns,
        COUNT(CASE WHEN status = 'error' THEN 1 END)::int as error_runs,
        COUNT(CASE WHEN status = 'aborted' THEN 1 END)::int as aborted_runs,
        COUNT(CASE WHEN status = 'success' THEN 1 END)::int as success_runs,
        COUNT(*)::int as total_runs
      FROM agent_runs
      GROUP BY agent_name
      ORDER BY total_runs DESC
    `);

    return {
      ratings: ratingsRes.rows,
      comments: commentsRes.rows,
      completion: sessionCompletionRes.rows[0] || { incomplete: 0, completed: 0 },
      incompleteDetails: incompleteDetailsRes.rows,
      reasoningStats: reasoningStatsRes.rows
    };
  } catch (err: any) {
    console.error('[PostgreSQL] Error fetching analytics data:', err.message);
    throw err;
  }
}

// ==========================================
// WELL-LIT PATHS CRUD
// ==========================================

export interface WellLitPath {
  id?: number;
  title: string;
  description: string;
  category: string;
  pattern: string;
  example: string;
  tags: string[];
  created_at?: string;
  updated_at?: string;
}

export async function getWellLitPaths(): Promise<WellLitPath[]> {
  await initDb();
  try {
    const res = await pool.query(`
      SELECT id, title, description, category, pattern, example, tags, created_at, updated_at
      FROM well_lit_paths
      ORDER BY category ASC, title ASC
    `);
    return res.rows;
  } catch (err: any) {
    console.error('[PostgreSQL] Error fetching well-lit paths:', err.message);
    return [];
  }
}

export async function createWellLitPath(path: Omit<WellLitPath, 'id' | 'created_at' | 'updated_at'>): Promise<WellLitPath> {
  await initDb();
  const res = await pool.query(
    `INSERT INTO well_lit_paths (title, description, category, pattern, example, tags, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
     RETURNING *`,
    [path.title, path.description, path.category, path.pattern, path.example, path.tags]
  );
  return res.rows[0];
}

export async function updateWellLitPath(id: number, path: Partial<Omit<WellLitPath, 'id' | 'created_at'>>): Promise<WellLitPath | null> {
  await initDb();
  const fields: string[] = [];
  const values: any[] = [];
  let idx = 1;
  if (path.title !== undefined)       { fields.push(`title = $${idx++}`);       values.push(path.title); }
  if (path.description !== undefined) { fields.push(`description = $${idx++}`); values.push(path.description); }
  if (path.category !== undefined)    { fields.push(`category = $${idx++}`);    values.push(path.category); }
  if (path.pattern !== undefined)     { fields.push(`pattern = $${idx++}`);     values.push(path.pattern); }
  if (path.example !== undefined)     { fields.push(`example = $${idx++}`);     values.push(path.example); }
  if (path.tags !== undefined)        { fields.push(`tags = $${idx++}`);        values.push(path.tags); }
  fields.push(`updated_at = CURRENT_TIMESTAMP`);
  if (fields.length === 1) return null; // Only the timestamp, nothing changed
  values.push(id);
  const res = await pool.query(
    `UPDATE well_lit_paths SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  );
  return res.rows.length > 0 ? res.rows[0] : null;
}

export async function deleteWellLitPath(id: number): Promise<boolean> {
  await initDb();
  const res = await pool.query('DELETE FROM well_lit_paths WHERE id = $1 RETURNING id', [id]);
  return res.rows.length > 0;
}

export async function getWellLitPathsForLearning(): Promise<WellLitPath[]> {
  return getWellLitPaths();
}