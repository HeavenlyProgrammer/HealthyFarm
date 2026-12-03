import jwt from 'jsonwebtoken';

export type UserRole = 'peternak' | 'dokter_hewan' | 'admin';

export interface TokenPayload {
  id: string;
  role: UserRole;
}

export function signToken(payload: TokenPayload, secret: string): string {
  return jwt.sign({ id: payload.id, role: payload.role }, secret, {
    expiresIn: '7d',
  });
}

export function verifyToken(token: string, secret: string): TokenPayload {
  const decoded = jwt.verify(token, secret) as jwt.JwtPayload;
  if (!decoded || typeof decoded.id !== 'string' || typeof decoded.role !== 'string') {
    throw new Error('Invalid token payload');
  }
  return {
    id: decoded.id,
    role: decoded.role as UserRole,
  };
}
