"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  clearStoredSession,
  getMe,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredUser,
  loginCiudadano,
  loginPersonal,
  logoutSession,
  registrarCiudadano,
  subscribeAuthChange,
} from "@/lib/auth";
import type {
  LoginCiudadanoPayload,
  LoginPersonalPayload,
  RegistroCiudadanoPayload,
  UsuarioPerfil,
} from "@/types/auth";

export interface AuthContextValue {
  user: UsuarioPerfil | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isPersonal: boolean;
  loginAsCiudadano: (payload: LoginCiudadanoPayload) => Promise<UsuarioPerfil>;
  registerAsCiudadano: (payload: RegistroCiudadanoPayload) => Promise<UsuarioPerfil>;
  loginAsPersonal: (payload: LoginPersonalPayload) => Promise<UsuarioPerfil>;
  refreshUser: () => Promise<UsuarioPerfil | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UsuarioPerfil | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hydrateSession = useCallback(async (signal?: AbortSignal) => {
    const hasToken = Boolean(getStoredAccessToken() || getStoredRefreshToken());
    if (!hasToken) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    const cached = getStoredUser();
    if (cached) {
      setUser(cached);
    }

    try {
      const perfil = await getMe({ signal });
      if (!signal?.aborted) {
        setUser(perfil);
        setIsLoading(false);
      }
      return perfil;
    } catch {
      if (!signal?.aborted) {
        clearStoredSession();
        setUser(null);
        setIsLoading(false);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => hydrateSession(controller.signal));

    const unsubscribe = subscribeAuthChange(() => {
      const hasToken = Boolean(getStoredAccessToken() || getStoredRefreshToken());
      if (!hasToken) {
        setUser(null);
        setIsLoading(false);
        return;
      }
      const stored = getStoredUser();
      if (stored) {
        setUser(stored);
      }
    });

    return () => {
      controller.abort();
      unsubscribe();
    };
  }, [hydrateSession]);

  const loginAsCiudadano = useCallback(
    async (payload: LoginCiudadanoPayload): Promise<UsuarioPerfil> => {
      const session = await loginCiudadano(payload);
      setUser(session.user);
      setIsLoading(false);
      return session.user;
    },
    []
  );

  const registerAsCiudadano = useCallback(
    async (payload: RegistroCiudadanoPayload): Promise<UsuarioPerfil> => {
      const session = await registrarCiudadano(payload);
      setUser(session.user);
      setIsLoading(false);
      return session.user;
    },
    []
  );

  const loginAsPersonal = useCallback(
    async (payload: LoginPersonalPayload): Promise<UsuarioPerfil> => {
      const session = await loginPersonal(payload);
      setUser(session.user);
      setIsLoading(false);
      return session.user;
    },
    []
  );

  const refreshUser = useCallback(async (): Promise<UsuarioPerfil | null> => {
    return hydrateSession();
  }, [hydrateSession]);

  const logout = useCallback(async (): Promise<void> => {
    await logoutSession();
    setUser(null);
    setIsLoading(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      isPersonal: Boolean(user?.es_personal),
      loginAsCiudadano,
      registerAsCiudadano,
      loginAsPersonal,
      refreshUser,
      logout,
    }),
    [
      user,
      isLoading,
      loginAsCiudadano,
      registerAsCiudadano,
      loginAsPersonal,
      refreshUser,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe utilizarse dentro de un AuthProvider.");
  }
  return ctx;
}
