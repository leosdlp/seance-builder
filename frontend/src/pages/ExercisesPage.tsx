import { useDeferredValue, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import type { ExerciseDTO } from '../api/types';

export function ExercisesPage() {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ nom: '', groupeMusculaire: '', description: '' });
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['exercises', deferredSearch],
    queryFn: () =>
      apiClient.get<{ exercices: ExerciseDTO[] }>(
        deferredSearch ? `/exercises?recherche=${encodeURIComponent(deferredSearch)}` : '/exercises',
      ),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ exercice: ExerciseDTO }>(
        '/exercises',
        {
          nom: form.nom,
          groupeMusculaire: form.groupeMusculaire,
          description: form.description,
        },
        { auth: true },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exercises'] });
      setForm({ nom: '', groupeMusculaire: '', description: '' });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "Impossible d'ajouter l'exercice");
    },
  });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.nom || !form.groupeMusculaire) {
      setError('Merci de renseigner un nom et un groupe musculaire');
      return;
    }
    await createMutation.mutateAsync();
  }

  const exercises = useMemo(() => data?.exercices ?? [], [data]);

  return (
    <section className="stack">
      <div className="section-header">
        <div>
          <p className="overline">Catalogue partagé</p>
          <h2>Gestion des exercices</h2>
        </div>
        <input
          className="input"
          placeholder="Rechercher un exercice"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="grid two-columns">
        <div className="card">
          <h3>Créer un nouvel exercice</h3>
          <form className="form-grid" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="nom">Nom</label>
              <input
                className="input"
                id="nom"
                value={form.nom}
                onChange={(event) => setForm((prev) => ({ ...prev, nom: event.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="groupe">Groupe musculaire</label>
              <input
                className="input"
                id="groupe"
                value={form.groupeMusculaire}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, groupeMusculaire: event.target.value }))
                }
                required
              />
            </div>
            <div className="full-width">
              <label htmlFor="description">Description (optionnel)</label>
              <textarea
                className="textarea"
                id="description"
                rows={3}
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </div>
            {error && <p className="error-text">{error}</p>}
      <button className="btn" type="submit" disabled={createMutation.isPending}>
        {createMutation.isPending ? 'Création...' : 'Ajouter'}
      </button>
          </form>
        </div>

        <div className="card">
          <h3>Liste des exercices</h3>
          {isLoading ? (
            <p>Chargement...</p>
          ) : exercises.length ? (
            <ul className="exercise-list">
              {exercises.map((exercise) => (
                <li key={exercise.id}>
                  <div>
                    <strong>{exercise.name}</strong>
                    <p>{exercise.muscleGroup}</p>
                  </div>
                  {exercise.description && <span>{exercise.description}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p>Aucun exercice trouvé.</p>
          )}
        </div>
      </div>
    </section>
  );
}
