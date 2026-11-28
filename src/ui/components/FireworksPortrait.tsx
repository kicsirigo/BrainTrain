export interface FireworksPortraitProps {
  variant?: 'normal' | 'survivor' | 'assessment' | 'session';
  className?: string;
}

interface SparkSpec {
  cx: number;
  cy: number;
  x2: number;
  y2: number;
  color: string;
  r: number;
}

const SPARKS: readonly SparkSpec[] = [
  // Left burst (center 64, 48)
  { cx: 64, cy: 48, x2: 64, y2: 20, color: '#F8C050', r: 3.5 },
  { cx: 64, cy: 48, x2: 84, y2: 28, color: '#8DD5E7', r: 3 },
  { cx: 64, cy: 48, x2: 92, y2: 48, color: '#79E0D6', r: 3.5 },
  { cx: 64, cy: 48, x2: 84, y2: 68, color: '#9275DF', r: 3 },
  { cx: 64, cy: 48, x2: 44, y2: 68, color: '#7ED321', r: 3 },
  { cx: 64, cy: 48, x2: 36, y2: 48, color: '#8DD5E7', r: 3.5 },
  { cx: 64, cy: 48, x2: 44, y2: 28, color: '#F8C050', r: 3 },

  // Center main burst (center 160, 44)
  { cx: 160, cy: 44, x2: 160, y2: 12, color: '#0D77B5', r: 4 },
  { cx: 160, cy: 44, x2: 184, y2: 18, color: '#F8C050', r: 3.5 },
  { cx: 160, cy: 44, x2: 194, y2: 44, color: '#7ED321', r: 4 },
  { cx: 160, cy: 44, x2: 184, y2: 70, color: '#79E0D6', r: 3.5 },
  { cx: 160, cy: 44, x2: 160, y2: 78, color: '#9275DF', r: 3.5 },
  { cx: 160, cy: 44, x2: 136, y2: 70, color: '#F8C050', r: 3.5 },
  { cx: 160, cy: 44, x2: 126, y2: 44, color: '#8DD5E7', r: 4 },
  { cx: 160, cy: 44, x2: 136, y2: 18, color: '#79E0D6', r: 3.5 },

  // Right burst (center 256, 50)
  { cx: 256, cy: 50, x2: 256, y2: 22, color: '#9275DF', r: 3.5 },
  { cx: 256, cy: 50, x2: 276, y2: 30, color: '#7ED321', r: 3 },
  { cx: 256, cy: 50, x2: 284, y2: 50, color: '#F8C050', r: 3.5 },
  { cx: 256, cy: 50, x2: 276, y2: 70, color: '#8DD5E7', r: 3 },
  { cx: 256, cy: 50, x2: 236, y2: 70, color: '#79E0D6', r: 3 },
  { cx: 256, cy: 50, x2: 228, y2: 50, color: '#0D77B5', r: 3.5 },
  { cx: 256, cy: 50, x2: 236, y2: 30, color: '#F8C050', r: 3 },
];

export function FireworksPortrait({
  variant = 'normal',
  className,
}: FireworksPortraitProps) {
  return (
    <div
      className={
        className ? `bt-fireworks-portrait ${className}` : 'bt-fireworks-portrait'
      }
      data-testid="fireworks-portrait"
      data-variant={variant}
      aria-hidden="true"
    >
      <svg
        className="bt-fireworks-burst"
        viewBox="0 0 320 92"
        width="320"
        height="92"
        role="presentation"
      >
        <circle cx="64" cy="48" r="5" fill="#F8C050" opacity="0.9" />
        <circle cx="160" cy="44" r="6" fill="#8DD5E7" opacity="0.95" />
        <circle cx="256" cy="50" r="5" fill="#79E0D6" opacity="0.9" />
        {SPARKS.map((spark, index) => (
          <g key={index} className="bt-fireworks-spark">
            <line
              x1={spark.cx}
              y1={spark.cy}
              x2={spark.x2}
              y2={spark.y2}
              stroke={spark.color}
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.82"
            />
            <circle cx={spark.x2} cy={spark.y2} r={spark.r} fill={spark.color} />
          </g>
        ))}
      </svg>
    </div>
  );
}
