import React, { useState } from 'react';
import { HourlyInflow } from '../../types';

interface InflowChartProps {
  data: HourlyInflow[];
}

export const InflowChart: React.FC<InflowChartProps> = ({ data }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const maxVal = Math.max(...data.map(d => Math.max(d.arrivals, d.admissions, d.discharges)), 35);
  const chartHeight = 160;
  const chartWidth = 540;
  const paddingX = 40;
  const paddingY = 25;

  const innerWidth = chartWidth - paddingX * 2;
  const innerHeight = chartHeight - paddingY * 2;

  const getX = (index: number) => paddingX + (index / (data.length - 1)) * innerWidth;
  const getY = (val: number) => paddingY + innerHeight - (val / maxVal) * innerHeight;

  // Build SVG path for arrivals line
  const arrivalsPoints = data.map((d, i) => `${getX(i)},${getY(d.arrivals)}`).join(' ');
  const admissionsPoints = data.map((d, i) => `${getX(i)},${getY(d.admissions)}`).join(' ');

  return (
    <div className="w-full relative">
      <div className="flex items-center justify-between text-xs mb-2 text-slate-500">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="w-3 h-3 rounded-full bg-green-500 inline-block" />
            Patient Inflow (Arrivals)
          </span>
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="w-3 h-3 rounded-full bg-slate-600 inline-block" />
            Admissions to Inpatient
          </span>
          <span className="flex items-center gap-1.5 font-medium text-slate-500">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 inline-block" />
            Discharges
          </span>
        </div>
        <span className="text-xs text-slate-400">Peak hour: 09:00 (34 arrivals)</span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-44 select-none"
        >
          {/* Y Axis Unit Label */}
          <text
            x={paddingX}
            y={paddingY - 10}
            fontSize="12"
            fill="#64748b"
            fontWeight="bold"
            textAnchor="start"
          >
            Patients / Hour
          </text>

          {/* Horizontal Grid lines */}
          {[0, 10, 20, 30].map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={chartWidth - paddingX}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text
                  x={paddingX - 8}
                  y={y + 3}
                  fontSize="12"
                  fill="#94a3b8"
                  textAnchor="end"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Background area fill for arrivals */}
          <polygon
            points={`${paddingX},${chartHeight - paddingY} ${arrivalsPoints} ${chartWidth - paddingX},${chartHeight - paddingY}`}
            fill="rgba(20, 184, 166, 0.08)"
          />

          {/* Inpatient admissions line */}
          <polyline
            fill="none"
                  stroke="#64748b"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={admissionsPoints}
          />

          {/* Arrivals line */}
          <polyline
            fill="none"
                  stroke="#1a4d35"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={arrivalsPoints}
          />

          {/* Data points & interaction hit targets */}
          {data.map((d, i) => {
            const cx = getX(i);
            const cyArrival = getY(d.arrivals);
            const isHovered = hoveredIndex === i;

            return (
              <g key={i} className="cursor-pointer">
                {/* Vertical hover guide */}
                {isHovered && (
                  <line
                    x1={cx}
                    y1={paddingY}
                    x2={cx}
                    y2={chartHeight - paddingY}
                    stroke="#cbd5e1"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                )}

                {/* Point dot */}
                <circle
                  cx={cx}
                  cy={cyArrival}
                  r={isHovered ? 5 : 3.5}
                  fill="#1a4d35"
                  stroke="#ffffff"
                  strokeWidth="2"
                />

                {/* X axis labels */}
                <text
                  x={cx}
                  y={chartHeight - 8}
                  fontSize="9.5"
                  fill={isHovered ? '#0f172a' : '#64748b'}
                  fontWeight={isHovered ? '700' : '500'}
                  textAnchor="middle"
                >
                  {d.hour.replace(' (Est)', '')}
                </text>

                {/* Transparent hover capture rect */}
                <rect
                  x={cx - 15}
                  y={paddingY}
                  width={30}
                  height={innerHeight}
                  fill="transparent"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Floating tooltip */}
      {hoveredIndex !== null && (
        <div className="absolute top-2 right-4 bg-slate-900 text-white px-3 py-1.5 rounded-lg shadow-lg text-xs pointer-events-none flex items-center gap-3">
          <span className="font-bold text-green-300">{data[hoveredIndex].hour}</span>
          <span>Arrivals: <strong>{data[hoveredIndex].arrivals}</strong></span>
          <span>Admitted: <strong>{data[hoveredIndex].admissions}</strong></span>
          <span>Discharges: <strong>{data[hoveredIndex].discharges}</strong></span>
        </div>
      )}
    </div>
  );
};
