"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import ProtectedRoute from "@/components/Auth/ProtectedRoute";
import { getMisSolicitudes } from "@/lib/solicitudesApi";
import BandejaSolicitudes from "./BandejaSolicitudes";

function BandejaConectada() {
  const router = useRouter();

  const cargarSolicitudes = useCallback(async (signal: AbortSignal) => {
    const respuesta = await getMisSolicitudes({ page_size: 50 }, { signal });
    return respuesta.results;
  }, []);

  const descargarCargo = useCallback(
    async (codigo: string) => {
      router.push(`/solicitudes/${encodeURIComponent(codigo)}?imprimir=1`);
    },
    [router]
  );

  return (
    <BandejaSolicitudes
      getMisSolicitudes={cargarSolicitudes}
      descargarCargo={descargarCargo}
    />
  );
}

export default function MisSolicitudesProtegida() {
  return (
    <ProtectedRoute loadingLabel="Cargando tu bandeja de solicitudes…">
      <BandejaConectada />
    </ProtectedRoute>
  );
}
