import React from 'react';
import { ForecastPoint } from '../../types';
import { AlertCircle, TrendingUp } from 'lucide-react';

interface ForecastChartProps {
  forecasts: ForecastPoint[];
}

export const ForecastChart: React.FC<ForecastChartProps> = ({ forecasts }) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-teal-600" />
          <span className="font-bold text-slate-800">Capacity Strain Projection (Next 12–72 Hours)</span>
        </div>
        <span className="text-[11px] text-slate-500 italic">
          Shaded area indicates 90% confidence uncertainty interval
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {forecasts.map((fc, idx) => {
          const riskColor = 
            fc.icuPressureRisk === 'Severe' ? 'text-rose-700 bg-rose-50 border-rose-200' :
            fc.icuPressureRisk === 'High' ? 'text-amber-700 bg-amber-50 border-amber-200' :
            fc.icuPressureRisk === 'Moderate' ? 'text-yellow-700 bg-yellow-50 border-yellow-200' :
            'text-emerald-700 bg-emerald-50 border-emerald-200';

          return (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-900">{fc.timeHorizon}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${riskColor}`}>
                  {fc.icuPressureRisk} Risk
                </span>
              </div>

              {/* Occupancy bar with uncertainty band */}
              <div className="space-y-1 mb-2.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Projected Occupancy:</span>
                  <span className="font-bold text-slate-800">{fc.occupancyEstimatePct}%</span>
                </div>
                
                {/* Visual meter */}
                <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  {/* Uncertainty Band (lower to upper) */}
                  <div
                    className="absolute top-0 bottom-0 bg-teal-200/80 rounded-full"
                    style={{
                      left: `${fc.lowerConfidencePct - 5}%`,
                      width: `${fc.upperConfidencePct - fc.lowerConfidencePct + 5}%`,
                    }}
                    title={`Uncertainty interval: ${fc.lowerConfidencePct}% - ${fc.upperConfidencePct}%`}
                  />
                  {/* Point estimate marker */}
                  <div
                    className={`absolute top-0 bottom-0 rounded-full ${
                      fc.occupancyEstimatePct > 92 ? 'bg-rose-500' : fc.occupancyEstimatePct > 88 ? 'bg-amber-500' : 'bg-teal-600'
                    }`}
                    style={{ width: `${fc.occupancyEstimatePct}%` }}
                  />
                </div>

                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>CI Min: {fc.lowerConfidencePct}%</span>
                  <span>CI Max: {fc.upperConfidencePct}%</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">Est. Patient Inflow:</span>
                <span className="font-semibold text-slate-800">+{fc.predictedArrivals} arrivals</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
