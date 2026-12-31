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
import { ApiError } from "@/lib/api";
import { getAlertasCriticas } from "@/lib/adminApi";
import type { AlertasCriticasResponse } from "@/types/admin";

export interface AdminAlertasContextValue {
  alertas: AlertasCriticasResponse | null;
  isLoading: boolean;
  error: string | null;
  modalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  refreshAlertas: () => Promise<void>;
}

const AdminAlertasContext = createContext<AdminAlertasContextValue | null>(null);

export function AdminAlertasProvider({ children }: { children: ReactNode }) {
  const [alertas, setAlertas] = useState<AlertasCriticasResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const loadAlertas = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await getAlertasCriticas({ signal });
      if (!signal?.aborted) {
        setAlertas(data);
        setError(null);
        setIsLoading(false);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (!signal?.aborted) {
        setError(
          err instanceof ApiError
            ? err.detail
            : "No se pudieron consultar las alertas críticas de plazo."
        );
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loadAlertas(controller.signal));
    return () => controller.abort();
  }, [loadAlertas]);

  const refreshAlertas = useCallback(async () => {
    setIsLoading(true);
    await loadAlertas();
  }, [loadAlertas]);

  const openModal = useCallback(() => setModalOpen(true), []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  const value = useMemo<AdminAlertasContextValue>(
    () => ({
      alertas,
      isLoading,
      error,
      modalOpen,
      openModal,
      closeModal,
      refreshAlertas,
    }),
    [alertas, isLoading, error, modalOpen, openModal, closeModal, refreshAlertas]
  );

  return (
    <AdminAlertasContext.Provider value={value}>
      {children}
    </AdminAlertasContext.Provider>
  );
}

export function useAdminAlertas(): AdminAlertasContextValue {
  const ctx = useContext(AdminAlertasContext);
  if (!ctx) {
    throw new Error("useAdminAlertas debe utilizarse dentro de AdminAlertasProvider.");
  }
  return ctx;
}
