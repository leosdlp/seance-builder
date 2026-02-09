import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { apiClient } from '../api/client';
import type { SessionHistoryItemDTO } from '../api/types';

export function HistoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['session-history'],
    queryFn: () => apiClient.get<{ seances: SessionHistoryItemDTO[] }>('/sessions/historique/liste'),
  });

  return (
    <section className="stack">
      <div className="section-header">
        <div>
          <p className="overline">Passé récent</p>
          <h2>Historique des séances</h2>
        </div>
      </div>
      <div className="card">
        {isLoading ? (
          <p>Chargement...</p>
        ) : data?.seances.length ? (
          <ul className="history-list">
            {data.seances.map((session) => (
              <li key={session.id}>
                <div>
                  <strong>{session.nom}</strong>
                  <p>
                    {session.termineeLe
                      ? format(new Date(session.termineeLe), 'dd MMM yyyy', { locale: fr })
                      : 'Non terminée'}
                  </p>
                </div>
                <span className={`status-chip ${session.statut.toLowerCase()}`}>
                  {session.statut === 'COMPLETED' ? 'Terminé' : session.statut === 'IN_PROGRESS' ? 'En cours' : 'Planifié'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>Aucune séance enregistrée.</p>
        )}
      </div>
    </section>
  );
}
