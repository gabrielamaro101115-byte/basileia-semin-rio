import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  PublicUser,
  QuizAttemptSummary,
  QuizQuestionAdmin,
  QuizQuestionPublic,
  QuizSubmissionResponse,
  StudyModule,
  StudyModuleItem,
} from '../types';

interface QuizViewProps {
  user: PublicUser;
  token: string;
  modules: StudyModuleItem[];
  questions: QuizQuestionPublic[];
  adminQuestions: QuizQuestionAdmin[];
  attempts: QuizAttemptSummary[];
  allAttempts: QuizAttemptSummary[];
  onAttemptRecorded: (attempt: QuizAttemptSummary) => void;
  onQuestionsChanged: () => Promise<void>;
}

type ProfessorQuizSection = 'take' | 'manage' | 'results';

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function QuizView({
  user,
  token,
  modules,
  questions,
  adminQuestions,
  attempts,
  allAttempts,
  onAttemptRecorded,
  onQuestionsChanged,
}: QuizViewProps) {
  const canManage = user.role === 'Professor' || user.role === 'Administrador';
  const [section, setSection] = useState<ProfessorQuizSection>('take');

  // Quiz-taking state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<QuizSubmissionResponse | null>(null);

  // Professor/Administrador question editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [qModule, setQModule] = useState<StudyModule>(modules[0]?.name ?? '');
  const [qText, setQText] = useState('');
  const [qOptions, setQOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [qCorrectIndex, setQCorrectIndex] = useState<number>(0);
  const [qExplanation, setQExplanation] = useState('');
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Professor/Administrador results search
  const [resultsSearch, setResultsSearch] = useState('');

  useEffect(() => {
    if (modules.length > 0 && !modules.some((m) => m.name === qModule)) {
      setQModule(modules[0].name);
    }
  }, [modules, qModule]);

  useEffect(() => {
    if (submission || section !== 'take' || questions.length === 0) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [submission, section, questions.length]);

  const answeredCount = questions.filter((q) => typeof answers[q.id] === 'number').length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  function handleSelectOption(questionId: string, optionIndex: number) {
    if (submission) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }

  async function handleSubmit() {
    if (questions.length === 0) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.submitQuiz(token, answers, elapsedSeconds);
      setSubmission(res);
      onAttemptRecorded(res.attempt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar respostas.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setAnswers({});
    setElapsedSeconds(0);
    setSubmission(null);
    setError(null);
  }

  function openNewQuestionForm() {
    setEditingId(null);
    setQModule(modules[0]?.name ?? '');
    setQText('');
    setQOptions(['', '', '', '']);
    setQCorrectIndex(0);
    setQExplanation('');
    setManageError(null);
    setShowQuestionForm(true);
  }

  function openEditQuestionForm(item: QuizQuestionAdmin) {
    setEditingId(item.id);
    setQModule(item.module);
    setQText(item.question);
    setQOptions([
      item.options[0] ?? '',
      item.options[1] ?? '',
      item.options[2] ?? '',
      item.options[3] ?? '',
    ]);
    setQCorrectIndex(item.correctIndex);
    setQExplanation(item.explanation);
    setManageError(null);
    setShowQuestionForm(true);
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    setManageError(null);
    setSavingQuestion(true);
    try {
      const payload = {
        module: qModule,
        question: qText,
        options: [...qOptions],
        correctIndex: qCorrectIndex,
        explanation: qExplanation,
      };
      if (editingId) {
        await api.updateQuizQuestion(token, editingId, payload);
      } else {
        await api.createQuizQuestion(token, payload);
      }
      await onQuestionsChanged();
      setShowQuestionForm(false);
      setEditingId(null);
      handleReset();
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao salvar questão.');
    } finally {
      setSavingQuestion(false);
    }
  }

  async function handleDeleteQuestion(id: string) {
    if (!canManage) return;
    setManageError(null);
    setDeletingId(id);
    try {
      await api.deleteQuizQuestion(token, id);
      await onQuestionsChanged();
      setConfirmDeleteId(null);
      handleReset();
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao apagar questão.');
    } finally {
      setDeletingId(null);
    }
  }

  const filteredAllAttempts = allAttempts.filter((att) => {
    if (!resultsSearch.trim()) return true;
    return att.userName.toLowerCase().includes(resultsSearch.trim().toLowerCase());
  });

  const avgAccuracy =
    allAttempts.length > 0
      ? Math.round(allAttempts.reduce((acc, a) => acc + a.percentage, 0) / allAttempts.length)
      : 0;
  const avgSeconds =
    allAttempts.length > 0
      ? Math.round(allAttempts.reduce((acc, a) => acc + a.elapsedSeconds, 0) / allAttempts.length)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
            Atividades Avaliativas
          </h1>
          <p className="text-sm text-[#475569]">
            {canManage
              ? 'Responda, gerencie questões (criar, alterar ou apagar) e acompanhe quem realizou e quantas errou.'
              : 'Questões objetivas de múltipla escolha sobre o conteúdo bíblico e teológico.'}
          </p>
        </div>

        {section === 'take' && (
          <div className="flex items-center gap-5 shrink-0">
            <div className="text-right">
              <span className="block text-xs text-[#475569]">Progresso</span>
              <span className="text-sm font-semibold text-[#0D1646] font-mono tabular-nums">
                {answeredCount}/{questions.length}
              </span>
            </div>
            <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
            <div className="flex items-center gap-2 px-3.5 py-2 bg-[#F5F6FA] border border-slate-200 rounded-lg">
              <Clock className="w-4 h-4 text-[#C59434]" aria-hidden="true" />
              <div>
                <span className="block text-[11px] leading-none text-[#475569]">Tempo gasto</span>
                <span className="text-base font-semibold text-[#0D1646] font-mono tabular-nums">
                  {formatTimer(submission ? submission.attempt.elapsedSeconds : elapsedSeconds)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Professor/Administrador Mode Tabs */}
      {canManage && (
        <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSection('take')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'take'
                ? 'bg-[#0D1646] text-white'
                : 'text-[#475569] hover:text-[#0D1646] hover:bg-[#F5F6FA]'
            }`}
          >
            Responder Atividade
          </button>
          <button
            type="button"
            onClick={() => setSection('manage')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'manage'
                ? 'bg-[#0D1646] text-white'
                : 'text-[#475569] hover:text-[#0D1646] hover:bg-[#F5F6FA]'
            }`}
          >
            Gerenciar Questões ({adminQuestions.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('results')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'results'
                ? 'bg-[#0D1646] text-white'
                : 'text-[#475569] hover:text-[#0D1646] hover:bg-[#F5F6FA]'
            }`}
          >
            Desempenho dos Alunos ({allAttempts.length})
          </button>
        </div>
      )}

      {/* SECTION 1: Take Quiz */}
      {section === 'take' && (
        <>
          {questions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0D1646]">
                Nenhuma questão disponível no momento.
              </p>
              <p className="text-xs text-[#475569]">
                {canManage
                  ? 'Acesse a aba "Gerenciar Questões" para cadastrar novas perguntas.'
                  : 'Aguarde a publicação de novas questões pelo corpo docente.'}
              </p>
            </div>
          ) : (
            <>
              {submission && (
                <section
                  aria-label="Resultado da atividade"
                  className="bg-[#0D1646] text-white rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-[#E0B556]">
                      Avaliação Concluída
                    </span>
                    <h2 className="font-display text-3xl font-semibold">
                      Acertos: {submission.attempt.score} de {submission.attempt.total} (
                      <span className="font-mono tabular-nums">{submission.attempt.percentage}%</span>)
                    </h2>
                    <p className="text-sm text-slate-200 tabular-nums">
                      Erros: <strong>{submission.attempt.wrongCount}</strong> · Tempo total gasto:{' '}
                      <strong>{formatTimer(submission.attempt.elapsedSeconds)}</strong>. Confira abaixo o gabarito comentado.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0D1646] bg-[#E0B556] hover:bg-[#C59434] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Refazer Atividade
                  </button>
                </section>
              )}

              {!submission ? (
                <div className="space-y-5">
                  {questions.map((q, qIdx) => {
                    const selected = answers[q.id];
                    return (
                      <section
                        key={q.id}
                        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                          <span className="font-semibold text-[#C59434] tabular-nums">
                            Questão {String(qIdx + 1).padStart(2, '0')}
                          </span>
                          <span>{q.module}</span>
                        </div>

                        <h3 className="text-base font-semibold text-[#0D1646] leading-snug">
                          {q.question}
                        </h3>

                        <div
                          className="space-y-2.5"
                          role="radiogroup"
                          aria-label={`Opções da questão ${qIdx + 1}`}
                        >
                          {q.options.map((opt, optIdx) => {
                            const isSelected = selected === optIdx;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                onClick={() => handleSelectOption(q.id, optIdx)}
                                className={`w-full text-left p-3.5 rounded-lg border text-sm transition-colors flex items-start gap-3 cursor-pointer ${
                                  isSelected
                                    ? 'border-[#0D1646] bg-[#0D1646]/5 text-[#0D1646] font-medium'
                                    : 'border-slate-200 bg-white text-[#475569] hover:border-slate-300 hover:text-[#0D1646]'
                                }`}
                              >
                                <span
                                  className={`w-5 h-5 rounded-full border flex items-center justify-center text-xs font-mono shrink-0 mt-0.5 ${
                                    isSelected
                                      ? 'border-[#0D1646] bg-[#0D1646] text-white'
                                      : 'border-slate-300 text-[#475569]'
                                  }`}
                                >
                                  {String.fromCharCode(65 + optIdx)}
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}

                  {error && (
                    <div
                      role="alert"
                      className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
                    >
                      {error}
                    </div>
                  )}

                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <span className="text-xs text-[#475569] tabular-nums">
                      {allAnswered
                        ? 'Todas as questões foram respondidas. Você já pode enviar suas respostas.'
                        : `Responda todas as questões para concluir (${answeredCount} de ${questions.length} marcadas).`}
                    </span>
                    <button
                      type="button"
                      disabled={!allAnswered || submitting}
                      onClick={handleSubmit}
                      className="px-6 py-2.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {submitting ? 'Enviando...' : 'Enviar Respostas'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {submission.results.map((item, idx) => (
                    <section
                      key={item.questionId}
                      className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#475569] tabular-nums">
                          Questão {String(idx + 1).padStart(2, '0')} · {item.module}
                        </span>
                        {item.isCorrect ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            Resposta Correta
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            Resposta Incorreta
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-semibold text-[#0D1646]">{item.question}</h3>

                      <div className="space-y-1.5 text-xs">
                        <div className="text-[#475569]">
                          Sua resposta:{' '}
                          <strong className={item.isCorrect ? 'text-emerald-700' : 'text-red-700'}>
                            {item.selectedIndex >= 0
                              ? item.options[item.selectedIndex]
                              : 'Não respondida'}
                          </strong>
                        </div>
                        {!item.isCorrect && (
                          <div className="text-[#475569]">
                            Gabarito oficial:{' '}
                            <strong className="text-[#0D1646]">
                              {item.options[item.correctIndex]}
                            </strong>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-[#475569] bg-[#F5F6FA] p-3.5 rounded-lg border border-slate-200/80 leading-relaxed">
                        <strong className="text-[#0D1646]">Comentário teológico:</strong>{' '}
                        {item.explanation}
                      </p>
                    </section>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Personal Attempt History */}
          {attempts.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
                Minhas Tentativas
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-[#475569]">
                      <th className="py-2.5 pr-4 font-medium">Data</th>
                      <th className="py-2.5 px-4 font-medium text-right">Acertos</th>
                      <th className="py-2.5 px-4 font-medium text-right">Erros</th>
                      <th className="py-2.5 px-4 font-medium text-right">Aproveitamento</th>
                      <th className="py-2.5 pl-4 font-medium text-right">Tempo Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attempts.map((att) => (
                      <tr key={att.id} className="hover:bg-[#F5F6FA]/60">
                        <td className="py-2.5 pr-4 text-xs text-[#475569] tabular-nums">
                          {new Date(att.submittedAt).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium text-emerald-700 text-right font-mono tabular-nums">
                          {att.score}/{att.total}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium text-red-700 text-right font-mono tabular-nums">
                          {att.wrongCount}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-semibold text-[#C59434] text-right font-mono tabular-nums">
                          {att.percentage}%
                        </td>
                        <td className="py-2.5 pl-4 text-xs text-[#475569] text-right font-mono tabular-nums">
                          {formatTimer(att.elapsedSeconds)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {/* SECTION 2: Professor/Administrador Question Management (Create / Edit / Delete) */}
      {canManage && section === 'manage' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
                Banco de Questões
              </h2>
              <p className="text-xs text-[#475569]">
                Crie novas perguntas, altere enunciados e gabaritos ou apague questões da avaliação.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewQuestionForm}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E0B556]" aria-hidden="true" />
              Nova Questão
            </button>
          </div>

          {showQuestionForm && (
            <section className="bg-white border border-[#C59434]/60 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-[#0D1646]">
                  {editingId ? 'Alterar Questão Existente' : 'Adicionar Nova Questão'}
                </h3>
              </div>

              <form onSubmit={handleSaveQuestion} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="q-module" className="block text-xs font-semibold text-[#0D1646]">
                    Módulo de Estudo
                  </label>
                  <select
                    id="q-module"
                    value={qModule}
                    onChange={(e) => setQModule(e.target.value as StudyModule)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0D1646]"
                  >
                    {modules.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="q-text" className="block text-xs font-semibold text-[#0D1646]">
                    Enunciado da questão
                  </label>
                  <textarea
                    id="q-text"
                    rows={2}
                    required
                    minLength={5}
                    maxLength={400}
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    placeholder="Escreva a pergunta teológica..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0D1646]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {([0, 1, 2, 3] as const).map((idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`q-opt-${idx}`}
                          className="text-xs font-semibold text-[#0D1646]"
                        >
                          Alternativa {String.fromCharCode(65 + idx)}
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer">
                          <input
                            type="radio"
                            name="correct-option"
                            checked={qCorrectIndex === idx}
                            onChange={() => setQCorrectIndex(idx)}
                          />
                          Correta
                        </label>
                      </div>
                      <input
                        id={`q-opt-${idx}`}
                        type="text"
                        required
                        maxLength={250}
                        value={qOptions[idx]}
                        onChange={(e) => {
                          const next: [string, string, string, string] = [...qOptions] as [
                            string,
                            string,
                            string,
                            string,
                          ];
                          next[idx] = e.target.value;
                          setQOptions(next);
                        }}
                        placeholder={`Texto da alternativa ${String.fromCharCode(65 + idx)}`}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0D1646]"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="q-exp" className="block text-xs font-semibold text-[#0D1646]">
                    Comentário teológico (exibido após o envio)
                  </label>
                  <textarea
                    id="q-exp"
                    rows={2}
                    required
                    minLength={3}
                    maxLength={500}
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    placeholder="Explique brevemente por que a alternativa marcada é a correta..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0D1646]"
                  />
                </div>

                {manageError && (
                  <div
                    role="alert"
                    className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    {manageError}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuestionForm(false);
                      setEditingId(null);
                    }}
                    className="px-4 py-2 text-xs font-medium text-[#475569] border border-slate-300 rounded-lg cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingQuestion}
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    {savingQuestion
                      ? 'Salvando...'
                      : editingId
                        ? 'Salvar Alterações'
                        : 'Adicionar Questão'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {manageError && !showQuestionForm && (
            <div
              role="alert"
              className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {manageError}
            </div>
          )}

          <div className="space-y-4">
            {adminQuestions.map((item, idx) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#475569]">
                    <span className="font-semibold text-[#C59434] tabular-nums">
                      Questão {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>{item.module}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditQuestionForm(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0D1646] bg-[#F5F6FA] hover:bg-slate-200/70 border border-slate-200 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Alterar
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDeleteQuestion(item.id)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                        >
                          {deletingId === item.id ? 'Apagando...' : 'Confirmar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-slate-200 rounded-lg cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Apagar
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-semibold text-[#0D1646]">{item.question}</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {item.options.map((opt, optIdx) => (
                    <div
                      key={optIdx}
                      className={`p-2.5 rounded-lg border ${
                        optIdx === item.correctIndex
                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 font-medium'
                          : 'border-slate-200 bg-[#F5F6FA]/60 text-[#475569]'
                      }`}
                    >
                      <span className="font-mono font-semibold mr-1.5">
                        {String.fromCharCode(65 + optIdx)})
                      </span>
                      {opt}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 3: Professor/Administrador Results & Student Performance Report */}
      {canManage && section === 'results' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#475569]">Atividades Realizadas</span>
              <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums">
                {allAttempts.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#475569]">Média de Aproveitamento</span>
              <div className="text-2xl font-semibold text-[#C59434] font-mono tabular-nums">
                {avgAccuracy}%
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#475569]">Tempo Médio Gasto</span>
              <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums">
                {formatTimer(avgSeconds)}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
                  Registro de Participantes
                </h2>
                <p className="text-xs text-[#475569]">
                  Acompanhe quem fez a atividade, o tempo gasto e a quantidade de erros e acertos.
                </p>
              </div>
              <div className="relative w-full sm:w-64 shrink-0">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={resultsSearch}
                  onChange={(e) => setResultsSearch(e.target.value)}
                  placeholder="Buscar por nome..."
                  aria-label="Buscar participante"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#F5F6FA] border border-slate-200 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0D1646]"
                />
              </div>
            </div>

            {filteredAllAttempts.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#475569]">
                Nenhuma atividade foi enviada ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F5F6FA] text-xs font-semibold text-[#475569]">
                      <th className="py-3.5 px-6">Participante</th>
                      <th className="py-3.5 px-4">Perfil</th>
                      <th className="py-3.5 px-4">Realizado em</th>
                      <th className="py-3.5 px-4 text-right">Tempo Levado</th>
                      <th className="py-3.5 px-4 text-right">Acertos</th>
                      <th className="py-3.5 px-4 text-right">Erros</th>
                      <th className="py-3.5 px-6 text-right">Nota</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredAllAttempts.map((att) => (
                      <tr key={att.id} className="hover:bg-[#F5F6FA]/50 transition-colors">
                        <td className="py-3.5 px-6 font-medium text-[#0D1646]">
                          {att.userName}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#475569]">
                          {att.userRole}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#475569] tabular-nums">
                          {new Date(att.submittedAt).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-[#0D1646] text-right font-mono tabular-nums">
                          {formatTimer(att.elapsedSeconds)}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-emerald-700 text-right font-mono tabular-nums">
                          {att.score}/{att.total}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-red-700 text-right font-mono tabular-nums">
                          {att.wrongCount}
                        </td>
                        <td className="py-3.5 px-6 text-xs font-semibold text-[#C59434] text-right font-mono tabular-nums">
                          {att.percentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
