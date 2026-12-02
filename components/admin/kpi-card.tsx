"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface KPICardProps {
  title: string;
  value: string;
  trend: number | null;
  trendLabel?: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: "pink" | "champagne" | "black" | "bianca";
  graphData: number[];
  href?: string;
}

const accentStyles = {
  pink: {
    iconWrap: "bg-pink-900 text-white",
    stroke: "#6B1839",
    fillFrom: "rgba(107, 24, 57, 0.28)",
    fillTo: "rgba(107, 24, 57, 0.02)",
    pointStroke: "white",
  },
  champagne: {
    iconWrap: "bg-brand-champagne text-white",
    stroke: "#857D71",
    fillFrom: "rgba(133, 125, 113, 0.28)",
    fillTo: "rgba(133, 125, 113, 0.02)",
    pointStroke: "white",
  },
  black: {
    iconWrap: "bg-brand-black text-white",
    stroke: "#211f1c",
    fillFrom: "rgba(33, 31, 28, 0.22)",
    fillTo: "rgba(33, 31, 28, 0.02)",
    pointStroke: "white",
  },
  bianca: {
    iconWrap: "bg-brand-sweet-bianca text-pink-900",
    stroke: "#EED9DE",
    fillFrom: "rgba(238, 217, 222, 0.55)",
    fillTo: "rgba(238, 217, 222, 0.05)",
    pointStroke: "#211f1c",
  },
} as const;

/** Black accent vanishes on dark cards — flip to sweet bianca / white. */
const blackAccentDark = {
  iconWrap: "bg-white text-brand-black",
  stroke: "#EED9DE",
  fillFrom: "rgba(238, 217, 222, 0.5)",
  fillTo: "rgba(238, 217, 222, 0.04)",
  pointStroke: "#211f1c",
} as const;

function createSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return "";
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  const allSameY = points.every((p) => Math.abs(p.y - points[0].y) < 0.01);
  if (allSameY) {
    return `M ${points[0].x} ${points[0].y} L ${points[points.length - 1].x} ${points[points.length - 1].y}`;
  }

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return path;
}

function percentChangeLabel(trend: number | null) {
  if (trend === null) return null;
  if (trend === 0) return "0.0%";
  return `${Math.abs(trend).toFixed(1)}%`;
}

export function KPICard({
  title,
  value,
  trend,
  trendLabel,
  subtitle,
  icon,
  accent = "pink",
  graphData,
  href,
}: KPICardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const graphRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const styles =
    accent === "black" && isDark ? blackAccentDark : accentStyles[accent];

  const safeData = graphData.length > 1 ? graphData : [...graphData, ...graphData];
  const maxValue = Math.max(...safeData, 0);
  const minValue = Math.min(...safeData, 0);
  const rawRange = maxValue - minValue;
  const range = rawRange > 0 ? rawRange : 1;

  const points = safeData.map((pointValue, index) => {
    const x = safeData.length === 1 ? 150 : (index / (safeData.length - 1)) * 300;
    const normalizedY = rawRange > 0 ? (pointValue - minValue) / range : 0.5;
    const y = 70 - normalizedY * 52;
    return { x, y, value: pointValue };
  });

  const smoothPath = createSmoothPath(points);
  const areaPath = smoothPath ? `${smoothPath} L 300 80 L 0 80 Z` : "";
  const trendText = percentChangeLabel(trend);
  const isPositive = trend !== null && trend > 0;
  const isNegative = trend !== null && trend < 0;
  const isNeutral = trend === 0;

  const handleMouseMove = (e: React.MouseEvent<SVGElement>, index: number) => {
    if (!graphRef.current) return;
    const rect = graphRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setTooltipPosition({
      x: Math.max(40, Math.min(x, rect.width - 40)),
      y: Math.max(8, Math.min(y - 8, rect.height - 40)),
    });
    setHoveredIndex(index);
  };

  const card = (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] transition dark:border-white/10 dark:bg-[#211f1c]">
      <div className="flex flex-1 flex-col p-5 pb-3">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-md",
              styles.iconWrap
            )}
          >
            {icon}
          </div>
          {trendText ? (
            <div
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium",
                isPositive && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
                isNegative && "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
                isNeutral && "bg-[#f4f0eb] text-brand-champagne dark:bg-white/10 dark:text-white/55"
              )}
              title={trendLabel}
            >
              {isPositive && <TrendingUp className="h-3.5 w-3.5" />}
              {isNegative && <TrendingDown className="h-3.5 w-3.5" />}
              {isNeutral && <Minus className="h-3.5 w-3.5" />}
              <span>{trendText}</span>
            </div>
          ) : (
            <span className="text-[11px] uppercase tracking-[0.12em] text-brand-champagne/80 dark:text-white/35">
              —
            </span>
          )}
        </div>

        <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne dark:text-white/45">
          {title}
        </p>
        <p className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-[1.75rem]">
          {value}
        </p>
        <div className="mt-1.5 min-h-[2.5rem]">
          {subtitle ? (
            <p className="text-xs text-brand-champagne dark:text-white/40">{subtitle}</p>
          ) : null}
          {trendLabel && trendText !== null && (
            <p className="mt-1 text-xs text-brand-champagne dark:text-white/40">{trendLabel}</p>
          )}
        </div>
      </div>

      <div className="relative mt-auto h-16 shrink-0" ref={graphRef}>
        <svg
          className="h-full w-full"
          viewBox="0 0 300 80"
          preserveAspectRatio="none"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          <defs>
            <linearGradient id={`kpi-fill-${title.replace(/\s+/g, "-").toLowerCase()}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={styles.fillFrom} />
              <stop offset="100%" stopColor={styles.fillTo} />
            </linearGradient>
          </defs>
          {areaPath && (
            <path d={areaPath} fill={`url(#kpi-fill-${title.replace(/\s+/g, "-").toLowerCase()})`} />
          )}
          {smoothPath && (
            <path
              d={smoothPath}
              fill="none"
              stroke={styles.stroke}
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {points.map((point, index) => {
            const hoverWidth = 300 / Math.max(points.length, 1);
            return (
              <g key={index}>
                {hoveredIndex === index && (
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={3.5}
                    fill={styles.stroke}
                    stroke={styles.pointStroke}
                    strokeWidth={2}
                  />
                )}
                <rect
                  x={point.x - hoverWidth / 2}
                  y={0}
                  width={hoverWidth}
                  height={80}
                  fill="transparent"
                  onMouseMove={(e) => handleMouseMove(e as any, index)}
                  style={{ cursor: "pointer" }}
                />
              </g>
            );
          })}
        </svg>

        {hoveredIndex !== null && (
          <div
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-brand-champagne/20 bg-white px-2.5 py-1.5 text-xs font-medium text-[#211f1c] shadow-lg dark:border-white/10 dark:bg-[#282521] dark:text-white"
            style={{
              left: `${tooltipPosition.x}px`,
              top: `${tooltipPosition.y}px`,
              transform: "translateX(-50%) translateY(-100%)",
            }}
          >
            {safeData[hoveredIndex].toLocaleString()}
          </div>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block h-full rounded-md outline-none transition hover:opacity-[0.97] focus-visible:ring-2 focus-visible:ring-brand-sweet-bianca/80"
      >
        {card}
      </Link>
    );
  }

  return card;
}
