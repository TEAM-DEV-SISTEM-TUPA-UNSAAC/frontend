"use client";

import { useCallback } from "react";
import ProtectedRoute from "@/components/Auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { consultarReniec, crearSolicitudVirtual } from "@/lib/solicitudesApi";
import type { ProcedimientoDetalle } from "@/types/catalogo";
import WizardSolicitud from "./WizardSolicitud";

interface TramiteProtegidoProps {
  procedimiento: ProcedimientoDetalle;
}

function WizardConectado({ procedimiento }: TramiteProtegidoProps) {
  const { user } = useAuth();

  const consultarIdentidad = useCallback((dni: string, signal: AbortSignal) => {
    return consultarReniec(dni, { signal });
  }, []);

  const enviarSolicitud = useCallback((datos: FormData) => {
    return crearSolicitudVirtual(datos);
  }, []);

  if (!user) return null;

  return (
    <WizardSolicitud
      procedimiento={procedimiento}
      sesion={{
        id: user.id,
        dni: user.numero_documento,
        correo: user.email,
      }}
      consultarReniec={consultarIdentidad}
      crearSolicitudVirtual={enviarSolicitud}
    />
  );
}

export default function TramiteProtegido({ procedimiento }: TramiteProtegidoProps) {
  return (
    <ProtectedRoute loadingLabel="Preparando asistente de solicitud virtual…">
      <WizardConectado procedimiento={procedimiento} />
    </ProtectedRoute>
  );
}
