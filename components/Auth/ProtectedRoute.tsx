"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { consumeSessionExpiredFlag } from "@/lib/auth";
import type { RolUsuario } from "@/types/auth";
import styles from "./ProtectedRoute.module.css";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: readonly RolUsuario[];
  requirePersonal?: boolean;
  loadingLabel?: string;
}

export default function ProtectedRoute({
  children,
  allowedRoles,
  requirePersonal = false,
  loadingLabel = "Verificando sesión…",
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.toString();
  const currentUrl = currentSearch ? `${pathname}?${currentSearch}` : pathname || "/";

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const expired = consumeSessionExpiredFlag();
      const params = new URLSearchParams({ next: currentUrl });
      if (expired) {
        params.set("motivo", "sesion_expirada");
      }
      router.replace(`/login?${params.toString()}`);
    }
  }, [isLoading, isAuthenticated, router, currentUrl]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className={styles.estado} role="status" aria-live="polite">
        <Loader2 size={28} className={styles.spinner} aria-hidden="true" />
        <p>{isLoading ? loadingLabel : "Redirigiendo a inicio de sesión…"}</p>
      </div>
    );
  }

  const roleMismatch =
    (requirePersonal && !user.es_personal) ||
    (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.rol));

  if (roleMismatch) {
    const fallbackHref = user.es_personal ? "/dashboard" : "/solicitudes";
    const fallbackText = user.es_personal
      ? "Ir al Panel Administrativo"
      : "Ir a Mis Solicitudes";

    return (
      <div className={styles.pagina}>
        <section className={styles.card} role="alert" aria-labelledby="titulo-sin-permiso">
          <span className={styles.icono} aria-hidden="true">
            <ShieldAlert size={30} />
          </span>
          <h1 id="titulo-sin-permiso">Acceso restringido por rol</h1>
          <p>
            Tu cuenta (<strong>{user.rol_label}</strong>) no cuenta con permisos para acceder a
            esta sección del Portal TUPA UNSAAC.
          </p>
          <div className={styles.acciones}>
            <Link href={fallbackHref} className={styles.btnPrimario}>
              {fallbackText}
            </Link>
            <Link href="/catalogo" className={styles.btnSecundario}>
              <ArrowLeft size={16} aria-hidden="true" /> Volver al Catálogo
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <>{children}</>;
}
