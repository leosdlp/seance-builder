import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middlewares/auth';

const router = Router();

const setSchema = z.object({
  repetitionsCibles: z.number().int().min(1),
  poidsCibleKg: z.number().nonnegative().optional().nullable(),
});

const exerciseSchema = z.object({
  exerciceId: z.string().uuid(),
  position: z.number().int().min(1),
  reposEntreSeries: z.number().int().min(0).default(60),
  reposApresExercice: z.number().int().min(0).default(90),
  series: z.array(setSchema).min(1),
});

const templateSchema = z.object({
  nom: z.string().min(2),
  description: z.string().optional(),
  exercices: z.array(exerciseSchema).min(1),
});

const templateDetailInclude = {
  exercises: {
    include: {
      exercise: true,
      sets: true,
    },
  },
} as const;

type TemplateWithExercises = Prisma.WorkoutTemplateGetPayload<{ include: typeof templateDetailInclude }>;

function ensureTemplateId(value: string | string[] | undefined) {
  if (!value || Array.isArray(value)) {
    return null;
  }
  return value;
}

function mapTemplate(template: any) {
  return {
    id: template.id,
    nom: template.name,
    description: template.description,
    exercices: template.exercises.map((exercise: any) => ({
      id: exercise.id,
      position: exercise.position,
      reposEntreSeries: exercise.restBetweenSetsSec,
      reposApresExercice: exercise.restAfterExerciseSec,
      exercice: exercise.exercise,
      series: exercise.sets
        .sort((a: any, b: any) => a.order - b.order)
        .map((serie: any) => ({
          id: serie.id,
          repetitionsCibles: serie.targetReps,
          poidsCibleKg: serie.targetWeightKg,
        })),
    })),
  };
}

router.get('/', authenticate, async (req, res, next) => {
  try {
    const templates = await prisma.workoutTemplate.findMany({
      where: { ownerId: req.user!.id },
      include: {
        exercises: {
          include: {
            exercise: true,
            sets: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return res.json({ modeles: templates.map(mapTemplate) });
  } catch (error) {
    next(error);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const data = templateSchema.parse(req.body);

    const template = await prisma.$transaction(async (tx) => {
      const createdTemplate = await tx.workoutTemplate.create({
        data: {
          name: data.nom,
          description: data.description ?? null,
          ownerId: req.user!.id,
        },
      });

      for (const exercice of data.exercices) {
        const createdExercise = await tx.templateExercise.create({
          data: {
            templateId: createdTemplate.id,
            exerciseId: exercice.exerciceId,
            position: exercice.position,
            restBetweenSetsSec: exercice.reposEntreSeries,
            restAfterExerciseSec: exercice.reposApresExercice,
          },
        });

        for (let i = 0; i < exercice.series.length; i += 1) {
          const serie = exercice.series[i]!;
          await tx.templateSet.create({
            data: {
              templateExerciseId: createdExercise.id,
              order: i + 1,
              targetReps: serie.repetitionsCibles,
              targetWeightKg: serie.poidsCibleKg ?? null,
            },
          });
        }
      }

      return tx.workoutTemplate.findUniqueOrThrow({
        where: { id: createdTemplate.id },
        include: templateDetailInclude,
      });
    });

    return res.status(201).json({ modele: mapTemplate(template) });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const templateId = ensureTemplateId(req.params.id);

    if (!templateId) {
      return res.status(400).json({ message: 'Identifiant manquant' });
    }

    const template = await prisma.workoutTemplate.findFirst({
      where: { id: templateId, ownerId: req.user!.id },
      include: templateDetailInclude,
    });

    if (!template) {
      return res.status(404).json({ message: 'Modèle introuvable' });
    }

    return res.json({ modele: mapTemplate(template) });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const data = templateSchema.parse(req.body);
    const templateId = ensureTemplateId(req.params.id);

    if (!templateId) {
      return res.status(400).json({ message: 'Identifiant manquant' });
    }

    const existing = (await prisma.workoutTemplate.findFirst({
      where: { id: templateId, ownerId: req.user!.id },
      include: templateDetailInclude,
    })) as TemplateWithExercises | null;

    if (!existing) {
      return res.status(404).json({ message: 'Modèle introuvable' });
    }

    const template = await prisma.$transaction(async (tx) => {
      await tx.templateSet.deleteMany({ where: { templateExerciseId: { in: existing.exercises.map((e) => e.id) } } });
      await tx.templateExercise.deleteMany({ where: { templateId: existing.id } });

      await tx.workoutTemplate.update({
        where: { id: existing.id },
        data: { name: data.nom, description: data.description ?? null },
      });

      for (const exercice of data.exercices) {
        const createdExercise = await tx.templateExercise.create({
          data: {
            templateId: existing.id,
            exerciseId: exercice.exerciceId,
            position: exercice.position,
            restBetweenSetsSec: exercice.reposEntreSeries,
            restAfterExerciseSec: exercice.reposApresExercice,
          },
        });

        for (let i = 0; i < exercice.series.length; i += 1) {
          const serie = exercice.series[i]!;
          await tx.templateSet.create({
            data: {
              templateExerciseId: createdExercise.id,
              order: i + 1,
              targetReps: serie.repetitionsCibles,
              targetWeightKg: serie.poidsCibleKg ?? null,
            },
          });
        }
      }

      return tx.workoutTemplate.findUniqueOrThrow({
        where: { id: existing.id },
        include: templateDetailInclude,
      });
    });

    return res.json({ modele: mapTemplate(template) });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const templateId = ensureTemplateId(req.params.id);

    if (!templateId) {
      return res.status(400).json({ message: 'Identifiant manquant' });
    }

    const existing = (await prisma.workoutTemplate.findFirst({
      where: { id: templateId, ownerId: req.user!.id },
      include: templateDetailInclude,
    })) as TemplateWithExercises | null;

    if (!existing) {
      return res.status(404).json({ message: 'Modèle introuvable' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.templateSet.deleteMany({ where: { templateExerciseId: { in: existing.exercises.map((e) => e.id) } } });
      await tx.templateExercise.deleteMany({ where: { templateId: existing.id } });
      await tx.workoutTemplate.delete({ where: { id: existing.id } });
    });

    return res.json({ message: 'Modèle supprimé' });
  } catch (error) {
    next(error);
  }
});

export default router;
