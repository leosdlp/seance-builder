import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AuthScaffold } from './AuthScaffold';

export function LoginPage() {
  const navigate = useNavigate();
  const { login, status, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === 'authenticated' && user) {
    return <Navigate to="/app/dashboard" replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login({ email, motDePasse: password });
      navigate('/app/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de se connecter');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScaffold
      title="Ravi de te revoir"
      subtitle="Connecte-toi pour continuer tes entraînements"
      onSubmit={handleSubmit}
      footer={
        <p>
          Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
        </p>
      }
    >
      <div>
        <label htmlFor="email">Email</label>
        <input
          className="input"
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="password">Mot de passe</label>
        <input
          className="input"
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      {error && <p className="error-text">{error}</p>}
      <button className="btn" type="submit" disabled={loading}>
        {loading ? 'Connexion...' : 'Se connecter'}
      </button>
    </AuthScaffold>
  );
}
