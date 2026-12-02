export interface Medicine {
  name: string;
  dose: string;
  form: 'tablet' | 'syrup' | 'injection' | 'capsule' | 'other';
  frequency: 'once daily' | 'twice daily' | 'three times daily' | 'four times daily' | 'as needed';
  timing: ('morning' | 'afternoon' | 'evening' | 'night')[];
  duration: string;
  withFood: 'with' | 'without' | 'either';
  instructions?: string;
}

export interface FollowUp {
  date: string;
  department: string;
  reason?: string;
}

export interface DischargeSummary {
  patientName: string;
  date: string;
  medicines: Medicine[];
  warningSigns: string[];
  diet: string[];
  activity: string[];
  followUps: FollowUp[];
}

export interface VerificationResult {
  ok: boolean;
  missing: string[];
  altered: string[];
  invented: string[];
}

export interface CarePlanDoc {
  id: string;
  patientName: string;
  source: DischargeSummary;
  templatePlan: string;
  aiPlan?: string;
  language: 'en' | 'te';
  verified: boolean;
  verificationIssues: string[];
  readabilityGrade: number;
  createdAt: string;
}
