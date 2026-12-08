export type UserRole = 'Aluno' | 'Professor' | 'Administrador';

export type MaterialType = 'PDF' | 'Videoaula' | 'Link';

export type StudyModule = string;

export interface StudyModuleItem {
  id: string;
  name: string;
  createdAt: string;
}

export const DEFAULT_STUDY_MODULES: string[] = [
  'Módulo 1 — Fundamentos',
  'Módulo 2 — Bíblia e Interpretação',
  'Módulo 3 — Teologia Sistemática',
  'Módulo 4 — História da Igreja',
];

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  currentActivity: string;
  status: 'Online' | 'Offline';
  createdAt: string;
}

export interface StudyMaterial {
  id: string;
  title: string;
  module: StudyModule;
  type: MaterialType;
  description: string;
  url: string;
  hasUploadedPdf?: boolean;
  isBuiltInPdf?: boolean;
  durationOrPages?: string;
  authorName: string;
  authorId: string;
  createdAt: string;
}

export interface QuizQuestionPublic {
  id: string;
  module: StudyModule;
  question: string;
  options: string[];
}

export interface QuizQuestionAdmin extends QuizQuestionPublic {
  correctIndex: number;
  explanation: string;
}

export interface QuizResultItem {
  questionId: string;
  question: string;
  module: StudyModule;
  options: string[];
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface QuizAttemptSummary {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  score: number;
  wrongCount: number;
  total: number;
  percentage: number;
  elapsedSeconds: number;
  submittedAt: string;
}

export interface QuizSubmissionResponse {
  attempt: QuizAttemptSummary;
  results: QuizResultItem[];
}

export interface CommunityMember {
  id: string;
  name: string;
  role: UserRole;
  currentActivity: string;
  status: 'Online' | 'Offline';
  lastSeenAt: string;
}

export interface DailyVerse {
  book: string;
  chapter: number;
  verse: string;
  reference: string;
  text: string;
  selectedAt: string;
  nextRotationAt: string;
}

export interface ProfessorFormation {
  id: string;
  title: string;
  institution: string;
  year: string;
  details?: string;
  createdAt: string;
}

export interface ProfessorProfile {
  id: string;
  name: string;
  formations: ProfessorFormation[];
}

export interface AdminAccountEntry {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'Online' | 'Offline';
  currentActivity: string;
  createdAt: string;
  formationsCount: number;
}

export type FeedbackCategory = 'Sugestão' | 'Melhoria' | 'Reclamação';

export interface FeedbackEntry {
  id: string;
  userId: string;
  userName: string;
  userRole: 'Aluno' | 'Professor';
  userEmail?: string;
  category: FeedbackCategory;
  subject: string;
  message: string;
  createdAt: string;
  adminReply?: string;
  adminReplyBy?: string;
  adminRepliedAt?: string;
}

export interface StudentQuestionEntry {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  professorId: string;
  professorName: string;
  subject: string;
  question: string;
  createdAt: string;
  reply?: string;
  repliedByName?: string;
  repliedAt?: string;
}
