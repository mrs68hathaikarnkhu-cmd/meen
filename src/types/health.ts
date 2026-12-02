export type GenderCode = 'M' | 'F' | 'O';

export interface MemberRecord {
  member_id: string;
  username: string;
  password: string; // PBKDF2 salted hash stored in Google Sheets
  full_name: string;
  gender: GenderCode;
  age: number;
  created_at: string;
}

export type PublicMember = Omit<MemberRecord, 'password'>;

export interface AssessmentQuestion {
  question_id: number;
  category: 'upper' | 'lower';
  categoryLabel: string;
  title: string;
  question_text: string;
  clinicalNote: string;
}

export interface ScoreOption {
  score: 0 | 1 | 2 | 3;
  label: string;
  frequency: string;
}

export type RiskColorKey = 'emerald' | 'amber' | 'orange' | 'red';

export interface ResultCriteria {
  criteria_id: number;
  min_score: number;
  max_score: number;
  color_key: RiskColorKey;
  color_label: string;
  risk_level: string;
  emoji: string;
  summary: string;
  advice: string[];
}

export interface AssessmentLogRecord {
  log_id: string;
  member_id: string;
  criteria_id: number;
  q1_to_q6_detail: string; // comma-separated e.g. "1,0,2,0,1,0"
  upper_gi_score: number;
  lower_gi_score: number;
  total_score: number;
  risk_status: string;
  assessed_at: string;
}

export interface SheetConnectionInfo {
  spreadsheetId: string;
  title: string;
  url: string;
  tabs: string[];
  isNewlyCreated?: boolean;
}

export type AppSection = 'assess' | 'history' | 'dashboard' | 'sheets';
