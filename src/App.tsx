import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import { AdminAccountsView } from './components/AdminAccountsView';
import { AuthScreen } from './components/AuthScreen';
import { CommunityView } from './components/CommunityView';
import { FeedbackView } from './components/FeedbackView';
import { MaterialViewerModal } from './components/MaterialViewerModal';
import { MaterialsView } from './components/MaterialsView';
import { OverviewView } from './components/OverviewView';
import { ProfessorsView } from './components/ProfessorsView';
import { QuestionsView } from './components/QuestionsView';
import { QuizView } from './components/QuizView';
import { TopBar } from './components/TopBar';
import type { NavTab } from './components/TopBar';
import type {
  AdminAccountEntry,
  CommunityMember,
  DailyVerse,
  FeedbackEntry,
  ProfessorProfile,
  PublicUser,
  QuizAttemptSummary,
  QuizQuestionAdmin,
  QuizQuestionPublic,
  StudentQuestionEntry,
  StudyMaterial,
  StudyModule,
  StudyModuleItem,
} from './types';

function describeActivity(tab: NavTab, moduleFilter: StudyModule | 'Todos'): string {
  switch (tab) {
    case 'overview':
      return 'Navegando em Visão Geral';
    case 'materials':
      return moduleFilter === 'Todos'
        ? 'Explorando Materiais e Conteúdos'
        : `Estudando ${moduleFilter}`;
    case 'quiz':
      return 'Respondendo Atividade Avaliativa';
    case 'professors':
      return 'Consultando Corpo Docente e Formações';
    case 'questions':
      return 'Acessando Perguntas Privadas';
    case 'community':
      return 'Consultando Lista de Presença';
    case 'feedback':
      return 'Acessando Sugestões e Reclamações';
    case 'admin':
      return 'Gerenciando Contas do Seminário';
  }
}

export default function App() {
  // Bearer token held strictly in React state memory
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedModule, setSelectedModule] = useState<StudyModule | 'Todos'>('Todos');

  const [modules, setModules] = useState<StudyModuleItem[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [questions, setQuestions] = useState<QuizQuestionPublic[]>([]);
  const [adminQuestions, setAdminQuestions] = useState<QuizQuestionAdmin[]>([]);
  const [attempts, setAttempts] = useState<QuizAttemptSummary[]>([]);
  const [allAttempts, setAllAttempts] = useState<QuizAttemptSummary[]>([]);
  const [professors, setProfessors] = useState<ProfessorProfile[]>([]);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountEntry[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<FeedbackEntry[]>([]);
  const [studentQuestions, setStudentQuestions] = useState<StudentQuestionEntry[]>([]);
  const [dailyVerse, setDailyVerse] = useState<DailyVerse | null>(null);

  const [loadingPortal, setLoadingPortal] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [viewingMaterial, setViewingMaterial] = useState<StudyMaterial | null>(null);

  const refreshQuizData = useCallback(
    async (authToken?: string) => {
      const t = authToken ?? token;
      if (!t) return;
      const quizRes = await api.getQuiz(t);
      setQuestions(quizRes.questions);
      setAttempts(quizRes.attempts);
      setAdminQuestions(quizRes.adminQuestions ?? []);
      setAllAttempts(quizRes.allAttempts ?? []);
    },
    [token]
  );

  const refreshAdminSideEffects = useCallback(async () => {
    if (!token) return;
    const [memRes, profRes, quizRes, fbRes, sqRes] = await Promise.all([
      api.getMembers(token),
      api.getProfessors(token),
      api.getQuiz(token),
      api.getFeedback(token),
      api.getStudentQuestions(token),
    ]);
    setMembers(memRes.members);
    setProfessors(profRes.professors);
    setAllAttempts(quizRes.allAttempts ?? []);
    setFeedbackItems(fbRes.feedback);
    setStudentQuestions(sqRes.questions);
  }, [token]);

  const loadPortalData = useCallback(async (authToken: string, role: PublicUser['role']) => {
    setLoadingPortal(true);
    setPortalError(null);
    const canViewMembers = role === 'Professor' || role === 'Administrador';
    try {
      const [modRes, matRes, quizRes, profRes, verseRes, memRes, fbRes, sqRes, adminUsersRes] =
        await Promise.all([
          api.getModules(authToken),
          api.getMaterials(authToken),
          api.getQuiz(authToken),
          api.getProfessors(authToken),
          api.getDailyVerse(authToken),
          canViewMembers ? api.getMembers(authToken) : Promise.resolve({ members: [] }),
          api.getFeedback(authToken),
          api.getStudentQuestions(authToken),
          role === 'Administrador' ? api.getAdminUsers(authToken) : Promise.resolve({ users: [] }),
        ]);
      setModules(modRes.modules);
      setMaterials(matRes.materials);
      setQuestions(quizRes.questions);
      setAttempts(quizRes.attempts);
      setAdminQuestions(quizRes.adminQuestions ?? []);
      setAllAttempts(quizRes.allAttempts ?? []);
      setProfessors(profRes.professors);
      setDailyVerse(verseRes.dailyVerse);
      setMembers(memRes.members);
      setFeedbackItems(fbRes.feedback);
      setStudentQuestions(sqRes.questions);
      setAdminAccounts(adminUsersRes.users);
    } catch (err) {
      setPortalError(
        err instanceof Error ? err.message : 'Erro ao carregar os dados do portal.'
      );
    } finally {
      setLoadingPortal(false);
    }
  }, []);

  function handleAuthenticated(newToken: string, newUser: PublicUser) {
    setToken(newToken);
    setUser(newUser);
    setActiveTab('overview');
    setSelectedModule('Todos');
    void loadPortalData(newToken, newUser.role);
  }

  async function handleLogout() {
    const currentToken = token;
    setToken(null);
    setUser(null);
    setViewingMaterial(null);
    setModules([]);
    setMaterials([]);
    setQuestions([]);
    setAdminQuestions([]);
    setAttempts([]);
    setAllAttempts([]);
    setProfessors([]);
    setMembers([]);
    setAdminAccounts([]);
    setFeedbackItems([]);
    setStudentQuestions([]);
    setDailyVerse(null);
    if (currentToken) {
      await api.logout(currentToken).catch(() => undefined);
    }
  }

  const syncPresence = useCallback(
    async (activity: string) => {
      if (!token) return;
      try {
        const res = await api.updatePresence(token, activity);
        setUser(res.user);
        if (res.user.role === 'Professor' || res.user.role === 'Administrador') {
          setMembers(res.members);
        }
      } catch {
        // Ignore transient presence sync errors
      }
    },
    [token]
  );

  // Periodic presence refresh while authenticated
  useEffect(() => {
    if (!token) return;
    const activity = describeActivity(activeTab, selectedModule);
    const interval = window.setInterval(() => {
      void syncPresence(activity);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [token, activeTab, selectedModule, syncPresence]);

  function handleNavigate(tab: NavTab, moduleFilter?: StudyModule) {
    const canViewCommunity = user?.role === 'Professor' || user?.role === 'Administrador';
    if (tab === 'community' && !canViewCommunity) {
      return;
    }
    if (tab === 'admin' && user?.role !== 'Administrador') {
      return;
    }
    const nextModule = moduleFilter ?? (tab === 'materials' ? selectedModule : 'Todos');
    if (moduleFilter) {
      setSelectedModule(moduleFilter);
    } else if (tab !== 'materials') {
      setSelectedModule('Todos');
    }
    setActiveTab(tab);
    void syncPresence(describeActivity(tab, nextModule));
    if ((tab === 'overview' || tab === 'materials' || tab === 'quiz') && token) {
      void api.getModules(token).then((r) => setModules(r.modules)).catch(() => undefined);
    }
    if (tab === 'quiz') {
      void refreshQuizData();
    }
    if (tab === 'professors' && token) {
      void api.getProfessors(token).then((r) => setProfessors(r.professors)).catch(() => undefined);
    }
    if (tab === 'questions' && token) {
      void api.getProfessors(token).then((r) => setProfessors(r.professors)).catch(() => undefined);
      void api
        .getStudentQuestions(token)
        .then((r) => setStudentQuestions(r.questions))
        .catch(() => undefined);
    }
    if (tab === 'feedback' && token) {
      void api.getFeedback(token).then((r) => setFeedbackItems(r.feedback)).catch(() => undefined);
    }
    if (tab === 'admin' && token && user?.role === 'Administrador') {
      void api.getAdminUsers(token).then((r) => setAdminAccounts(r.users)).catch(() => undefined);
    }
  }

  const handleModulesUpdated = useCallback(
    async (
      updatedModules: StudyModuleItem[],
      renamed?: { oldName: string; newName: string }
    ) => {
      setModules(updatedModules);
      if (renamed && selectedModule === renamed.oldName) {
        setSelectedModule(renamed.newName);
      } else if (
        selectedModule !== 'Todos' &&
        !updatedModules.some((m) => m.name === selectedModule)
      ) {
        setSelectedModule('Todos');
      }
      if (renamed && token) {
        try {
          const [matRes, quizRes] = await Promise.all([
            api.getMaterials(token),
            api.getQuiz(token),
          ]);
          setMaterials(matRes.materials);
          setQuestions(quizRes.questions);
          setAdminQuestions(quizRes.adminQuestions ?? []);
        } catch {
          // Ignore transient refresh error
        }
      }
    },
    [selectedModule, token]
  );

  function handleSelectModule(mod: StudyModule | 'Todos') {
    setSelectedModule(mod);
    void syncPresence(describeActivity('materials', mod));
  }

  function handleOpenMaterial(material: StudyMaterial) {
    setViewingMaterial(material);
    void syncPresence(`Acessando ${material.type}: ${material.title.slice(0, 48)}`);
  }

  if (!token || !user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const canViewCommunity = user.role === 'Professor' || user.role === 'Administrador';

  return (
    <div className="min-h-screen bg-[#F5F6FA] flex flex-col">
      <TopBar activeTab={activeTab} onNavigate={handleNavigate} user={user} onLogout={handleLogout} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
        {portalError && (
          <div role="alert" className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
            {portalError}
          </div>
        )}

        {loadingPortal ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-[#475569]">
            Carregando ambiente acadêmico...
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewView
                user={user}
                dailyVerse={dailyVerse}
                modules={modules}
                materials={materials}
                questions={questions}
                professors={professors}
                members={members}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'materials' && (
              <MaterialsView
                user={user}
                token={token}
                modules={modules}
                materials={materials}
                selectedModule={selectedModule}
                onSelectModule={handleSelectModule}
                onModulesUpdated={handleModulesUpdated}
                onMaterialCreated={(created) => {
                  setMaterials((prev) => [created, ...prev]);
                  void syncPresence(`Publicou conteúdo em ${created.module}`);
                }}
                onMaterialDeleted={(id) => {
                  setMaterials((prev) => prev.filter((m) => m.id !== id));
                  if (viewingMaterial?.id === id) setViewingMaterial(null);
                }}
                onOpenMaterial={handleOpenMaterial}
              />
            )}

            {activeTab === 'quiz' && (
              <QuizView
                user={user}
                token={token}
                modules={modules}
                questions={questions}
                adminQuestions={adminQuestions}
                attempts={attempts}
                allAttempts={allAttempts}
                onAttemptRecorded={(attempt) => {
                  setAttempts((prev) => [attempt, ...prev]);
                  if (canViewCommunity) {
                    setAllAttempts((prev) => [attempt, ...prev]);
                  }
                  void syncPresence(
                    `Concluiu atividade (${attempt.score}/${attempt.total})`
                  );
                }}
                onQuestionsChanged={refreshQuizData}
              />
            )}

            {activeTab === 'professors' && (
              <ProfessorsView
                user={user}
                token={token}
                professors={professors}
                onProfessorsUpdated={setProfessors}
              />
            )}

            {activeTab === 'questions' && (
              <QuestionsView
                user={user}
                token={token}
                professors={professors}
                questions={studentQuestions}
                onQuestionsUpdated={setStudentQuestions}
              />
            )}

            {activeTab === 'community' && canViewCommunity && (
              <CommunityView currentUser={user} members={members} />
            )}

            {activeTab === 'feedback' && (
              <FeedbackView
                user={user}
                token={token}
                feedbackItems={feedbackItems}
                onFeedbackUpdated={setFeedbackItems}
              />
            )}

            {activeTab === 'admin' && user.role === 'Administrador' && (
              <AdminAccountsView
                currentUser={user}
                token={token}
                accounts={adminAccounts}
                onAccountsUpdated={setAdminAccounts}
                onAccountDeletedSideEffects={refreshAdminSideEffects}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#475569]">
          <span>
            <strong className="font-display text-sm text-[#0D1646]">BASILEIA</strong> — Seminário Teológico
          </span>
          <span>Pela Palavra. Para o Reino.</span>
        </div>
      </footer>

      <MaterialViewerModal
        material={viewingMaterial}
        token={token}
        onClose={() => setViewingMaterial(null)}
      />
    </div>
  );
}
