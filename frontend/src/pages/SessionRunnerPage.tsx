import { Fragment, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, PauseCircle, PlayCircle, RotateCcw } from 'lucide-react';
import { apiClient } from '../api/client';
import type {
  SessionExerciseDTO,
  SessionSetDTO,
  WorkoutSessionDTO,
  WorkoutTemplateDTO,
} from '../api/types';
import { useCountdown } from '../hooks/useCountdown';
import { TimerDisplay } from '../components/TimerDisplay';

export function SessionRunnerPage() {
  const queryClient = useQueryClient();
  const timer = useCountdown();

  const { data: sessionResponse, isLoading } = useQuery({
    queryKey: ['session-current'],
    queryFn: () => apiClient.get<{ seance: WorkoutSessionDTO | null }>('/sessions/en-cours'),
  });
  const session = sessionResponse?.seance ?? null;

  const { data: templatesResponse } = useQuery({
    queryKey: ['templates'],
    queryFn: () => apiClient.get<{ modeles: WorkoutTemplateDTO[] }>('/templates'),
  });

  const createSession = useMutation<{ seance: WorkoutSessionDTO }, Error, string>({
    mutationFn: (templateId) => apiClient.post<{ seance: WorkoutSessionDTO }>('/sessions', { templateId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['session-current'] }),
  });

  const startSession = useMutation<{ seance: WorkoutSessionDTO }, Error, string>({
    mutationFn: (sessionId) =>
      apiClient.post<{ seance: WorkoutSessionDTO }>(`/sessions/${sessionId}/demarrer`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['session-current'] }),
  });

  const updateSet = useMutation<unknown, Error, { setId: string; sessionId: string; payload: Record<string, unknown> }>({
    mutationFn: ({ sessionId, setId, payload }) =>
      apiClient.patch(`/sessions/${sessionId}/sets/${setId}`, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['session-current'] }),
  });

  const completeSession = useMutation<unknown, Error, string>({
    mutationFn: (sessionId) => apiClient.post(`/sessions/${sessionId}/terminer`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['session-current'] }),
  });

  function handleSetValidation(exercise: SessionExerciseDTO, serie: SessionSetDTO, values: {
    reps: number;
    weight: number | null;
  }) {
    updateSet.mutate({
      sessionId: session!.id,
      setId: serie.id,
      payload: {
        repetitionsRealisees: values.reps,
        poidsRealiseKg: values.weight,
        statut: 'DONE',
      },
    });

    const remaining = exercise.series.filter((s) => s.id !== serie.id && s.statut !== 'DONE').length;
    const duration = remaining > 0 ? exercise.reposEntreSeries : exercise.reposApresExercice;
    const label = remaining > 0 ? 'Repos entre séries' : 'Repos entre exercices';
    if (duration > 0) {
      timer.start(duration, label);
    }
  }

  function handleResetSerie(serie: SessionSetDTO) {
    updateSet.mutate({
      sessionId: session!.id,
      setId: serie.id,
      payload: { statut: 'PENDING' },
    });
    timer.stop();
  }

  const allDone = session?.exercices.every((exercise) =>
    exercise.series.every((serie) => serie.statut === 'DONE'),
  );

  if (isLoading) {
    return <p>Chargement de ta séance...</p>;
  }

  return (
    <section className="stack">
      <div className="section-header">
        <div>
          <p className="overline">Routine quotidienne</p>
          <h2>Gestion de la séance</h2>
        </div>
        <div className="actions">
          {session ? (
            <span className={`status-chip ${session.statut.toLowerCase()}`}>
              {session.statut === 'PLANNED' && 'Planifiée'}
              {session.statut === 'IN_PROGRESS' && 'En cours'}
              {session.statut === 'COMPLETED' && 'Terminée'}
            </span>
          ) : null}
        </div>
      </div>

      {!session && (
        <div className="card">
          <h3>Créer une nouvelle séance</h3>
          {templatesResponse?.modeles.length ? (
            <div className="template-grid">
              {templatesResponse.modeles.map((template) => (
                <button
                  key={template.id}
                  className="card template-card"
                  onClick={() => createSession.mutate(template.id)}
                >
                  <strong>{template.nom}</strong>
                  <p>{template.exercices.length} exercices</p>
                </button>
              ))}
            </div>
          ) : (
            <p>Commence par créer un modèle.</p>
          )}
        </div>
      )}

      {session && (
        <Fragment>
          <div className="card session-header">
            <div>
              <p className="overline">Séance</p>
              <h3>{session.nom}</h3>
              <p>{session.exercices.length} exercices</p>
            </div>
            <div className="session-actions">
              {session.statut === 'PLANNED' && (
                <button className="btn" onClick={() => startSession.mutate(session.id)}>
                  <PlayCircle size={18} /> Démarrer
                </button>
              )}
              {session.statut === 'IN_PROGRESS' && !allDone && (
                <button className="btn btn-secondary" onClick={() => timer.start(60, 'Repos personnalisé')}>
                  <PauseCircle size={18} /> Lancer un repos
                </button>
              )}
              {session.statut !== 'COMPLETED' && allDone && (
                <button className="btn" onClick={() => completeSession.mutate(session.id)}>
                  <CheckCircle size={18} /> Terminer
                </button>
              )}
            </div>
          </div>

          <TimerDisplay
            label={timer.label}
            remaining={timer.remaining}
            total={timer.total}
            isRunning={timer.isRunning}
            onReset={timer.stop}
          />

          <div className="exercise-stack">
            {session.exercices.map((exercise) => (
              <ExerciseCard
                key={exercise.id}
                exercise={exercise}
                onValidate={(serie, values) => handleSetValidation(exercise, serie, values)}
                onReset={handleResetSerie}
              />
            ))}
          </div>
        </Fragment>
      )}
    </section>
  );
}

function ExerciseCard({
  exercise,
  onValidate,
  onReset,
}: {
  exercise: SessionExerciseDTO;
  onValidate: (serie: SessionSetDTO, values: { reps: number; weight: number | null }) => void;
  onReset: (serie: SessionSetDTO) => void;
}) {
  return (
    <div className="card exercise-card">
      <header>
        <div>
          <p className="overline">{exercise.exercice.name}</p>
          <h3>{exercise.exercice.muscleGroup}</h3>
        </div>
        <span className={`status-chip ${exercise.statut === 'DONE' ? 'success' : 'pending'}`}>
          {exercise.statut === 'DONE' ? 'Validé' : 'À faire'}
        </span>
      </header>
      <div className="series-table">
        {exercise.series.map((serie) => (
          <SeriesRow key={serie.id} serie={serie} onValidate={onValidate} onReset={onReset} />
        ))}
      </div>
    </div>
  );
}

function SeriesRow({
  serie,
  onValidate,
  onReset,
}: {
  serie: SessionSetDTO;
  onValidate: (serie: SessionSetDTO, values: { reps: number; weight: number | null }) => void;
  onReset: (serie: SessionSetDTO) => void;
}) {
  const [reps, setReps] = useState(serie.repetitionsRealisees ?? serie.repetitionsCibles);
  const [weight, setWeight] = useState<number | ''>(
    serie.poidsRealiseKg ?? serie.poidsCibleKg ?? ''
  );

  useEffect(() => {
    setReps(serie.repetitionsRealisees ?? serie.repetitionsCibles);
    setWeight(serie.poidsRealiseKg ?? serie.poidsCibleKg ?? '');
  }, [serie.id, serie.repetitionsRealisees, serie.poidsRealiseKg]);

  return (
    <div className={`series-row ${serie.statut === 'DONE' ? 'done' : ''}`}>
      <div>
        <p>Série {serie.index}</p>
        <small>Objectif: {serie.repetitionsCibles} reps / {serie.poidsCibleKg ?? '—'} kg</small>
      </div>
      <input
        className="input"
        type="number"
        min={0}
        value={reps}
        onChange={(event) => setReps(Number(event.target.value))}
      />
      <input
        className="input"
        type="number"
        min={0}
        value={weight}
        onChange={(event) => setWeight(event.target.value ? Number(event.target.value) : '')}
      />
      <div className="series-actions">
        <button
          className="btn"
          type="button"
          onClick={() => onValidate(serie, { reps, weight: weight === '' ? null : Number(weight) })}
        >
          <CheckCircle size={16} />
        </button>
        {serie.statut === 'DONE' && (
          <button className="btn btn-secondary" type="button" onClick={() => onReset(serie)}>
            <RotateCcw size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
