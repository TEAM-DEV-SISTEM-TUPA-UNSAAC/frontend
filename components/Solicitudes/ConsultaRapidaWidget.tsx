"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, KeyRound, Loader2, Search } from "lucide-react";
import { ApiError } from "@/lib/api";
import { consultaRapidaExpediente } from "@/lib/solicitudesApi";
import styles from "./ConsultaRapidaWidget.module.css";

export default function ConsultaRapidaWidget() {
  const router = useRouter();
  const [numero, setNumero] = useState("");
  const [clave, setClave] = useState("");
  const [consultando, setConsultando] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const numeroLimpio = numero.replace(/\s+/g, "").toUpperCase();
    const claveLimpia = clave.replace(/\s+/g, "").toUpperCase();

    if (!numeroLimpio || !claveLimpia) {
      setError("Ingresa el número de expediente y la clave de seguridad web.");
      return;
    }

    setConsultando(true);
    try {
      const resultado = await consultaRapidaExpediente({
        numero_expediente: numeroLimpio,
        clave_seguridad: claveLimpia,
      });
      router.push(
        `/solicitudes/${encodeURIComponent(resultado.numero_expediente)}?clave=${encodeURIComponent(claveLimpia)}`
      );
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo validar el expediente. Verifica el código y la clave ingresados."
      );
    } finally {
      setConsultando(false);
    }
  }

  return (
    <section
      id="consulta-rapida"
      className={styles.widget}
      aria-labelledby="titulo-consulta-home"
    >
      <div className={styles.info}>
        <span className={styles.eyebrow}>
          <span className={styles.dot} aria-hidden="true" />
          ATENCIÓN CIUDADANA Y TRAZABILIDAD
        </span>
        <h2 id="titulo-consulta-home">
          ¿Ya iniciaste un trámite? Consulta el estado de tu expediente
        </h2>
        <p>
          Ingresa el número de expediente emitido en Mesa de Partes (ej.{" "}
          <code>EXP-2026-000001</code>) y tu clave de seguridad web para revisar en tiempo real
          las etapas de trazabilidad y tu plazo legal.
        </p>
      </div>

      <form className={styles.form} noValidate onSubmit={handleSubmit}>
        <div className={styles.inputs}>
          <label className={styles.inputBox}>
            <Search size={16} aria-hidden="true" />
            <input
              type="text"
              aria-label="Número de expediente"
              placeholder="EXP-2026-000001"
              autoComplete="off"
              spellCheck={false}
              disabled={consultando}
              value={numero}
              onChange={(event) => setNumero(event.target.value.toUpperCase())}
              required
            />
          </label>

          <label className={styles.inputBox}>
            <KeyRound size={16} aria-hidden="true" />
            <input
              type="text"
              aria-label="Clave de seguridad web"
              placeholder="Clave web (UNS-XXXX-SEC)"
              autoComplete="off"
              spellCheck={false}
              disabled={consultando}
              value={clave}
              onChange={(event) => setClave(event.target.value.toUpperCase())}
              required
            />
          </label>

          <button type="submit" className={styles.btnConsultar} disabled={consultando}>
            {consultando ? (
              <>
                <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                Consultando…
              </>
            ) : (
              <>
                Consultar estado <ArrowRight size={16} aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            <CircleAlert size={15} aria-hidden="true" /> {error}
          </p>
        )}
      </form>
    </section>
  );
}
