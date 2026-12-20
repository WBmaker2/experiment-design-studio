export type Difficulty = 'rookie' | 'researcher' | 'senior';
export type GradeBand = '4' | '5' | '6';
export type SimulationKind =
  | 'paper_helicopter'
  | 'pendulum'
  | 'friction_car'
  | 'solubility'
  | 'plant_growth'
  | 'bulb_brightness'
  | 'paper_bridge';
export type SessionStatus =
  | 'designing'
  | 'reviewing'
  | 'needs_revision'
  | 'approved'
  | 'running'
  | 'analyzing'
  | 'report';

export type IssueSeverity = 'critical' | 'major' | 'minor';
export type RubricKey =
  | 'question'
  | 'hypothesis'
  | 'variables'
  | 'procedure'
  | 'dataPlan'
  | 'safety';

export type Direction = 'increase' | 'decrease' | 'difference' | '';

export interface SafetyItem {
  id: string;
  text: string;
}

export interface TemplateSimulation {
  kind: SimulationKind;
  independent: {
    name: string;
    values: number[];
    unit: string;
    sliderLabel: string;
    labels?: Record<string, string>;
  };
  dependent: {
    name: string;
    unit: string;
    trials: number;
    decimals: number;
  };
  controlled: { name: string; value: string }[];
}

export interface ExperimentTemplate {
  id: string;
  classroomId: string;
  teacherId: string;
  title: string;
  subject: 'science';
  gradeBand: GradeBand;
  difficulty: Difficulty;
  summary: string;
  durationMinutes: number;
  questionExample: string;
  simulation: TemplateSimulation;
  safety: SafetyItem[];
  variablesGuide: {
    independentHint: string;
    dependentHint: string;
    controlledHints: string[];
  };
  materials: string[];
  procedureHints: string[];
  scienceNote: string;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  updatedAt: string;
  isCustom?: boolean;
}

export interface IndependentVariable {
  id: string;
  name: string;
  values: number[];
  unit: string;
  labels?: Record<string, string>;
}

export interface DependentVariable {
  name: string;
  unit: string;
  howToMeasure: string;
}

export interface ControlledVariable {
  id: string;
  name: string;
  howToKeep: string;
}

export interface Hypothesis {
  ifClause: string;
  thenClause: string;
  becauseClause: string;
  direction: Direction;
}

export interface ExperimentDesign {
  templateId: string;
  question: string;
  hypothesis: Hypothesis;
  variables: {
    independent: IndependentVariable[];
    dependent: DependentVariable;
    controlled: ControlledVariable[];
  };
  materials: string[];
  procedure: { step: number; text: string }[];
  dataPlan: {
    trials: number;
    tableColumns: string[];
    graphType: 'line' | 'bar';
    unit: string;
  };
  safety: {
    checklist: { id: string; checked: boolean }[];
    note: string;
  };
}

export interface DesignScores {
  question: number;
  hypothesis: number;
  variables: number;
  procedure: number;
  dataPlan: number;
  safety: number;
}

export interface ReviewIssue {
  id: string;
  rubricItem: RubricKey;
  severity: IssueSeverity;
  title: string;
  evidence: string;
  question: string;
  example?: string;
  step: number;
}

export interface DesignReview {
  id: string;
  reviewer: 'ai' | 'server' | 'teacher';
  status: 'needs_revision' | 'ready';
  scores: DesignScores;
  total: number;
  issues: ReviewIssue[];
  strengths: string[];
  nextAction: string;
  promptVersion: string;
  createdAt: string;
}

export interface SimulationCondition {
  condition: string;
  value: number;
  trials: number[];
  average: number;
}

export interface SimulationRun {
  id: string;
  templateId: string;
  input: Record<string, number | string>;
  seed: number;
  unit: string;
  conditions: SimulationCondition[];
  createdAt: string;
}

export interface AnalysisFeedback {
  analysisScore: number;
  strengths: string[];
  improvements: string[];
  feedback: string;
  finalScore?: number;
  rank?: RankName;
  createdAt: string;
}

export interface AnalysisNote {
  claim: string;
  evidence: string;
  reasoning: string;
  feedback?: AnalysisFeedback;
  reviewedSnapshot?: string;
  updatedAt: string;
}

export type RankName = '신입 연구원' | '연구원' | '선임 연구원' | '수석 연구원';

export interface ActualData {
  conditions: SimulationCondition[];
  unit: string;
  note: string;
  enteredAt: string;
}

export interface AuditLog {
  id: string;
  action:
    | 'student_join'
    | 'teacher_login'
    | 'session_created'
    | 'design_reviewed'
    | 'simulation_run'
    | 'analysis_reviewed'
    | 'report_completed'
    | 'approval_requested'
    | 'teacher_approved'
    | 'teacher_rejected'
    | 'actual_data_saved'
    | 'template_published'
    | 'template_status_changed'
    | 'template_assigned'
    | 'teacher_note'
    | 'session_deleted'
    | 'retention_cleanup'
    | 'admin_teacher_added'
    | 'admin_teacher_updated'
    | 'admin_teacher_deleted'
    | 'ai_key_connected'
    | 'ai_key_disconnected'
    | 'data_reset';
  actorRole: 'student' | 'teacher' | 'server';
  actorUid: string;
  classroomId?: string;
  sessionId?: string;
  detail: string;
  createdAt: string;
}

export interface TemplateAssignment {
  classroomId: string;
  templateIds: string[];
  updatedAt: string;
}

export interface PilotMetrics {
  totalSessions: number;
  students: number;
  completionRate: number;
  variableAccuracy: number;
  hypothesisReady: number;
  procedureReady: number;
  dataReady: number;
  analysisAverage: number;
  analysisImprovement: number | null;
  averageMinutes: number | null;
  hintsUsed: number;
  safetyFlags: number;
  reviews: number;
}

export interface LabReport {
  title: string;
  question: string;
  hypothesis: string;
  variables: {
    independent: string;
    dependent: string;
    controlled: string[];
  };
  materials: string[];
  procedure: string[];
  data: SimulationCondition[];
  unit: string;
  graphType: 'line' | 'bar';
  claim: string;
  evidence: string;
  reasoning: string;
  reflection: string;
  createdAt: string;
}

export interface DesignSession {
  id: string;
  templateId: string;
  classroomId: string;
  studentUid: string;
  studentLabel: string;
  status: SessionStatus;
  design: ExperimentDesign;
  reviews: DesignReview[];
  runs: SimulationRun[];
  analysis?: AnalysisNote;
  report?: LabReport;
  actualData?: ActualData;
  designScore?: number;
  analysisScore?: number;
  finalScore?: number;
  rank?: RankName;
  safetyFlags: string[];
  teacherApproved: boolean;
  teacherApprovalRequested: boolean;
  teacherNote: string;
  hintsUsed: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfile {
  uid: string;
  name: string;
  classroomId: string;
  classroomName: string;
  joinedAt: string;
}

export interface Classroom {
  id: string;
  name: string;
  grade: GradeBand;
  teacherLabel: string;
}

export interface ApplyResult {
  ok: boolean;
  message: string;
  isMaster?: boolean;
}

export interface TeacherAllowlistEntry {
  email: string;
  name?: string;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
}
