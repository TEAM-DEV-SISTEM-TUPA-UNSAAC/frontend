"use client";

import { useId, useState } from "react";
import type { RequisitoTUPA } from "@/types/catalogo";

interface RequisitoAccordionProps {
  requisito: RequisitoTUPA;
}

function getShortTitle(descripcion: string): string {
  const normalized = descripcion.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "Requisito";
  }
  if (normalized.length <= 96) {
    return normalized;
  }
  return `${normalized.slice(0, 93).trimEnd()}…`;
}

const URL_PATTERN = /(https?:\/\/[^\s)]+)/g;

function TextWithLinks({ text }: { text: string }) {
  const parts = text.split(URL_PATTERN);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("http://") || part.startsWith("https://")) {
          return (
            <a
              key={`${part}-${index}`}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
            >
              {part}
            </a>
          );
        }
        return <span key={`${part}-${index}`}>{part}</span>;
      })}
    </>
  );
}

export default function RequisitoAccordion({
  requisito,
}: RequisitoAccordionProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonId = useId();
  const shortTitle = getShortTitle(requisito.descripcion);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <button
        id={buttonId}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700"
      >
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">
          {requisito.orden}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold leading-relaxed text-slate-900">
            {shortTitle}
          </span>
          {requisito.es_obligatorio ? (
            <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              Obligatorio
            </span>
          ) : null}
        </span>
        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? (
              <path strokeLinecap="round" d="M5 12h14" />
            ) : (
              <path strokeLinecap="round" d="M12 5v14M5 12h14" />
            )}
          </svg>
        </span>
      </button>

      {open ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          className="border-t border-slate-100 px-4 pb-4 pt-4 sm:px-5"
        >
          <p className="break-words whitespace-pre-line text-sm leading-relaxed text-slate-700">
            <TextWithLinks text={requisito.descripcion} />
          </p>
          {requisito.nota_aclaratoria ? (
            <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-sm leading-relaxed text-blue-900">
              <span className="font-semibold">Nota: </span>
              <TextWithLinks text={requisito.nota_aclaratoria} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
