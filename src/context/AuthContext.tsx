import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { authService } from '../services/authService';
import { invalidateCache } from '../utils/queryCache';
import {
  profileService,
  type ProfileRow,
  type ProfileUpdate,
  type LifestyleRow,
  type LifestyleUpdate,
} from '../services/profileService';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: ProfileRow | null;
  lifestyle: LifestyleRow | null;
  loading: boolean;
  isConfigured: boolean;
  isOnboarded: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: ProfileUpdate) => Promise<boolean>;
  updateLifestyle: (updates: LifestyleUpdate) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  lifestyle: null,
  loading: true,
  isConfigured: false,
  isOnboarded: false,
  signOut: async () => {},
  refreshProfile: async () => {},
  updateProfile: async () => false,
  updateLifestyle: async () => false,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [lifestyle, setLifestyle] = useState<LifestyleRow | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUserData = async (userId: string, currentUser?: User | null) => {
    if (!isSupabaseConfigured) return;
    try {
      let [fetchedProfile, fetchedLifestyle] = await Promise.all([
        profileService.getOwnProfile(userId),
        profileService.getLifestyle(userId),
      ]);

      // Resilient initialization: if user is authenticated but profile row is missing
      if (!fetchedProfile && currentUser) {
        const metadata = currentUser.user_metadata || {};
        await supabase.from('profiles').insert({
          id: userId,
          email: currentUser.email,
          name: metadata.name || 'Resident',
          city: metadata.city || 'Pune',
          locality: metadata.locality || 'Baner',
          budget: 20000,
          onboarding_completed: false,
        });
        invalidateCache(`profile:${userId}`); // drop the cached null
        fetchedProfile = await profileService.getOwnProfile(userId);
      }

      setProfile(fetchedProfile);
      setLifestyle(fetchedLifestyle);
    } catch (err) {
      console.error('Error loading resident profile:', err);
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    let loadedForUserId: string | null = null;
    let deferred: ReturnType<typeof setTimeout> | null = null;

    // onAuthStateChange is the single source of truth: it fires INITIAL_SESSION on
    // subscribe (replacing a separate getSession() call), then SIGNED_IN /
    // SIGNED_OUT / TOKEN_REFRESHED / USER_UPDATED. The callback must stay
    // synchronous: awaiting Supabase calls inside it can deadlock supabase-js's
    // auth lock, so profile loading is deferred with setTimeout.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      const nextUser = nextSession?.user ?? null;
      if (!nextUser) {
        loadedForUserId = null;
        setProfile(null);
        setLifestyle(null);
        setLoading(false);
        return;
      }

      // A refreshed token (or a repeat event for the same user) needs no refetch.
      if (event === 'TOKEN_REFRESHED' || loadedForUserId === nextUser.id) {
        setLoading(false);
        return;
      }

      loadedForUserId = nextUser.id;
      // Until the profile arrives we can't tell if onboarding is done. Without this, the route
      // guards send onboarded users through /onboarding right after login.
      setLoading(true);
      if (deferred) clearTimeout(deferred);
      deferred = setTimeout(() => {
        deferred = null;
        loadUserData(nextUser.id, nextUser).finally(() => {
          if (isMounted) setLoading(false);
        });
      }, 0);
    });

    return () => {
      isMounted = false;
      if (deferred) clearTimeout(deferred);
      subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setLifestyle(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadUserData(user.id, user);
    }
  }, [user]);

  const updateProfile = useCallback(async (updates: ProfileUpdate): Promise<boolean> => {
    if (!user) return false;
    const ok = await profileService.updateProfile(user.id, updates);
    if (ok) {
      await loadUserData(user.id, user);
    }
    return ok;
  }, [user]);

  const updateLifestyle = useCallback(async (updates: LifestyleUpdate): Promise<boolean> => {
    if (!user) return false;
    const ok = await profileService.updateLifestyle(user.id, updates);
    if (ok) {
      await loadUserData(user.id, user);
    }
    return ok;
  }, [user]);

  const isOnboarded = Boolean(profile?.onboarding_completed);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      session,
      profile,
      lifestyle,
      loading,
      isConfigured: isSupabaseConfigured,
      isOnboarded,
      signOut,
      refreshProfile,
      updateProfile,
      updateLifestyle,
    }),
    [user, session, profile, lifestyle, loading, isOnboarded, signOut, refreshProfile, updateProfile, updateLifestyle]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

export default AuthContext;
