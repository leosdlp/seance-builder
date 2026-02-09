import type { FormEvent, ReactNode } from 'react';

interface AuthScaffoldProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AuthScaffold({ title, subtitle, children, footer, onSubmit }: AuthScaffoldProps) {
  return (
    <div className="auth-shell">
      <div className="auth-panel card">
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        <form className="auth-form" onSubmit={onSubmit}>
          {children}
        </form>
        <div className="auth-footer">{footer}</div>
      </div>
      <div className="auth-hero">
        <div>
          <p className="overline">Séance Builder</p>
          <h2>Planifie, exécute et suis ta progression sans friction.</h2>
          <p>Des temps de repos précis, des séries personnalisées, et une data claire pour progresser séance après séance.</p>
        </div>
      </div>
    </div>
  );
}
