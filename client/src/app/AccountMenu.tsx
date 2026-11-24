import { LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../lib/http';

export function AccountMenu() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const menu = useRef<HTMLDetailsElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener('click', closeOnOutsideClick);
    return () => document.removeEventListener('click', closeOnOutsideClick);
  }, []);

  if (!user) return null;

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/signin', { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <details className="account" ref={menu}>
      <summary className="account__toggle" aria-label={`Account: ${user.email}`}>
        <span aria-hidden="true">{user.email.charAt(0).toUpperCase()}</span>
      </summary>
      <div className="account__menu">
        <p className="account__email">{user.email}</p>
        {error && <p className="field__error">{error}</p>}
        <button type="button" className="button button--block" onClick={handleSignOut}>
          <LogOut size={16} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </details>
  );
}
