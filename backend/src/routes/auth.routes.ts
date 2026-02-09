import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { hashPassword, comparePassword } from '../utils/password';
import { createAccessToken, createRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { env } from '../config/env';
import { authenticate } from '../middlewares/auth';

const router = Router();

const registerSchema = z.object({
  prenom: z.string().min(2, 'Prénom trop court'),
  email: z.string().email('Email invalide'),
  motDePasse: z.string().min(8, 'Mot de passe trop court'),
});

const loginSchema = z.object({
  email: z.string().email(),
  motDePasse: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

function toUserDto(user: { id: string; email: string; firstName: string }) {
  return { id: user.id, email: user.email, prenom: user.firstName };
}

async function issueTokens(userId: string) {
  const refreshRecord = await prisma.refreshToken.create({
    data: {
      userId,
      expiresAt: new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
    },
  });

  const accessToken = createAccessToken({ userId });
  const refreshToken = createRefreshToken({ userId, tokenId: refreshRecord.id });

  return { accessToken, refreshToken };
}

router.post('/register', async (req, res, next) => {
  try {
    const { prenom, email, motDePasse } = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }

    const user = await prisma.user.create({
      data: {
        firstName: prenom,
        email,
        passwordHash: await hashPassword(motDePasse),
      },
    });

    const tokens = await issueTokens(user.id);

    return res.status(201).json({ user: toUserDto(user), ...tokens });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, motDePasse } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const match = await comparePassword(motDePasse, user.passwordHash);
    if (!match) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const tokens = await issueTokens(user.id);

    return res.json({ user: toUserDto(user), ...tokens });
  } catch (error) {
    next(error);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    const decoded = verifyRefreshToken(refreshToken);
    const record = await prisma.refreshToken.findUnique({ where: { id: decoded.jti } });

    if (!record || record.userId !== decoded.sub || record.isRevoked) {
      return res.status(401).json({ message: 'Refresh token invalide' });
    }

    if (record.expiresAt < new Date()) {
      return res.status(401).json({ message: 'Refresh token expiré' });
    }

    const accessToken = createAccessToken({ userId: decoded.sub });
    return res.json({ accessToken });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    const decoded = verifyRefreshToken(refreshToken);
    await prisma.refreshToken.updateMany({
      where: { id: decoded.jti, userId: decoded.sub, isRevoked: false },
      data: { isRevoked: true },
    });
    return res.json({ message: 'Déconnexion réussie' });
  } catch (error) {
    next(error);
  }
});

router.get('/me', authenticate, (req, res) => {
  return res.json({ user: toUserDto(req.user!) });
});

export default router;
