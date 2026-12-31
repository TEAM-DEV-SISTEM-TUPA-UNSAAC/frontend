"use client";

import { useMemo } from "react";
import { encodeCode39 } from "@/lib/barcode";

interface CodigoBarrasSvgProps {
  value: string;
  height?: number;
  label?: string;
  className?: string;
}

export default function CodigoBarrasSvg({
  value,
  height = 46,
  label,
  className,
}: CodigoBarrasSvgProps) {
  const geometry = useMemo(() => encodeCode39(value), [value]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${geometry.totalWidth} ${height}`}
      width="100%"
      height={height}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={label ?? `Código de barras del expediente ${geometry.encodedValue}`}
      className={className}
      shapeRendering="crispEdges"
    >
      <rect x={0} y={0} width={geometry.totalWidth} height={height} fill="#ffffff" />
      {geometry.bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={0}
          width={bar.width}
          height={height}
          fill="#0b192c"
        />
      ))}
    </svg>
  );
}
