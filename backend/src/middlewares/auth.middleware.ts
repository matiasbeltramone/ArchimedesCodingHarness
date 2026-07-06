import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';

// Extendemos el Request de Express para inyectar el userId y el rol
export interface AuthRequest extends Request {
    user?: { userId: number; email: string; role: string };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Token no proporcionado' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const decoded = AuthService.verifyToken(token);
        req.user = decoded; // Inyectamos el usuario en la petición
        next();
    } catch (error) {
        return res.status(403).json({ error: 'Token inválido o expirado' });
    }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
    if (!req.user) {
        return res.status(401).json({ error: 'Usuario no autenticado' });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Acceso denegado: Se requiere rol de administrador' });
    }
    next();
}