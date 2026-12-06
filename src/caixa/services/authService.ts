import type { User } from '@supabase/supabase-js';
import { DEFAULT_SALON_ID } from '../domain/defaults';
import type { AuthUserProfile, UserRole } from '../domain/types';
import { supabase } from './supabaseClient';

interface UserRoleRow {
  salon_id?: string | null;
  role?: string | null;
  display_name?: string | null;
}

function parseRole(raw: string | null | undefined): UserRole {
  if (raw === 'owner' || raw === 'manager' || raw === 'staff') {
    return raw;
  }
  return 'owner';
}

async function resolveProfile(user: User): Promise<AuthUserProfile> {
  const fallbackName = user.email?.split('@')[0] || 'Gina';
  if (!supabase) {
    return {
      userId: user.id,
      email: user.email || '',
      salonId: DEFAULT_SALON_ID,
      role: 'owner',
      displayName: fallbackName,
    };
  }

  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('salon_id, role, display_name')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error || !data) {
      return {
        userId: user.id,
        email: user.email || '',
        salonId: DEFAULT_SALON_ID,
        role: 'owner',
        displayName: fallbackName,
      };
    }

    const row = data as UserRoleRow;
    return {
      userId: user.id,
      email: user.email || '',
      salonId: row.salon_id || DEFAULT_SALON_ID,
      role: parseRole(row.role),
      displayName: row.display_name || fallbackName,
    };
  } catch {
    return {
      userId: user.id,
      email: user.email || '',
      salonId: DEFAULT_SALON_ID,
      role: 'owner',
      displayName: fallbackName,
    };
  }
}

export const authService = {
  async getCurrentUser(): Promise<AuthUserProfile | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) return null;
    return resolveProfile(data.session.user);
  },

  async signIn(email: string, password: string): Promise<AuthUserProfile> {
    if (!supabase) {
      throw new Error('Supabase não configurado neste ambiente.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message || 'E-mail ou senha inválidos.');
    }
    if (!data.user) {
      throw new Error('Não foi possível iniciar a sessão.');
    }
    return resolveProfile(data.user);
  },

  async signOut(): Promise<void> {
    if (!supabase) return;
    await supabase.auth.signOut();
  },

  onAuthStateChange(callback: (user: AuthUserProfile | null) => void): () => void {
    if (!supabase) return () => undefined;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        callback(null);
        return;
      }
      void resolveProfile(session.user).then(callback);
    });

    return () => {
      data.subscription.unsubscribe();
    };
  },
};
