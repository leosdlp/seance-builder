import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middlewares/auth';

const router = Router();

const createSessionSchema = z.object({
  templateId: z.string().uuid(),
});

const updateSetSchema = z.object({
  repetitionsRealisees: z.number().int().min(0).optional(),
  poidsRealiseKg: z.number().nonnegative().optional(),
  statut: z.enum(['PENDING', 'DONE']).optional(),
});

const sessionDetailInclude = Prisma.validator<Prisma.WorkoutSessionInclude>()({
  exercises: {
    include: {
      exercise: true,
      sets: {
        orderBy: { index: 'asc' as const },
      },
    },
    orderBy: { position: 'asc' as const },
  },
});

function mapSession(session: any) {
  return {
    id: session.id,
    nom: session.name,
    statut: session.status,
    commenceeLe: session.startedAt,
    termineeLe: session.completedAt,
    exercices: session.exercises.map((exercise: any) => ({
      id: exercise.id,
      position: exercise.position,
      statut: exercise.status,
      reposEntreSeries: exercise.restBetweenSetsSec,
      reposApresExercice: exercise.restAfterExerciseSec,
      exercice: exercise.exercise,
      series: exercise.sets.map((serie: any) => ({
        id: serie.id,
        index: serie.index,
        repetitionsCibles: serie.targetReps,
        poidsCibleKg: serie.targetWeightKg,
        repetitionsRealisees: serie.actualReps,
        poidsRealiseKg: serie.actualWeightKg,
        statut: serie.status,
      })),
    })),
  };
}

router.use(authenticate);

router.post('/', async (req, res, next) => {
  try {
    const { templateId } = createSessionSchema.parse(req.body);

    const template = await prisma.workoutTemplate.findFirst({
      where: { id: templateId, ownerId: req.user!.id },
      include: { exercises: { include: { sets: true } }, owner: true },
    });

    if (!template) {
      return res.status(404).json({ message: 'Modèle introuvable' });
    }

    const session = await prisma.$transaction(async (tx) => {
      const createdSession = await tx.workoutSession.create({
        data: {
          userId: req.user!.id,
          templateId: template.id,
          name: template.name,
        },
      });

      for (const exercice of template.exercises) {
        const sessionExercise = await tx.sessionExercise.create({
          data: {
            sessionId: createdSession.id,
            exerciseId: exercice.exerciseId,
            position: exercice.position,
            restBetweenSetsSec: exercice.restBetweenSetsSec,
            restAfterExerciseSec: exercice.restAfterExerciseSec,
          },
        });

        for (const set of exercice.sets) {
          await tx.sessionSet.create({
            data: {
              sessionExerciseId: sessionExercise.id,
              index: set.order,
              targetReps: set.targetReps,
              targetWeightKg: set.targetWeightKg,
            },
          });
        }
      }

      return tx.workoutSession.findUniqueOrThrow({
        where: { id: createdSession.id },
        include: sessionDetailInclude,
      });
    });

    return res.status(201).json({ seance: mapSession(session) });
  } catch (error) {
    next(error);
  }
});

router.get('/en-cours', async (req, res, next) => {
  try {
    const session = await prisma.workoutSession.findFirst({
      where: {
        userId: req.user!.id,
        status: { in: ['PLANNED', 'IN_PROGRESS'] },
      },
      orderBy: { createdAt: 'desc' },
      include: sessionDetailInclude,
    });

    if (!session) {
      return res.json({ seance: null });
    }

    return res.json({ seance: mapSession(session) });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const session = await prisma.workoutSession.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: sessionDetailInclude,
    });

    if (!session) {
      return res.status(404).json({ message: 'Séance introuvable' });
    }

    return res.json({ seance: mapSession(session) });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/demarrer', async (req, res, next) => {
  try {
    const existing = await prisma.workoutSession.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Séance introuvable' });
    }

    const session = await prisma.workoutSession.update({
      where: { id: req.params.id },
      data: {
        status: 'IN_PROGRESS',
        startedAt: existing.startedAt ?? new Date(),
      },
      include: sessionDetailInclude,
    });

    return res.json({ seance: mapSession(session) });
  } catch (error) {
    next(error);
  }
});

router.patch('/:sessionId/sets/:setId', async (req, res, next) => {
  try {
    const data = updateSetSchema.parse(req.body);

    const set = await prisma.sessionSet.findFirst({
      where: {
        id: req.params.setId,
        sessionExercise: {
          is: {
            sessionId: req.params.sessionId,
            session: { is: { userId: req.user!.id } },
          },
        },
      },
      include: {
        sessionExercise: {
          include: { session: true },
        },
      },
    });

    if (!set) {
      return res.status(404).json({ message: 'Série introuvable' });
    }

    const updated = await prisma.sessionSet.update({
      where: { id: set.id },
      data: {
        actualReps: data.repetitionsRealisees ?? set.actualReps,
        actualWeightKg: data.poidsRealiseKg ?? set.actualWeightKg,
        status: data.statut ?? 'DONE',
        completedAt: data.statut === 'PENDING' ? null : new Date(),
      },
    });

    if (data.statut === 'DONE' || !data.statut) {
      const remaining = await prisma.sessionSet.count({
        where: {
          sessionExerciseId: set.sessionExerciseId,
          status: 'PENDING',
        },
      });

      if (remaining === 0) {
        await prisma.sessionExercise.update({
          where: { id: set.sessionExerciseId },
          data: { status: 'DONE', completedAt: new Date() },
        });
      }
    }

    return res.json({ serie: {
      id: updated.id,
      statut: updated.status,
      repetitionsRealisees: updated.actualReps,
      poidsRealiseKg: updated.actualWeightKg,
    } });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/terminer', async (req, res, next) => {
  try {
    const remaining = await prisma.sessionSet.count({
      where: {
        sessionExercise: {
          is: {
            sessionId: req.params.id,
            session: { is: { userId: req.user!.id } },
          },
        },
        status: 'PENDING',
      },
    });

    if (remaining > 0) {
      return res.status(400).json({ message: 'Toutes les séries doivent être validées' });
    }

    const canUpdate = await prisma.workoutSession.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!canUpdate) {
      return res.status(404).json({ message: 'Séance introuvable' });
    }

    const session = await prisma.workoutSession.update({
      where: { id: req.params.id },
      data: { status: 'COMPLETED', completedAt: new Date() },
      include: sessionDetailInclude,
    });

    return res.json({ seance: mapSession(session) });
  } catch (error) {
    next(error);
  }
});

router.get('/historique/liste', async (req, res, next) => {
  try {
    const sessions = await prisma.workoutSession.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        exercises: {
          include: { exercise: true },
        },
      },
    });

    return res.json({
      seances: sessions.map((session) => ({
        id: session.id,
        nom: session.name,
        statut: session.status,
        commenceeLe: session.startedAt,
        termineeLe: session.completedAt,
        nbExercices: session.exercises.length,
      })),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
