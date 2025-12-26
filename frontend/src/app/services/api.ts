// API service for OKR validation

const API_BASE_URL = 'http://localhost:5007/api';

export type ValidationStage = 
  | 'idle'
  | 'parsing'
  | 'classifying'
  | 'validating_objectives'
  | 'validating_results'
  | 'checking_relationships'
  | 'generating_report'
  | 'complete';

// User-friendly stage information (non-technical)
export const STAGE_INFO: Record<ValidationStage, { title: string; description: string; icon: string }> = {
  idle: {
    title: 'Ready',
    description: 'Waiting to start validation',
    icon: '⏳'
  },
  parsing: {
    title: 'Reading Your OKR',
    description: 'Understanding your objectives and key results',
    icon: '📖'
  },
  classifying: {
    title: 'Identifying OKR Type',
    description: 'Determining if this is strategic, tactical, or operational',
    icon: '🏷️'
  },
  validating_objectives: {
    title: 'Checking Objectives',
    description: 'Ensuring your objective is clear and inspiring',
    icon: '🎯'
  },
  validating_results: {
    title: 'Reviewing Key Results',
    description: 'Verifying your key results are measurable',
    icon: '📊'
  },
  checking_relationships: {
    title: 'Analyzing Alignment',
    description: 'Making sure key results support your objective',
    icon: '🔗'
  },
  generating_report: {
    title: 'Creating Your Report',
    description: 'Preparing personalized feedback and suggestions',
    icon: '📝'
  },
  complete: {
    title: 'Complete',
    description: 'Validation finished',
    icon: '✅'
  }
};

export interface ValidationResponse {
  status: 'success' | 'error';
  verdict: string | null;
  report: string | null;
  error: string | null;
  stage: string | null;
  intermediate: Record<string, unknown> | null;
}

type StageCallback = (stage: ValidationStage) => void;

export async function validateOKR(
  okrText: string, 
  onStageChange?: StageCallback
): Promise<ValidationResponse> {
  // Simulate stage progression for better UX
  // In a real scenario with streaming, we'd get actual stage updates
  const stages: ValidationStage[] = [
    'parsing',
    'classifying',
    'validating_objectives',
    'validating_results',
    'checking_relationships',
    'generating_report'
  ];

  // Start the API call
  const apiCall = fetch(`${API_BASE_URL}/validate/pipeline`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      okr_text: okrText,
      include_intermediate: false
    })
  });

  // Simulate stage progression while waiting
  if (onStageChange) {
    let currentStageIndex = 0;
    const stageInterval = setInterval(() => {
      if (currentStageIndex < stages.length) {
        onStageChange(stages[currentStageIndex]);
        currentStageIndex++;
      }
    }, 8000); // Roughly 8 seconds per stage based on actual timing

    try {
      const response = await apiCall;
      clearInterval(stageInterval);
      
      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data: ValidationResponse = await response.json();
      onStageChange('complete');
      return data;
    } catch (error) {
      clearInterval(stageInterval);
      throw error;
    }
  }

  const response = await apiCall;
  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }
  return response.json();
}

