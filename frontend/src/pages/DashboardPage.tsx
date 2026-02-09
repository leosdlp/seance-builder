import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Activity, TrendingUp } from 'lucide-react';
import { apiClient } from '../api/client';
import type { DashboardStatsDTO, ExerciseDTO, ProgressPointDTO } from '../api/types';

function formatDate(value?: string | null) {
  if (!value) return '—';
  return format(new Date(value), "dd MMM yyyy", { locale: fr });
}

export function DashboardPage() {
  const { data: dashboard, isLoading: dashboardLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiClient.get<DashboardStatsDTO>('/analytics/dashboard'),
  });

  const { data: exerciseResponse } = useQuery({
    queryKey: ['exercises', 'dashboard'],
    queryFn: () => apiClient.get<{ exercices: ExerciseDTO[] }>('/exercises'),
  });

  const [selectedExercise, setSelectedExercise] = useState<string>('');

  useEffect(() => {
    if (exerciseResponse?.exercices.length && !selectedExercise) {
      setSelectedExercise(exerciseResponse.exercices[0].id);
    }
  }, [exerciseResponse, selectedExercise]);

  const { data: progressionData, isLoading: progressionLoading } = useQuery({
    queryKey: ['progression', selectedExercise],
    queryFn: () =>
      apiClient.get<{ progression: ProgressPointDTO[] }>(
        `/analytics/progression?exerciseId=${selectedExercise}`,
      ),
    enabled: Boolean(selectedExercise),
  });

  const chartData = useMemo(
    () =>
      progressionData?.progression.map((point) => ({
        date: format(new Date(point.jour), 'dd MMM', { locale: fr }),
        poids: point.poids_max ?? 0,
        reps: point.reps_moyenne ?? 0,
      })) ?? [],
    [progressionData],
  );

  return (
    <section className="stack">
      <div className="section-header">
        <div>
          <p className="overline">Aperçu</p>
          <h2>Ton activité</h2>
        </div>
      </div>

      <div className="grid stats-grid">
        <div className="card stat-card">
          <p className="overline">Séances totales</p>
          <h3>{dashboardLoading ? '...' : dashboard?.stats.totalSeances ?? 0}</h3>
        </div>
        <div className="card stat-card">
          <p className="overline">Séances terminées</p>
          <h3>{dashboardLoading ? '...' : dashboard?.stats.seancesTerminees ?? 0}</h3>
        </div>
        <div className="card stat-card">
          <p className="overline">Séries cumulées</p>
          <h3>{dashboardLoading ? '...' : dashboard?.stats.totalSeries ?? 0}</h3>
        </div>
      </div>

      <div className="grid two-columns">
        <div className="card">
          <header className="card-header">
            <div>
              <p className="overline">Progression des charges</p>
              <h3>Poids max par jour</h3>
            </div>
            <select
              className="select"
              value={selectedExercise}
              onChange={(event) => setSelectedExercise(event.target.value)}
              disabled={!exerciseResponse?.exercices.length}
            >
              {exerciseResponse?.exercices.length ? (
                exerciseResponse.exercices.map((exercise) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.name} ({exercise.muscleGroup})
                  </option>
                ))
              ) : (
                <option value="">Aucun exercice</option>
              )}
            </select>
          </header>
          <div style={{ height: 280 }}>
            {progressionLoading ? (
              <p>Chargement du graphique...</p>
            ) : chartData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPoids" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="10%" stopColor="#094ec8" stopOpacity={0.7} />
                      <stop offset="90%" stopColor="#094ec8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="var(--muted)" tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted)" tickLine={false} axisLine={false} width={50} />
                  <Tooltip contentStyle={{ background: '#0c1834', borderRadius: '12px', border: 'none' }} />
                  <Area type="monotone" dataKey="poids" stroke="#3f8cff" strokeWidth={2} fill="url(#colorPoids)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p>Aucune donnée pour le moment.</p>
            )}
          </div>
        </div>

        <div className="card">
          <header className="card-header">
            <div>
              <p className="overline">Dernières séances</p>
              <h3>Historique express</h3>
            </div>
            <Activity size={20} color="#3ad9a6" />
          </header>
          {dashboard?.dernieresSeances.length ? (
            <ul className="session-list">
              {dashboard.dernieresSeances.map((session) => (
                <li key={session.id}>
                  <div>
                    <strong>{session.nom}</strong>
                    <p>{formatDate(session.termineeLe)}</p>
                  </div>
                  <span>{session.nbExercices} exos</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Aucune séance terminée pour l'instant.</p>
          )}
        </div>
      </div>

      <div className="card highlight">
        <TrendingUp size={32} />
        <div>
          <h3>Pense à mettre à jour tes charges</h3>
          <p>Plus tes données sont précises, plus tes prochaines séances seront calibrées.</p>
        </div>
      </div>
    </section>
  );
}
