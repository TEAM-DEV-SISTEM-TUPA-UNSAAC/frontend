"use client";

import { useMemo } from "react";
import { generateQrMatrix } from "@/lib/qrCode";

interface CodigoQrSvgProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}

const QUIET_ZONE = 4;

export default function CodigoQrSvg({
  value,
  size = 136,
  label = "Código QR de verificación de expediente",
  className,
}: CodigoQrSvgProps) {
  const { viewBoxSize, pathData } = useMemo(() => {
    const qr = generateQrMatrix(value || "https://tupa.unsaac.edu.pe");
    const parts: string[] = [];
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          parts.push(`M${c + QUIET_ZONE},${r + QUIET_ZONE}h1v1h-1z`);
        }
      }
    }
    return {
      viewBoxSize: qr.size + QUIET_ZONE * 2,
      pathData: parts.join(""),
    };
  }, [value]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
      <path d={pathData} fill="#0b192c" />
    </svg>
  );
}
