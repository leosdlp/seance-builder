import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

interface CreateTokenArgs {
  userId: string;
  tokenId?: string;
}

type TokenLifetime = Exclude<SignOptions['expiresIn'], undefined>;

const accessTokenExpiresIn = env.jwtExpiration as TokenLifetime;
const refreshTokenExpiresIn = env.jwtRefreshExpiration as TokenLifetime;

export function createAccessToken({ userId }: CreateTokenArgs) {
  return jwt.sign({ sub: userId }, env.jwtSecret, { expiresIn: accessTokenExpiresIn });
}

export function createRefreshToken({ userId, tokenId }: Required<CreateTokenArgs>) {
  return jwt.sign({ sub: userId, jti: tokenId }, env.jwtRefreshSecret, {
    expiresIn: refreshTokenExpiresIn,
  });
}

export function verifyRefreshToken(token: string) {
  return jwt.verify(token, env.jwtRefreshSecret) as { sub: string; jti: string };
}
