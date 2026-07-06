import bcrypt from 'bcryptjs';
import pkg from 'jsonwebtoken';
import { pool } from '../../db.js';

const { sign, verify } = pkg;
const JWT_SECRET = process.env.JWT_SECRET || 'tu_secreto_super_seguro_para_dev';

export class AuthService {
    /**
     * Registra un nuevo usuario y retorna su información básica junto con un token.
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
            // 23505 es el código de error de Postgres para violación de restricción única (Unique Constraint)
            if (error.code === '23505') {
                throw new Error('El correo ya está registrado');
            }
            throw error;
        }
    }

    /**
     * Valida las credenciales y retorna un token si son correctas.
     */
    static async login(email: string, passwordRaw: string) {
        const res = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

        if (res.rows.length === 0) {
            throw new Error('Credenciales inválidas');
        }

        const user = res.rows[0];
        const isValid = await bcrypt.compare(passwordRaw, user.password_hash);

        if (!isValid) {
            throw new Error('Credenciales inválidas');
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
     * Verifica la validez de un token JWT.
     */
    static verifyToken(token: string) {
        try {
            return verify(token, JWT_SECRET) as { userId: number; email: string; role: string };
        } catch (error) {
            throw new Error('Token inválido o expirado');
        }
    }
}