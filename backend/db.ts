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
    // Create the sessions table if it doesn't exist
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
    dbInitialized = true;
    console.log('[PostgreSQL] Database initialized and table verified.');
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
