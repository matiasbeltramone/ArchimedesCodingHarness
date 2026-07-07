import bcrypt from 'bcryptjs';
import pkg from 'jsonwebtoken';
import { pool } from '../../db.js';

const { sign, verify } = pkg;
const JWT_SECRET = process.env.JWT_SECRET || 'tu_secreto_super_seguro_para_dev';

export class AuthService {
    /**
     * Registers a new user and returns their basic information along with a token.
     */
    static async register(email: string, passwordRaw: string) {
        const hash = await bcrypt.hash(passwordRaw, 10);
        const role = email.toLowerCase().includes('admin') ? 'admin' : 'user';
        try {
            const res = await pool.query(
                'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role',
                [email, hash, role]
            );

            const user = res.rows[0];
            const token = sign(
                { userId: user.id, email: user.email, role: user.role },
                JWT_SECRET,
                { expiresIn: '7d' }
            );

            return { user, token };
        } catch (error: any) {
            // 23505 is the Postgres error code for unique constraint violation
            if (error.code === '23505') {
                throw new Error('Email is already registered');
            }
            throw error;
        }
    }

    /**
     * Validates credentials and returns a token if correct.
     */
    static async login(email: string, passwordRaw: string) {
        const res = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

        if (res.rows.length === 0) {
            throw new Error('Invalid credentials');
        }

        const user = res.rows[0];
        const isValid = await bcrypt.compare(passwordRaw, user.password_hash);

        if (!isValid) {
            throw new Error('Invalid credentials');
        }

        const token = sign(
            { userId: user.id, email: user.email, role: user.role || 'user' },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        return {
            user: { id: user.id, email: user.email, role: user.role || 'user' },
            token
        };
    }

    /**
     * Verifies the validity of a JWT token.
     */
    static verifyToken(token: string) {
        try {
            return verify(token, JWT_SECRET) as { userId: number; email: string; role: string };
        } catch (error) {
            throw new Error('Invalid or expired token');
        }
    }
}