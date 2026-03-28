import { Request, Response, NextFunction } from 'express';
import { AuthUser } from '../types';

// Azure Static Web Apps injects auth info via headers
// The x-ms-client-principal header contains a Base64-encoded JSON payload
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const clientPrincipalHeader = req.headers['x-ms-client-principal'] as string | undefined;

  if (!clientPrincipalHeader) {
    // In development, allow a mock user
    if (process.env.NODE_ENV === 'development') {
      (req as any).user = {
        userId: 'dev-user-001',
        email: 'dev@example.com',
        displayName: 'Dev User',
      } satisfies AuthUser;
      next();
      return;
    }
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const decoded = Buffer.from(clientPrincipalHeader, 'base64').toString('utf-8');
    const principal = JSON.parse(decoded);

    const user: AuthUser = {
      userId: principal.userId,
      email: principal.userDetails,
      displayName: principal.claims?.find((c: any) => c.typ === 'name')?.val || principal.userDetails,
    };

    (req as any).user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid authentication token' });
  }
}

export function getUser(req: Request): AuthUser {
  return (req as any).user;
}
