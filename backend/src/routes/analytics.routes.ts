import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middlewares/auth';

const router = Router();

const progressionSchema = z.object({
  exerciseId: z.string().uuid(),
  dateDebut: z.string().optional(),
  dateFin: z.string().optional(),
});

router.use(authenticate);

router.get('/progression', async (req, res, next) => {
  try {
    const { exerciseId, dateDebut, dateFin } = progressionSchema.parse(req.query);
    const start = dateDebut ? new Date(dateDebut) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = dateFin ? new Date(dateFin) : new Date();

    const data = await prisma.$queryRaw<
      { jour: Date; poids_max: number | null; reps_moyenne: number | null }[]
    >(Prisma.sql`
      SELECT
        DATE(ss."completedAt") AS jour,
        MAX(ss."actualWeightKg") AS poids_max,
        AVG(ss."actualReps") AS reps_moyenne
      FROM "SessionSet" ss
      INNER JOIN "SessionExercise" se ON se."id" = ss."sessionExerciseId"
      INNER JOIN "WorkoutSession" ws ON ws."id" = se."sessionId"
      WHERE ws."userId" = ${req.user!.id}
        AND se."exerciseId" = ${exerciseId}
        AND ss."completedAt" IS NOT NULL
        AND ss."completedAt" BETWEEN ${start} AND ${end}
      GROUP BY jour
      ORDER BY jour ASC
    `);

    return res.json({ progression: data });
  } catch (error) {
    next(error);
  }
});

router.get('/dashboard', async (req, res, next) => {
  try {
    const [sessionsCount, completedCount, totalSets] = await Promise.all([
      prisma.workoutSession.count({ where: { userId: req.user!.id } }),
      prisma.workoutSession.count({ where: { userId: req.user!.id, status: 'COMPLETED' } }),
      prisma.sessionSet.count({ where: { sessionExercise: { session: { userId: req.user!.id } } } }),
    ]);

    const lastSessions = await prisma.workoutSession.findMany({
      where: { userId: req.user!.id, status: 'COMPLETED' },
      orderBy: { completedAt: 'desc' },
      take: 5,
      include: {
        exercises: { include: { exercise: true } },
      },
    });

    return res.json({
      stats: {
        totalSeances: sessionsCount,
        seancesTerminees: completedCount,
        totalSeries: totalSets,
      },
      dernieresSeances: lastSessions.map((session) => ({
        id: session.id,
        nom: session.name,
        termineeLe: session.completedAt,
        nbExercices: session.exercises.length,
      })),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
