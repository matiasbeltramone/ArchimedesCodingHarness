import { pool } from './db.ts';

async function test() {
  const users = await pool.query('SELECT * FROM users');
  console.log('USERS:', users.rows);

  const sessions = await pool.query('SELECT * FROM dev_sessions');
  console.log('SESSIONS:', sessions.rows);

  process.exit(0);
}
test();
