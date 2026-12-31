import { ApiError, apiRequest } from "@/lib/api";
import type { FetchOptions } from "@/lib/api";
import type {
  AuthSessionResponse,
  AuthTokens,
  LoginCiudadanoPayload,
  LoginPersonalPayload,
  LogoutResponse,
  RefreshTokenResponse,
  RegistroCiudadanoPayload,
  UsuarioPerfil,
} from "@/types/auth";

const ACCESS_TOKEN_KEY = "tupa_access_token";
const REFRESH_TOKEN_KEY = "tupa_refresh_token";
const USER_PROFILE_KEY = "tupa_user_perfil";
const SESSION_EXPIRED_KEY = "tupa_session_expired";
const AUTH_CHANGE_EVENT = "tupa:auth-change";

const LEGACY_ACCESS_KEYS = ["access_token", "tupa.access"] as const;
const LEGACY_REFRESH_KEYS = ["refresh_token", "tupa.refresh"] as const;
const LEGACY_BUNDLE_KEYS = ["tupa_auth_tokens", "tupa_auth_session", "auth_tokens"] as const;

let inflightRefresh: Promise<string | null> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function emitAuthChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

function readFromLegacyBundles(field: "access" | "refresh"): string | null {
  if (typeof window === "undefined") return null;
  for (const key of LEGACY_BUNDLE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) continue;
      const direct = parsed[field];
      if (typeof direct === "string" && direct.trim()) return direct.trim();
      if (
        isRecord(parsed.tokens) &&
        typeof parsed.tokens[field] === "string" &&
        parsed.tokens[field].trim()
      ) {
        return parsed.tokens[field].trim();
      }
    } catch {
      // Ignora entradas corruptas o almacenamiento bloqueado.
    }
  }
  return null;
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  const keys = [ACCESS_TOKEN_KEY, ...LEGACY_ACCESS_KEYS];
  for (const key of keys) {
    try {
      const value = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      if (value && value.trim()) return value.trim();
    } catch {
      // Almacenamiento restringido por el navegador.
    }
  }
  return readFromLegacyBundles("access");
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  const keys = [REFRESH_TOKEN_KEY, ...LEGACY_REFRESH_KEYS];
  for (const key of keys) {
    try {
      const value = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      if (value && value.trim()) return value.trim();
    } catch {
      // Almacenamiento restringido por el navegador.
    }
  }
  return readFromLegacyBundles("refresh");
}

export function getStoredTokens(): AuthTokens | null {
  const access = getStoredAccessToken();
  const refresh = getStoredRefreshToken();
  if (!access || !refresh) return null;
  return { access, refresh };
}

function isUsuarioPerfil(value: unknown): value is UsuarioPerfil {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.username === "string" &&
    typeof value.email === "string" &&
    typeof value.nombre_completo === "string" &&
    typeof value.rol === "string" &&
    typeof value.tipo_documento === "string" &&
    typeof value.numero_documento === "string" &&
    typeof value.es_personal === "boolean"
  );
}

export function getStoredUser(): UsuarioPerfil | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isUsuarioPerfil(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(
  tokens: AuthTokens,
  user?: UsuarioPerfil | null
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
    window.sessionStorage.removeItem(SESSION_EXPIRED_KEY);
    if (user) {
      window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
    }
  } catch {
    // El navegador bloqueó el acceso a localStorage.
  }
  emitAuthChange();
}

export function markSessionExpired(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_EXPIRED_KEY, "1");
  } catch {
    // Ignorar si sessionStorage no está disponible.
  }
}

export function consumeSessionExpiredFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const expired = window.sessionStorage.getItem(SESSION_EXPIRED_KEY) === "1";
    if (expired) {
      window.sessionStorage.removeItem(SESSION_EXPIRED_KEY);
    }
    return expired;
  } catch {
    return false;
  }
}

export function saveStoredUser(user: UsuarioPerfil): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
  } catch {
    // Ignorar si el almacenamiento no está disponible.
  }
  emitAuthChange();
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  const keysToClear = [
    ACCESS_TOKEN_KEY,
    REFRESH_TOKEN_KEY,
    USER_PROFILE_KEY,
    ...LEGACY_ACCESS_KEYS,
    ...LEGACY_REFRESH_KEYS,
    ...LEGACY_BUNDLE_KEYS,
  ];
  for (const key of keysToClear) {
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignorar si el almacenamiento no está disponible.
    }
  }
  emitAuthChange();
}

export function subscribeAuthChange(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === ACCESS_TOKEN_KEY ||
      event.key === REFRESH_TOKEN_KEY ||
      event.key === USER_PROFILE_KEY
    ) {
      listener();
    }
  };
  window.addEventListener(AUTH_CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export async function loginCiudadano(
  payload: LoginCiudadanoPayload,
  options: FetchOptions = {}
): Promise<AuthSessionResponse> {
  const session = await apiRequest<AuthSessionResponse>("/auth/ciudadano/login/", {
    ...options,
    method: "POST",
    cache: "no-store",
    body: {
      tipo_documento: payload.tipo_documento ?? "DNI",
      numero_documento: payload.numero_documento.trim().toUpperCase(),
      password: payload.password,
    },
  });
  saveStoredSession({ access: session.access, refresh: session.refresh }, session.user);
  return session;
}

export async function registrarCiudadano(
  payload: RegistroCiudadanoPayload,
  options: FetchOptions = {}
): Promise<AuthSessionResponse> {
  const session = await apiRequest<AuthSessionResponse>("/auth/ciudadano/registro/", {
    ...options,
    method: "POST",
    cache: "no-store",
    body: {
      tipo_documento: payload.tipo_documento ?? "DNI",
      numero_documento: payload.numero_documento.trim().toUpperCase(),
      nombres: payload.nombres.trim(),
      apellidos: payload.apellidos.trim(),
      email: payload.email.trim().toLowerCase(),
      telefono: (payload.telefono ?? "").trim(),
      password: payload.password,
    },
  });
  saveStoredSession({ access: session.access, refresh: session.refresh }, session.user);
  return session;
}

export async function loginPersonal(
  payload: LoginPersonalPayload,
  options: FetchOptions = {}
): Promise<AuthSessionResponse> {
  const session = await apiRequest<AuthSessionResponse>("/auth/personal/login/", {
    ...options,
    method: "POST",
    cache: "no-store",
    body: {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    },
  });
  saveStoredSession({ access: session.access, refresh: session.refresh }, session.user);
  return session;
}

export async function refreshAccessToken(
  explicitRefreshToken?: string,
  options: FetchOptions = {}
): Promise<string | null> {
  const refresh = explicitRefreshToken?.trim() || getStoredRefreshToken();
  if (!refresh) {
    if (!explicitRefreshToken && getStoredAccessToken()) {
      markSessionExpired();
      clearStoredSession();
    }
    return null;
  }

  if (!explicitRefreshToken && inflightRefresh) {
    return inflightRefresh;
  }

  const runRefresh = async (): Promise<string | null> => {
    try {
      const response = await apiRequest<RefreshTokenResponse>("/auth/refresh/", {
        ...options,
        method: "POST",
        cache: "no-store",
        body: { refresh },
      });

      const nextAccess = response.access?.trim();
      if (!nextAccess) return null;

      saveStoredSession({
        access: nextAccess,
        refresh: response.refresh?.trim() || refresh,
      });
      return nextAccess;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.status === 401)) {
        markSessionExpired();
        clearStoredSession();
      }
      return null;
    }
  };

  if (explicitRefreshToken) {
    return runRefresh();
  }

  inflightRefresh = runRefresh().finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

export async function getMe(options: FetchOptions = {}): Promise<UsuarioPerfil> {
  const token = getStoredAccessToken() ?? (await refreshAccessToken(undefined, options));
  if (!token) {
    throw new ApiError(401, "No existe una sesión activa.");
  }

  const perfil = await apiRequest<UsuarioPerfil>("/auth/me/", {
    ...options,
    method: "GET",
    cache: "no-store",
    accessToken: token,
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
  saveStoredUser(perfil);
  return perfil;
}

export async function logoutSession(options: FetchOptions = {}): Promise<void> {
  const token = getStoredAccessToken();
  if (token) {
    try {
      await apiRequest<LogoutResponse>("/auth/logout/", {
        ...options,
        method: "POST",
        cache: "no-store",
        accessToken: token,
      });
    } catch {
      // Aunque falle la red o el token haya vencido, siempre se limpia la sesión local.
    }
  }
  clearStoredSession();
}
