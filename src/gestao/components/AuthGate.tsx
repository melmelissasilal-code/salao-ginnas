import { useEffect, useState, type ReactNode } from 'react';
import { KeyRound, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { DEFAULT_SALON_ID } from '../../caixa/domain/defaults';
import type { AuthUserProfile } from '../../caixa/domain/types';
import { authService } from '../../caixa/services/authService';
import { verifyOwnerPin } from '../../caixa/services/pinService';
import { isAuthRequired, isSupabaseConfigured } from '../../caixa/services/supabaseClient';

interface AuthGateProps {
  children: (ctx: { user: AuthUserProfile | null; onSignOut: () => Promise<void> }) => ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const [checking, setChecking] = useState<boolean>(isSupabaseConfigured);
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [pinBypassed, setPinBypassed] = useState<boolean>(false);

  const [mode, setMode] = useState<'email' | 'pin'>('email');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setChecking(false);
      return;
    }

    let mounted = true;
    const timeoutId = window.setTimeout(() => {
      if (mounted) setChecking(false);
    }, 5000);

    void authService
      .getCurrentUser()
      .then((profile) => {
        if (mounted) {
          setUser(profile);
          setChecking(false);
        }
      })
      .catch(() => {
        if (mounted) setChecking(false);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    const unsubscribe = authService.onAuthStateChange((profile) => {
      if (mounted) setUser(profile);
    });

    return () => {
      mounted = false;
      window.clearTimeout(timeoutId);
      unsubscribe();
    };
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Informe e-mail e senha.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const profile = await authService.signIn(email, password);
      setUser(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao entrar.';
      const lower = msg.toLowerCase();
      if (
        lower.includes('fetch') ||
        lower.includes('network') ||
        lower.includes('timeout') ||
        lower.includes('503') ||
        lower.includes('504')
      ) {
        setError('Supabase indisponível no momento. Use a aba PIN (Backup/Offline) acima.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const ok = await verifyOwnerPin(pin);
      if (ok) {
        setPinBypassed(true);
        setPin('');
      } else {
        setError('PIN incorreto.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await authService.signOut();
    } catch {
      // Permite sair mesmo se o Supabase estiver fora do ar
    }
    setUser(null);
    setPinBypassed(false);
  };

  if (!isSupabaseConfigured) {
    return (
      <>
        {children({
          user: {
            userId: 'local-owner',
            email: 'modo-local@salaoginnas.local',
            salonId: DEFAULT_SALON_ID,
            role: 'owner',
            displayName: 'Gina (Modo Local)',
          },
          onSignOut: handleSignOut,
        })}
      </>
    );
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-[#FAF6F4] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 border border-[#1C191D]/10 text-sm font-semibold text-[#1C191D]/70">
          Verificando sessão...
        </div>
      </div>
    );
  }

  if (user && user.role === 'staff') {
    return (
      <div className="min-h-screen bg-[#FAF6F4] flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white rounded-2xl p-6 border border-[#1C191D]/10 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#1C191D] text-[#D8B27A] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-extrabold text-[#1C191D]">Acesso restrito à gestão</h1>
            <p className="text-xs text-[#1C191D]/70">
              A conta <strong>{user.displayName}</strong> tem permissão apenas de balcão. Use{' '}
              <a href="/caixa" className="text-[#D48394] font-bold underline">
                /caixa
              </a>{' '}
              para registrar atendimentos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full min-h-[44px] rounded-xl bg-[#1C191D] text-white text-xs font-bold"
          >
            Trocar de conta
          </button>
        </div>
      </div>
    );
  }

  if (user || (!isAuthRequired && pinBypassed)) {
    return <>{children({ user, onSignOut: handleSignOut })}</>;
  }

  return (
    <div className="min-h-screen bg-[#FAF6F4] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 border border-[#1C191D]/10 shadow-xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#1C191D] text-[#D8B27A] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#1C191D]">Central de Gestão</h1>
            <p className="text-xs text-[#1C191D]/65">
              Salão Ginnas · ERP, CRM de Clientes &amp; Catálogo
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-[#FAF6F4] p-1 rounded-xl border border-[#1C191D]/10">
          <button
            type="button"
            onClick={() => {
              setMode('email');
              setError('');
            }}
            className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
              mode === 'email' ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/70'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            Conta Supabase
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('pin');
              setError('');
            }}
            className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
              mode === 'pin' ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/70'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            PIN (Backup/Offline)
          </button>
        </div>

        {mode === 'email' ? (
          <form onSubmit={(e) => void handleEmailLogin(e)} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="gina@salaoginnas.com.br"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">Senha</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            {error && <p className="text-xs font-bold text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
            >
              {submitting ? 'Entrando...' : 'Entrar na Central'}
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handlePinLogin(e)} className="space-y-3">
            <p className="text-xs text-[#1C191D]/70 bg-amber-50 border border-amber-200 rounded-xl p-3">
              Acesso rápido com PIN — continua funcionando mesmo se o Supabase estiver fora do ar ou em pausa.
            </p>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                PIN da Proprietária
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full min-h-[48px] text-center text-xl tracking-[0.4em] font-extrabold rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20"
              />
            </div>
            {error && <p className="text-xs font-bold text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
            >
              {submitting ? 'Validando...' : 'Desbloquear com PIN'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-[#1C191D]/10 flex items-center justify-between text-xs text-[#1C191D]/65">
          <a href="/caixa" className="hover:text-[#1C191D] font-semibold">
            ← Ir para /caixa
          </a>
          <a href="/" className="hover:text-[#1C191D] font-semibold">
            Ver site público
          </a>
        </div>
      </div>
    </div>
  );
}
