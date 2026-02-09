import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { apiClient } from '../api/client';
import type { ExerciseDTO, WorkoutTemplateDTO } from '../api/types';

interface BuilderSerie {
  repetitionsCibles: number;
  poidsCibleKg: number | null;
}

interface BuilderExercise {
  key: string;
  exerciceId: string;
  reposEntreSeries: number;
  reposApresExercice: number;
  series: BuilderSerie[];
}

const newSerie = (): BuilderSerie => ({ repetitionsCibles: 10, poidsCibleKg: null });
const generateKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export function TemplatesPage() {
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [exercises, setExercises] = useState<BuilderExercise[]>([]);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: templates } = useQuery({
    queryKey: ['templates'],
    queryFn: () => apiClient.get<{ modeles: WorkoutTemplateDTO[] }>('/templates'),
  });

  const { data: exerciseLibrary } = useQuery({
    queryKey: ['exercises', 'templates'],
    queryFn: () => apiClient.get<{ exercices: ExerciseDTO[] }>('/exercises'),
  });

  const createTemplate = useMutation<{ modele: WorkoutTemplateDTO }, Error>({
    mutationFn: () =>
      apiClient.post<{ modele: WorkoutTemplateDTO }>('/templates', {
        nom,
        description,
        exercices: exercises.map((exercise, index) => ({
          exerciceId: exercise.exerciceId,
          position: index + 1,
          reposEntreSeries: exercise.reposEntreSeries,
          reposApresExercice: exercise.reposApresExercice,
          series: exercise.series.map((serie) => ({
            repetitionsCibles: serie.repetitionsCibles,
            poidsCibleKg: serie.poidsCibleKg,
          })),
        })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      setNom('');
      setDescription('');
      setExercises([]);
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Impossible de créer le modèle');
    },
  });

  const deleteTemplate = useMutation<unknown, Error, string>({
    mutationFn: (id) => apiClient.delete(`/templates/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
  });

  function handleAddExercise() {
    setExercises((prev) => [
      ...prev,
      {
        key: generateKey(),
        exerciceId: '',
        reposEntreSeries: 60,
        reposApresExercice: 90,
        series: [newSerie(), newSerie()],
      },
    ]);
  }

  function updateExercise(key: string, updater: (exercise: BuilderExercise) => BuilderExercise) {
    setExercises((prev) => prev.map((ex) => (ex.key === key ? updater(ex) : ex)));
  }

  function removeExercise(key: string) {
    setExercises((prev) => prev.filter((ex) => ex.key !== key));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!nom.trim()) {
      setError('Donne un nom à ta séance');
      return;
    }

    if (!exercises.length) {
      setError('Ajoute au moins un exercice');
      return;
    }

    if (exercises.some((exercise) => !exercise.exerciceId)) {
      setError('Chaque bloc doit être lié à un exercice');
      return;
    }

    createTemplate.mutate();
  }

  const templatesList = useMemo(() => templates?.modeles ?? [], [templates]);

  return (
    <section className="stack">
      <div className="section-header">
        <div>
          <p className="overline">Modèles personnalisés</p>
          <h2>Construit ta séance parfaite</h2>
        </div>
        <button className="btn" type="button" onClick={handleAddExercise}>
          <Plus size={18} /> Ajouter un exercice
        </button>
      </div>

      <div className="grid two-columns">
        <form className="card builder" onSubmit={handleSubmit}>
          <h3>Nouvelle séance</h3>
          <div className="form-grid">
            <div>
              <label htmlFor="nomModele">Nom</label>
              <input
                className="input"
                id="nomModele"
                value={nom}
                onChange={(event) => setNom(event.target.value)}
              />
            </div>
            <div className="full-width">
              <label htmlFor="descriptionModele">Description</label>
              <textarea
                className="textarea"
                id="descriptionModele"
                rows={2}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          </div>

          {exercises.map((exercise, idx) => (
            <div key={exercise.key} className="card nested-card">
              <header>
                <div>
                  <p className="overline">Exercice #{idx + 1}</p>
                  <h4>
                    {exerciseLibrary?.exercices.find((ex) => ex.id === exercise.exerciceId)?.name ||
                      'À définir'}
                  </h4>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => removeExercise(exercise.key)}
                >
                  <Trash2 size={16} />
                </button>
              </header>
              <div className="form-grid">
                <div className="full-width">
                  <label>Exercice</label>
                  <select
                    className="select"
                    value={exercise.exerciceId}
                    onChange={(event) =>
                      updateExercise(exercise.key, (prev) => ({ ...prev, exerciceId: event.target.value }))
                    }
                  >
                    <option value="">Choisir un mouvement</option>
                    {exerciseLibrary?.exercices.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.muscleGroup})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Repos entre séries (s)</label>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    value={exercise.reposEntreSeries}
                    onChange={(event) =>
                      updateExercise(exercise.key, (prev) => ({
                        ...prev,
                        reposEntreSeries: Number(event.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <label>Repos après exercice (s)</label>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    value={exercise.reposApresExercice}
                    onChange={(event) =>
                      updateExercise(exercise.key, (prev) => ({
                        ...prev,
                        reposApresExercice: Number(event.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="series-list">
                {exercise.series.map((serie, serieIdx) => (
                  <div key={`${exercise.key}-${serieIdx}`} className="series-row">
                    <p>Série {serieIdx + 1}</p>
                    <input
                      className="input"
                      type="number"
                      min={1}
                      value={serie.repetitionsCibles}
                      onChange={(event) =>
                        updateExercise(exercise.key, (prev) => ({
                          ...prev,
                          series: prev.series.map((s, i) =>
                            i === serieIdx ? { ...s, repetitionsCibles: Number(event.target.value) } : s,
                          ),
                        }))
                      }
                    />
                    <input
                      className="input"
                      type="number"
                      min={0}
                      value={serie.poidsCibleKg ?? ''}
                      onChange={(event) =>
                        updateExercise(exercise.key, (prev) => ({
                          ...prev,
                          series: prev.series.map((s, i) =>
                            i === serieIdx
                              ? { ...s, poidsCibleKg: event.target.value ? Number(event.target.value) : null }
                              : s,
                          ),
                        }))
                      }
                      placeholder="kg"
                    />
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() =>
                        updateExercise(exercise.key, (prev) => ({
                          ...prev,
                          series: prev.series.filter((_, i) => i !== serieIdx),
                        }))
                      }
                      disabled={exercise.series.length === 1}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    updateExercise(exercise.key, (prev) => ({ ...prev, series: [...prev.series, newSerie()] }))
                  }
                >
                  Ajouter une série
                </button>
              </div>
            </div>
          ))}

          {error && <p className="error-text">{error}</p>}
          <button className="btn" type="submit" disabled={createTemplate.isPending}>
            {createTemplate.isPending ? 'Enregistrement...' : 'Enregistrer le modèle'}
          </button>
        </form>

        <div className="card">
          <h3>Mes modèles</h3>
          {templatesList.length ? (
            <ul className="template-list">
              {templatesList.map((template) => (
                <li key={template.id}>
                  <div>
                    <strong>{template.nom}</strong>
                    <p>{template.exercices.length} exercices</p>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => deleteTemplate.mutate(template.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Aucun modèle pour le moment.</p>
          )}
        </div>
      </div>
    </section>
  );
}
