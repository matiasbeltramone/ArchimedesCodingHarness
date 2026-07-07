import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';

// Extend Express Request to inject userId and role
export interface AuthRequest extends Request {
    user?: { userId: number; email: string; role: string };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Token not provided' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const decoded = AuthService.verifyToken(token);
        req.user = decoded; // Inject user into the request
        next();
    } catch (error) {
        return res.status(403).json({ error: 'Invalid or expired token' });
    }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
    if (!req.user) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied: Administrator role required' });
    }
    next();
}