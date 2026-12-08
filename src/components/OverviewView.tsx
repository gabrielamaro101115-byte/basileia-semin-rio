import { useState } from 'react';
import { ArrowRight, BookOpen, CheckSquare, FileText, GraduationCap, Users } from 'lucide-react';
import type {
  CommunityMember,
  DailyVerse,
  ProfessorProfile,
  PublicUser,
  QuizQuestionPublic,
  StudyMaterial,
  StudyModule,
  StudyModuleItem,
} from '../types';
import type { NavTab } from './TopBar';

interface OverviewViewProps {
  user: PublicUser;
  dailyVerse: DailyVerse | null;
  modules: StudyModuleItem[];
  materials: StudyMaterial[];
  questions: QuizQuestionPublic[];
  professors: ProfessorProfile[];
  members: CommunityMember[];
  onNavigate: (tab: NavTab, moduleFilter?: StudyModule) => void;
}

const LOGO_URL = '/assets/aistudio/Gemini_Generated_Image_hayjcyhayjcyhayj_2d022846.jpg';

export function OverviewView({
  user,
  dailyVerse,
  modules,
  materials,
  questions,
  professors,
  members,
  onNavigate,
}: OverviewViewProps) {
  const [logoError, setLogoError] = useState(false);
  const isAdmin = user.role === 'Administrador';
  const isManager = user.role === 'Professor' || isAdmin;

  const pdfCount = materials.filter((m) => m.type === 'PDF').length;
  const videoCount = materials.filter((m) => m.type === 'Videoaula').length;
  const linkCount = materials.filter((m) => m.type === 'Link').length;
  const onlineCount = members.filter((m) => m.status === 'Online').length;
  const totalFormations = professors.reduce((sum, p) => sum + p.formations.length, 0);

  return (
    <div className="space-y-8">
      {/* Institutional Presentation Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-3 flex justify-center lg:justify-start">
            <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-lg border border-[#C59434]/35 bg-[#F5F6FA] p-3 flex items-center justify-center">
              {!logoError ? (
                <img
                  src={LOGO_URL}
                  alt="Brasão oficial Basileia Seminário Teológico"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center text-center">
                  <BookOpen className="w-9 h-9 text-[#C59434] mb-1.5" />
                  <span className="font-display text-xl font-bold text-[#0D1646]">BASILEIA</span>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-9 space-y-4">
            <div className="text-xs font-medium text-[#475569]">
              <span>Portal Acadêmico</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Bem-vindo(a), {user.name}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="text-[#C59434] font-semibold">Perfil {user.role}</span>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#0D1646] tracking-tight [text-wrap:balance]">
                BASILEIA — Seminário Teológico
              </h1>
              <p className="font-display italic text-xl sm:text-2xl text-[#C59434]">
                “Pela Palavra. Para o Reino.”
              </p>
            </div>

            <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-3xl">
              {isAdmin
                ? 'Como administrador, você possui autoridade total sobre o portal: publicar e excluir conteúdos, gerenciar questões avaliativas, supervisionar formações docentes, acompanhar a presença da comunidade e excluir contas de usuários.'
                : isManager
                  ? 'Como docente, você tem acesso completo para organizar módulos, publicar apostilas em PDF, videoaulas e referências acadêmicas, gerenciar questões, registrar suas formações e acompanhar a comunidade estudantil.'
                  : 'Explore os módulos teológicos estruturados pelo corpo docente, baixe apostilas em PDF, assista às videoaulas gravadas, responda às atividades avaliativas e conheça as formações dos professores.'}
            </p>
          </div>
        </div>
      </section>

      {/* Daily 24-hour Bible Passage */}
      {dailyVerse && (
        <section
          aria-label="Leitura Bíblica do Dia"
          className="bg-white border border-[#C59434]/45 rounded-xl p-6 sm:p-8 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#C59434]" aria-hidden="true" />
              <span className="font-semibold text-[#0D1646]">Leitura Bíblica do Dia</span>
              <span aria-hidden="true">·</span>
              <span>
                Livro de {dailyVerse.book}, Capítulo {dailyVerse.chapter}, Versículo {dailyVerse.verse}
              </span>
            </div>
            <span>Renovada automaticamente a cada 24 horas</span>
          </div>

          <blockquote className="font-display text-xl sm:text-2xl text-[#0D1646] leading-relaxed">
            “{dailyVerse.text}”
          </blockquote>

          <div className="text-xs font-semibold text-[#C59434] tracking-wide">
            {dailyVerse.reference}
          </div>
        </section>
      )}

      {/* Summary Counts Strip (Tabular Numerals) */}
      <section aria-label="Resumo acadêmico" className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-medium text-[#475569]">Materiais Disponíveis</span>
            <div className="text-3xl font-semibold text-[#0D1646] font-mono tabular-nums">
              {materials.length}
            </div>
          </div>
          <div className="text-xs text-[#475569] pt-3 border-t border-slate-100 tabular-nums">
            <span>{pdfCount} PDFs</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{videoCount} Videoaulas</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{linkCount} Links</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-medium text-[#475569]">Questões de Atividade</span>
            <div className="text-3xl font-semibold text-[#0D1646] font-mono tabular-nums">
              {questions.length}
            </div>
          </div>
          <div className="text-xs text-[#475569] pt-3 border-t border-slate-100">
            Múltipla escolha com cronômetro e correção imediata
          </div>
        </div>

        {isManager ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-medium text-[#475569]">Presença na Comunidade</span>
              <div className="text-3xl font-semibold text-[#0D1646] font-mono tabular-nums">
                {onlineCount} <span className="text-base font-sans font-normal text-[#475569]">/ {members.length}</span>
              </div>
            </div>
            <div className="text-xs text-[#475569] pt-3 border-t border-slate-100">
              Membros online no seminário neste momento
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-medium text-[#475569]">Corpo Docente</span>
              <div className="text-3xl font-semibold text-[#0D1646] font-mono tabular-nums">
                {professors.length}
              </div>
            </div>
            <div className="text-xs text-[#475569] pt-3 border-t border-slate-100 tabular-nums">
              {totalFormations}{' '}
              {totalFormations === 1 ? 'formação acadêmica registrada' : 'formações acadêmicas registradas'}
            </div>
          </div>
        )}
      </section>

      {/* Main Shortcuts */}
      <section aria-label="Atalhos das áreas principais" className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
          Áreas do Seminário
        </h2>
        <div
          className={`grid grid-cols-1 gap-5 ${
            isManager ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('materials')}
            className="group text-left bg-white border border-slate-200 hover:border-[#C59434] rounded-xl p-6 transition-colors flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#0D1646]/5 flex items-center justify-center text-[#0D1646]">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-[#0D1646]">Materiais e Conteúdos</h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                Acesse apostilas em PDF, videoaulas e links acadêmicos organizados em{' '}
                {modules.length} {modules.length === 1 ? 'módulo teológico' : 'módulos teológicos'}.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434] group-hover:text-[#0D1646] transition-colors">
              Acessar Materiais
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('quiz')}
            className="group text-left bg-white border border-slate-200 hover:border-[#C59434] rounded-xl p-6 transition-colors flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#0D1646]/5 flex items-center justify-center text-[#0D1646]">
                <CheckSquare className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-[#0D1646]">Atividades Avaliativas</h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                Responda ao questionário bíblico-teológico com registro de tempo e gabarito comentado.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434] group-hover:text-[#0D1646] transition-colors">
              Iniciar Atividade
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('professors')}
            className="group text-left bg-white border border-slate-200 hover:border-[#C59434] rounded-xl p-6 transition-colors flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#0D1646]/5 flex items-center justify-center text-[#0D1646]">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-[#0D1646]">Professores</h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                {isAdmin
                  ? 'Consulte o corpo docente e administre as formações registradas no seminário.'
                  : isManager
                    ? 'Consulte o corpo docente e gerencie suas formações acadêmicas com sua senha.'
                    : 'Conheça os docentes do seminário e suas formações acadêmicas e teológicas.'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434] group-hover:text-[#0D1646] transition-colors">
              Ver Professores
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          {isManager && (
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="group text-left bg-white border border-slate-200 hover:border-[#C59434] rounded-xl p-6 transition-colors flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#0D1646]/5 flex items-center justify-center text-[#0D1646]">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-[#0D1646]">Comunidade e Presença</h3>
                <p className="text-sm text-[#475569] leading-relaxed">
                  Consulte a lista de membros, suas atividades atuais de estudo e status de presença.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434] group-hover:text-[#0D1646] transition-colors">
                Ver Presença
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          )}
        </div>

        <div className="pt-1 grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('questions')}
            className="w-full text-left bg-white border border-slate-200 hover:border-[#C59434] rounded-xl p-6 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-[#0D1646]">
                {user.role === 'Aluno' ? 'Perguntas aos Professores' : 'Perguntas dos Alunos'}
              </h3>
              <p className="text-sm text-[#475569]">
                {user.role === 'Aluno'
                  ? 'Escolha um professor cadastrado e envie sua dúvida privada para receber uma resposta exclusiva.'
                  : 'Veja as perguntas enviadas exclusivamente para você pelos alunos e responda diretamente ao remetente.'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434] whitespace-nowrap shrink-0">
              {user.role === 'Aluno' ? 'Fazer Pergunta' : 'Ver Perguntas'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('feedback')}
            className="w-full text-left bg-white border border-slate-200 hover:border-[#C59434] rounded-xl p-6 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-[#0D1646]">
                Sugestões / Reclamações
              </h3>
              <p className="text-sm text-[#475569]">
                {isAdmin
                  ? 'Visualize e responda diretamente às sugestões, melhorias e reclamações enviadas por alunos e professores.'
                  : 'Envie sugestões, propostas de melhoria ou reclamações diretamente para o Administrador e acompanhe sua resposta.'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434] whitespace-nowrap shrink-0">
              {isAdmin ? 'Abrir Ouvidoria' : 'Enviar Mensagem'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="md:col-span-2 w-full text-left bg-white border border-[#C59434]/60 hover:border-[#0D1646] rounded-xl p-6 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-[#0D1646]">
                  Administração Geral e Gestão de Contas
                </h3>
                <p className="text-sm text-[#475569]">
                  Visualize todas as contas cadastradas (Alunos, Professores e Administradores) e exclua contas quando necessário.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434] whitespace-nowrap shrink-0">
                Gerenciar Contas
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Curriculum Modules Quick Index */}
      <section aria-label="Grade modular" className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
            Módulos de Estudo
          </h2>
          <span className="text-xs text-[#475569]">
            Selecione um módulo para filtrar os materiais correspondentes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {modules.map((mod) => {
            const count = materials.filter((m) => m.module === mod.name).length;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate('materials', mod.name)}
                className="text-left p-4 rounded-lg border border-slate-200 hover:border-[#0D1646] bg-[#F5F6FA]/50 hover:bg-white transition-colors cursor-pointer space-y-2"
              >
                <div className="text-sm font-semibold text-[#0D1646]">{mod.name}</div>
                <div className="text-xs text-[#475569] tabular-nums">
                  {count} {count === 1 ? 'conteúdo disponível' : 'conteúdos disponíveis'}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
