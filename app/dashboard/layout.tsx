import { Suspense } from "react";
import type { ReactNode } from "react";
import ProtectedRoute from "@/components/Auth/ProtectedRoute";
import AdminShell from "@/components/Admin/AdminShell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "60vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#64748b",
            fontSize: "0.95rem",
          }}
        >
          Cargando panel administrativo…
        </div>
      }
    >
      <ProtectedRoute
        requirePersonal
        loadingLabel="Verificando acceso administrativo…"
      >
        <AdminShell>{children}</AdminShell>
      </ProtectedRoute>
    </Suspense>
  );
}
