import pkg from 'pg';
const { Pool } = pkg;

// Exportamos el pool para que AuthService pueda utilizar la misma conexión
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
    // 1. Crear tabla de usuarios
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Añadir columna de rol si no existe
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user';
    `);

    // Asignar rol de admin a usuarios con 'admin' en su email
    await pool.query(`
      UPDATE users SET role = 'admin' WHERE email LIKE '%admin%';
    `);

    // NOTA: Eliminamos la tabla anterior porque la llave primaria (workspace_path) ya no es válida.
    // Ahora necesitamos una llave primaria (id) y una llave única compuesta (user_id + workspace_path).
    await pool.query(`DROP TABLE IF EXISTS dev_sessions CASCADE;`);

    // 2. Crear tabla de sesiones (Multi-Tenant)
    await pool.query(`
      CREATE TABLE dev_sessions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        workspace_path TEXT NOT NULL,
        current_phase TEXT NOT NULL,
        learning_mode BOOLEAN NOT NULL DEFAULT false,
        workspace_context TEXT NOT NULL DEFAULT '',
        especificacion_feature TEXT NOT NULL DEFAULT '',
        language TEXT NOT NULL DEFAULT 'es',
        file_cache JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, workspace_path)
      );
    `);

    // 3. Crear tabla de ejecuciones de agentes (ahora vinculada al usuario)
    // Si la tabla ya existe sin user_id, puede requerir un DROP manual en tu pgAdmin/DBeaver.
    // Para simplificar, la recrearemos si tu entorno es puramente de desarrollo.
    await pool.query(`DROP TABLE IF EXISTS agent_runs CASCADE;`);
    await pool.query(`
      CREATE TABLE agent_runs (
        id SERIAL PRIMARY KEY,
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

    // 4. Crear tabla de eventos
    await pool.query(`DROP TABLE IF EXISTS agent_events CASCADE;`);
    await pool.query(`
      CREATE TABLE agent_events (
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

    dbInitialized = true;
    console.log('[PostgreSQL] Database initialized and multi-tenant tables verified.');
  } catch (err: any) {
    console.error('[PostgreSQL] Failed to initialize database: ', err.message);
  }
}

export interface DevSession {
  user_id: number;
  workspace_path: string;
  current_phase: string;
  learning_mode: boolean;
  workspace_context: string;
  especificacion_feature: string;
  language: string;
  file_cache?: Record<string, string>;
}

export async function saveSession(session: DevSession) {
  await initDb();
  try {
    await pool.query(`
      INSERT INTO dev_sessions (user_id, workspace_path, current_phase, learning_mode, workspace_context, especificacion_feature, language, file_cache, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
      ON CONFLICT (user_id, workspace_path) 
      DO UPDATE SET 
        current_phase = EXCLUDED.current_phase,
        learning_mode = EXCLUDED.learning_mode,
        workspace_context = EXCLUDED.workspace_context,
        especificacion_feature = EXCLUDED.especificacion_feature,
        language = EXCLUDED.language,
        file_cache = EXCLUDED.file_cache,
        updated_at = CURRENT_TIMESTAMP;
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
    console.log(`[PostgreSQL] Session saved/updated for user ${session.user_id} on workspace: ${session.workspace_path}`);
  } catch (err: any) {
    console.error('[PostgreSQL] Error saving session to database: ', err.message);
  }
}

export async function loadSession(userId: number, workspacePath: string): Promise<DevSession | null> {
  await initDb();
  try {
    const res = await pool.query(`
      SELECT user_id, workspace_path, current_phase, learning_mode, workspace_context, especificacion_feature, language, file_cache
      FROM dev_sessions
      WHERE user_id = $1 AND workspace_path = $2
    `, [userId, workspacePath]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      return {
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
    console.error('[PostgreSQL] Error loading session from database: ', err.message);
  }
  return null;
}

// ==========================================
// TELEMETRY HELPERS (Ahora con User ID)
// ==========================================

export async function createAgentRun(run: { user_id: number; workspace_path: string; agent_name: string; prompt: string }): Promise<number> {
  await initDb();
  try {
    const res = await pool.query(`
      INSERT INTO agent_runs (user_id, workspace_path, agent_name, prompt, status)
      VALUES ($1, $2, $3, $4, 'processing')
      RETURNING id;
    `, [run.user_id, run.workspace_path, run.agent_name, run.prompt]);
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

    // Extraemos los IDs de esas ejecuciones para buscar sus eventos anidados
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