import { useEffect, useState } from 'react';
import { AlertCircle, Activity, Loader2 } from 'lucide-react';
import type { DiagnosticPrediction, PredictionResponsePayload, ConfidenceLevel } from '../../types';

interface DiagnosticAssistantProps {
  patientId: string;
}

interface PredictionCardProps {
  prediction: DiagnosticPrediction;
}

/**
 * Get confidence level category for styling
 */
function getConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 50) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

/**
 * PredictionCard subcomponent - displays a single disease prediction
 */
function PredictionCard({ prediction }: PredictionCardProps) {
  const confidenceLevel = getConfidenceLevel(prediction.confidence_score);
  
  // Color-coded CSS classes based on confidence level
  const confidenceStyles = {
    high: 'border-green-500 bg-green-50 dark:bg-green-950/20',
    medium: 'border-yellow-500 bg-yellow-50 dark:bg-yellow-950/20',
    low: 'border-orange-500 bg-orange-50 dark:bg-orange-950/20'
  };
  
  const confidenceTextStyles = {
    high: 'text-green-700 dark:text-green-400',
    medium: 'text-yellow-700 dark:text-yellow-400',
    low: 'text-orange-700 dark:text-orange-400'
  };
  
  return (
    <div 
      className={`
        rounded-lg border-2 p-3 transition-all
        ${confidenceStyles[confidenceLevel]}
      `}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h4 className="font-medium text-gray-900 dark:text-gray-100">
            {prediction.disease_name}
          </h4>
          <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
            {prediction.disease_cui}
          </p>
        </div>
        <div className={`text-right ${confidenceTextStyles[confidenceLevel]}`}>
          <div className="text-lg font-bold">
            {prediction.confidence_score.toFixed(1)}%
          </div>
          <div className="text-xs capitalize">{confidenceLevel}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * DiagnosticAssistant component - displays AI disease predictions for a patient
 * 
 * Features:
 * - Fetches predictions from /api/diagnostic/predictions/{patient_id}
 * - Shows loading, error, and empty states
 * - Displays up to 5 predictions with confidence scores
 * - Color-coded by confidence level (high/medium/low)
 * - Includes disclaimer about advisory nature
 */
export default function DiagnosticAssistant({ patientId }: DiagnosticAssistantProps) {
  const [predictions, setPredictions] = useState<DiagnosticPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  useEffect(() => {
    if (!patientId) {
      setLoading(false);
      return;
    }
    
    const fetchPredictions = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const response = await fetch(`/api/diagnostic/predictions/${patientId}`);
        
        // Handle 404 gracefully (no predictions found)
        if (response.status === 404) {
          setPredictions([]);
          setError(null);
          return;
        }
        
        if (!response.ok) {
          throw new Error(`Failed to fetch predictions: ${response.statusText}`);
        }
        
        const data: PredictionResponsePayload = await response.json();
        
        if (data.success && data.predictions) {
          setPredictions(data.predictions);
        } else {
          setPredictions([]);
        }
      } catch (err) {
        console.error('Error fetching predictions:', err);
        setError(err instanceof Error ? err.message : 'Failed to load predictions');
        setPredictions([]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchPredictions();
  }, [patientId]);
  
  // Loading state
  if (loading) {
    return (
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800">
        <div className="flex items-center gap-3">
          <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Diagnostic Assistant
          </h3>
        </div>
        <div className="mt-4 flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
          <span className="ml-3 text-sm text-gray-600 dark:text-gray-400">
            Loading predictions...
          </span>
        </div>
      </div>
    );
  }
  
  // Error state
  if (error) {
    return (
      <div className="rounded-lg border border-red-200 dark:border-red-800 p-4 bg-red-50 dark:bg-red-950/20">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <h3 className="text-lg font-semibold text-red-900 dark:text-red-100">
            Diagnostic Assistant
          </h3>
        </div>
        <div className="mt-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      </div>
    );
  }
  
  // Empty state (no predictions)
  if (predictions.length === 0) {
    return (
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800">
        <div className="flex items-center gap-3">
          <Activity className="w-5 h-5 text-gray-400" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Diagnostic Assistant
          </h3>
        </div>
        <div className="mt-4 text-sm text-gray-600 dark:text-gray-400 text-center py-4">
          No disease predictions available yet.
        </div>
      </div>
    );
  }
  
  // Predictions display
  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Diagnostic Assistant
        </h3>
      </div>
      
      {/* Disclaimer */}
      <div className="mb-4 p-3 rounded-md bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
        <p className="text-xs text-blue-800 dark:text-blue-300">
          <strong>Advisory Only:</strong> AI-generated predictions are for clinical decision support. 
          Qualified medical staff make all diagnostic and treatment decisions.
        </p>
      </div>
      
      {/* Predictions list */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Possible Conditions:
        </h4>
        {predictions.map((prediction, index) => (
          <PredictionCard key={`${prediction.disease_cui}-${index}`} prediction={prediction} />
        ))}
      </div>
      
      {/* Footer note */}
      <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-500">
          Based on symptom analysis using UMLS medical terminology and CUI2Vec embeddings.
        </p>
      </div>
    </div>
  );
}
