import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middlewares/auth';

const router = Router();

const createExerciseSchema = z.object({
  nom: z.string().min(2),
  groupeMusculaire: z.string().min(2),
  description: z.string().optional().default(''),
});

router.get('/', async (req, res, next) => {
  try {
    const recherche = (req.query.recherche as string) ?? '';
    const whereClause = recherche
      ? {
          OR: [
            { name: { contains: recherche, mode: 'insensitive' as const } },
            { muscleGroup: { contains: recherche, mode: 'insensitive' as const } },
          ],
        }
      : undefined;

    const exercises = await prisma.exercise.findMany({
      ...(whereClause ? { where: whereClause } : {}),
      orderBy: { name: 'asc' as const },
    });

    return res.json({ exercices: exercises });
  } catch (error) {
    next(error);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const { nom, groupeMusculaire, description } = createExerciseSchema.parse(req.body);

    const exercise = await prisma.exercise.create({
      data: {
        name: nom,
        muscleGroup: groupeMusculaire,
        description,
        createdById: req.user!.id,
      },
    });

    return res.status(201).json({ exercice: exercise });
  } catch (error) {
    next(error);
  }
});

export default router;
