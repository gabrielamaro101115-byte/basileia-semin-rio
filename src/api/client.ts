import type {
  AdminAccountEntry,
  CommunityMember,
  DailyVerse,
  FeedbackCategory,
  FeedbackEntry,
  MaterialType,
  ProfessorFormation,
  ProfessorProfile,
  PublicUser,
  QuizAttemptSummary,
  QuizQuestionAdmin,
  QuizQuestionPublic,
  QuizSubmissionResponse,
  StudentQuestionEntry,
  StudyMaterial,
  StudyModule,
  StudyModuleItem,
  UserRole,
} from '../types';

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface CreateMaterialPayload {
  title: string;
  module: StudyModule;
  type: MaterialType;
  description: string;
  url?: string;
  pdfBase64?: string;
  durationOrPages?: string;
}

export interface QuizQuestionPayload {
  module: StudyModule;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizLoadResponse {
  questions: QuizQuestionPublic[];
  attempts: QuizAttemptSummary[];
  adminQuestions?: QuizQuestionAdmin[];
  allAttempts?: QuizAttemptSummary[];
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : 'Não foi possível concluir a solicitação. Tente novamente.';
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getProfessorCodeStatus() {
    return requestJson<{ configured: boolean }>('/api/auth/professor-code-status');
  },

  setupProfessorCode(approvalCode: string) {
    return requestJson<{ ok: boolean; configured: boolean }>('/api/auth/professor-code/setup', {
      method: 'POST',
      body: JSON.stringify({ approvalCode }),
    });
  },

  register(payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    approvalCode?: string;
  }) {
    return requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(token: string) {
    return requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token);
  },

  getMe(token: string) {
    return requestJson<{ user: PublicUser }>('/api/auth/me', {}, token);
  },

  updatePresence(token: string, activity: string) {
    return requestJson<{ user: PublicUser; members: CommunityMember[] }>(
      '/api/presence',
      { method: 'POST', body: JSON.stringify({ activity }) },
      token
    );
  },

  getMembers(token: string) {
    return requestJson<{ members: CommunityMember[] }>('/api/members', {}, token);
  },

  getProfessors(token: string) {
    return requestJson<{ professors: ProfessorProfile[] }>('/api/professors', {}, token);
  },

  addProfessorFormation(
    token: string,
    payload: {
      title: string;
      institution: string;
      year: string;
      details?: string;
      password: string;
    }
  ) {
    return requestJson<{ formation: ProfessorFormation; professors: ProfessorProfile[] }>(
      '/api/professors/formations',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  deleteProfessorFormation(token: string, id: string, password: string) {
    return requestJson<{ ok: boolean; professors: ProfessorProfile[] }>(
      `/api/professors/formations/${encodeURIComponent(id)}`,
      { method: 'DELETE', body: JSON.stringify({ password }) },
      token
    );
  },

  getAdminStatus() {
    return requestJson<{ hasAdminAccount: boolean; secretsConfigured: boolean }>(
      '/api/auth/admin-status'
    );
  },

  setupAdmin(payload: {
    name: string;
    email: string;
    password: string;
    keyword: string;
    recognitionCode: string;
  }) {
    return requestJson<AuthResponse>('/api/auth/admin/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginAdmin(payload: {
    name: string;
    email: string;
    password: string;
    keyword: string;
    recognitionCode: string;
  }) {
    return requestJson<AuthResponse>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminUsers(token: string) {
    return requestJson<{ users: AdminAccountEntry[] }>('/api/admin/users', {}, token);
  },

  deleteAdminUser(token: string, id: string) {
    return requestJson<{ ok: boolean; users: AdminAccountEntry[] }>(
      `/api/admin/users/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    );
  },

  adminDeleteProfessorFormation(token: string, profId: string, formationId: string) {
    return requestJson<{ ok: boolean; professors: ProfessorProfile[] }>(
      `/api/admin/professors/${encodeURIComponent(profId)}/formations/${encodeURIComponent(
        formationId
      )}`,
      { method: 'DELETE' },
      token
    );
  },

  getDailyVerse(token: string) {
    return requestJson<{ dailyVerse: DailyVerse }>('/api/daily-verse', {}, token);
  },

  getModules(token: string) {
    return requestJson<{ modules: StudyModuleItem[] }>('/api/modules', {}, token);
  },

  createModule(token: string, name: string) {
    return requestJson<{ module: StudyModuleItem; modules: StudyModuleItem[] }>(
      '/api/modules',
      { method: 'POST', body: JSON.stringify({ name }) },
      token
    );
  },

  renameModule(token: string, id: string, name: string) {
    return requestJson<{
      oldName: string;
      module: StudyModuleItem;
      modules: StudyModuleItem[];
    }>(`/api/modules/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ name }) }, token);
  },

  deleteModule(token: string, id: string) {
    return requestJson<{ ok: boolean; modules: StudyModuleItem[] }>(
      `/api/modules/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    );
  },

  getMaterials(token: string) {
    return requestJson<{ materials: StudyMaterial[] }>('/api/materials', {}, token);
  },

  createMaterial(token: string, payload: CreateMaterialPayload) {
    return requestJson<{ material: StudyMaterial }>(
      '/api/materials',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  deleteMaterial(token: string, id: string) {
    return requestJson<{ ok: boolean; id: string }>(
      `/api/materials/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    );
  },

  async fetchPdfBlobUrl(token: string, url: string, download = false): Promise<string> {
    const target = download ? `${url}${url.includes('?') ? '&' : '?'}download=1` : url;
    const res = await fetch(target, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error('Não foi possível carregar o documento PDF.');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  getQuiz(token: string) {
    return requestJson<QuizLoadResponse>('/api/quiz', {}, token);
  },

  createQuizQuestion(token: string, payload: QuizQuestionPayload) {
    return requestJson<{ question: QuizQuestionAdmin }>(
      '/api/quiz/questions',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  updateQuizQuestion(token: string, id: string, payload: QuizQuestionPayload) {
    return requestJson<{ question: QuizQuestionAdmin }>(
      `/api/quiz/questions/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    );
  },

  deleteQuizQuestion(token: string, id: string) {
    return requestJson<{ ok: boolean; id: string }>(
      `/api/quiz/questions/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    );
  },

  submitQuiz(token: string, answers: Record<string, number>, elapsedSeconds: number) {
    return requestJson<QuizSubmissionResponse>(
      '/api/quiz/submit',
      {
        method: 'POST',
        body: JSON.stringify({ answers, elapsedSeconds }),
      },
      token
    );
  },

  getFeedback(token: string) {
    return requestJson<{ feedback: FeedbackEntry[] }>('/api/feedback', {}, token);
  },

  createFeedback(
    token: string,
    payload: { category: FeedbackCategory; subject: string; message: string }
  ) {
    return requestJson<{ entry: FeedbackEntry; feedback: FeedbackEntry[] }>(
      '/api/feedback',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  replyToFeedback(token: string, id: string, reply: string) {
    return requestJson<{ entry: FeedbackEntry; feedback: FeedbackEntry[] }>(
      `/api/feedback/${encodeURIComponent(id)}/reply`,
      {
        method: 'POST',
        body: JSON.stringify({ reply }),
      },
      token
    );
  },

  deleteFeedback(token: string, id: string) {
    return requestJson<{ ok: boolean; feedback: FeedbackEntry[] }>(
      `/api/feedback/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    );
  },

  getStudentQuestions(token: string) {
    return requestJson<{ questions: StudentQuestionEntry[] }>('/api/student-questions', {}, token);
  },

  createStudentQuestion(
    token: string,
    payload: { professorId: string; subject: string; question: string }
  ) {
    return requestJson<{ entry: StudentQuestionEntry; questions: StudentQuestionEntry[] }>(
      '/api/student-questions',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  replyToStudentQuestion(token: string, id: string, reply: string) {
    return requestJson<{ entry: StudentQuestionEntry; questions: StudentQuestionEntry[] }>(
      `/api/student-questions/${encodeURIComponent(id)}/reply`,
      {
        method: 'POST',
        body: JSON.stringify({ reply }),
      },
      token
    );
  },

  deleteStudentQuestion(token: string, id: string) {
    return requestJson<{ ok: boolean; questions: StudentQuestionEntry[] }>(
      `/api/student-questions/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    );
  },
};
