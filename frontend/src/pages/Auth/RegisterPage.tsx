import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AuthScaffold } from './AuthScaffold';

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, status, user } = useAuth();
  const [prenom, setPrenom] = useState('');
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
      await register({ prenom, email, motDePasse: password });
      navigate('/app/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de créer l'utilisateur");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScaffold
      title="Crée ton espace"
      subtitle="Configure ton compte et construis tes séances sur mesure"
      onSubmit={handleSubmit}
      footer={
        <p>
          Déjà un compte ? <Link to="/login">Se connecter</Link>
        </p>
      }
    >
      <div>
        <label htmlFor="prenom">Prénom</label>
        <input
          className="input"
          id="prenom"
          value={prenom}
          onChange={(event) => setPrenom(event.target.value)}
          required
        />
      </div>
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
        {loading ? 'Création...' : "S'inscrire"}
      </button>
    </AuthScaffold>
  );
}
