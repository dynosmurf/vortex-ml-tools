import jwt from 'jsonwebtoken';
import { z } from 'zod';

export interface DecodedToken {
  userId: number;
  exp: number;
  iat: number;
}

const tokenSchema = z.object({
  userId: z.number(),
  exp: z.number(),
  iat: z.number(),
});

// Secret key for signing JWT (this should be stored securely, e.g., in environment variables)
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
// TODO throw error and exit if no env variable found.

const JWT_EXPIRATION = 60 * 60; // Expiration time in seconds (1 hour)
const REFRESH_TOKEN_EXPIRATION = 1000 * 60 * 60 * 24 * 7; // Refresh Valid 7 days

// Function to sign a JWT token
export function signJwt<T extends Object>(payload: T): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRATION });
}

// Function to verify a JWT token
export function verifyJwt(token: string): DecodedToken {
  const decoded = jwt.verify(token, JWT_SECRET);
  return tokenSchema.parse(decoded);
}

export const generateTokens = (id: number) => {
  const accessToken = jwt.sign({ userId: id }, JWT_SECRET, {
    expiresIn: JWT_EXPIRATION,
  });
  const refreshToken = jwt.sign({ userId: id }, JWT_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRATION,
  });

  return { accessToken, refreshToken };
};
