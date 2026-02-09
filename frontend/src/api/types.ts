export interface User {
  id: string;
  email: string;
  prenom: string;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface ExerciseDTO {
  id: string;
  name: string;
  muscleGroup: string;
  description?: string | null;
}

export interface TemplateSetDTO {
  id: string;
  repetitionsCibles: number;
  poidsCibleKg?: number | null;
}

export interface TemplateExerciseDTO {
  id: string;
  position: number;
  reposEntreSeries: number;
  reposApresExercice: number;
  exercice: ExerciseDTO;
  series: TemplateSetDTO[];
}

export interface WorkoutTemplateDTO {
  id: string;
  nom: string;
  description?: string | null;
  exercices: TemplateExerciseDTO[];
}

export type SessionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED';
export type SessionExerciseStatus = 'PENDING' | 'DONE';
export type SessionSetStatus = 'PENDING' | 'DONE';

export interface SessionSetDTO {
  id: string;
  index: number;
  repetitionsCibles: number;
  poidsCibleKg?: number | null;
  repetitionsRealisees?: number | null;
  poidsRealiseKg?: number | null;
  statut: SessionSetStatus;
}

export interface SessionExerciseDTO {
  id: string;
  position: number;
  statut: SessionExerciseStatus;
  reposEntreSeries: number;
  reposApresExercice: number;
  exercice: ExerciseDTO;
  series: SessionSetDTO[];
}

export interface WorkoutSessionDTO {
  id: string;
  nom: string;
  statut: SessionStatus;
  commenceeLe?: string | null;
  termineeLe?: string | null;
  exercices: SessionExerciseDTO[];
}

export interface DashboardStatsDTO {
  stats: {
    totalSeances: number;
    seancesTerminees: number;
    totalSeries: number;
  };
  dernieresSeances: Array<{
    id: string;
    nom: string;
    termineeLe?: string | null;
    nbExercices: number;
  }>;
}

export interface ProgressPointDTO {
  jour: string;
  poids_max: number | null;
  reps_moyenne: number | null;
}

export interface SessionHistoryItemDTO {
  id: string;
  nom: string;
  statut: SessionStatus;
  commenceeLe?: string | null;
  termineeLe?: string | null;
  nbExercices: number;
}
