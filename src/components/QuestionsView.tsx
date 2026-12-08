import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Reply,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import type { ProfessorProfile, PublicUser, StudentQuestionEntry } from '../types';

interface QuestionsViewProps {
  user: PublicUser;
  token: string;
  professors: ProfessorProfile[];
  questions: StudentQuestionEntry[];
  onQuestionsUpdated: (items: StudentQuestionEntry[]) => void;
}

export function QuestionsView({
  user,
  token,
  professors,
  questions,
  onQuestionsUpdated,
}: QuestionsViewProps) {
  const isStudent = user.role === 'Aluno';
  const isAdmin = user.role === 'Administrador';

  // Student ask-a-professor form state
  const [selectedProfessorId, setSelectedProfessorId] = useState<string>(
    professors[0]?.id ?? ''
  );
  const [subject, setSubject] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Professor / Admin reply & filter state
  const [statusFilter, setStatusFilter] = useState<'Todas' | 'Pendentes' | 'Respondidas'>('Todas');
  const [search, setSearch] = useState('');
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [savingReply, setSavingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (professors.length === 0) {
      setSelectedProfessorId('');
      return;
    }
    if (!professors.some((p) => p.id === selectedProfessorId)) {
      setSelectedProfessorId(professors[0].id);
    }
  }, [professors, selectedProfessorId]);

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isStudent || !selectedProfessorId) return;
    setFormError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await api.createStudentQuestion(token, {
        professorId: selectedProfessorId,
        subject,
        question: questionText,
      });
      onQuestionsUpdated(res.questions);
      setSubject('');
      setQuestionText('');
      setSuccessMsg(
        `Pergunta enviada com sucesso para ${res.entry.professorName}. Somente esse professor poderá visualizar e responder a você.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao enviar pergunta.');
    } finally {
      setSubmitting(false);
    }
  }

  function openReplyForm(item: StudentQuestionEntry) {
    setReplyingId(item.id);
    setReplyDraft(item.reply ?? '');
    setReplyError(null);
  }

  async function handleSendReply(e: React.FormEvent, id: string) {
    e.preventDefault();
    if (isStudent) return;
    setReplyError(null);
    setSavingReply(true);
    try {
      const res = await api.replyToStudentQuestion(token, id, replyDraft);
      onQuestionsUpdated(res.questions);
      setReplyingId(null);
      setReplyDraft('');
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Erro ao enviar resposta.');
    } finally {
      setSavingReply(false);
    }
  }

  async function handleDeleteQuestion(id: string) {
    if (!isAdmin) return;
    setReplyError(null);
    setDeletingId(id);
    try {
      const res = await api.deleteStudentQuestion(token, id);
      onQuestionsUpdated(res.questions);
      setConfirmDeleteId(null);
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Erro ao excluir pergunta.');
    } finally {
      setDeletingId(null);
    }
  }

  if (isStudent) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
            Perguntas aos Professores
          </h1>
          <p className="text-sm text-[#475569]">
            Selecione um professor cadastrado para enviar sua dúvida. Somente o professor escolhido verá a sua pergunta e a resposta será entregue exclusivamente a você.
          </p>
        </div>

        {/* Ask a Registered Professor Form */}
        <section
          aria-label="Enviar pergunta a um professor"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3 flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#C59434]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
                Nova Pergunta Privada
              </h2>
              <p className="text-xs text-[#475569]">
                Remetente: {user.name} (Aluno)
              </p>
            </div>
          </div>

          {professors.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#F5F6FA] border border-slate-200 text-xs text-[#475569]">
              Nenhum professor cadastrado no seminário ainda. Assim que um docente realizar o cadastro, ele aparecerá na lista de seleção para receber suas perguntas.
            </div>
          ) : (
            <form onSubmit={handleAskSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="sq-professor" className="block text-sm font-medium text-[#0D1646]">
                  Escolher Professor
                </label>
                <select
                  id="sq-professor"
                  required
                  value={selectedProfessorId}
                  onChange={(e) => setSelectedProfessorId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                >
                  {professors.map((prof) => (
                    <option key={prof.id} value={prof.id}>
                      {prof.name}
                      {prof.formations.length > 0
                        ? ` (${prof.formations.length} ${
                            prof.formations.length === 1 ? 'formação' : 'formações'
                          })`
                        : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sq-subject" className="block text-sm font-medium text-[#0D1646]">
                  Assunto da pergunta
                </label>
                <input
                  id="sq-subject"
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Ex.: Dúvida sobre Hermenêutica em Romanos 8"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sq-body" className="block text-sm font-medium text-[#0D1646]">
                  Sua pergunta
                </label>
                <textarea
                  id="sq-body"
                  rows={4}
                  required
                  minLength={5}
                  maxLength={1500}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Escreva sua pergunta ao professor selecionado..."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                >
                  {formError}
                </div>
              )}

              {successMsg && (
                <div className="p-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  {successMsg}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-[#E0B556]" aria-hidden="true" />
                  {submitting ? 'Enviando...' : 'Enviar Pergunta ao Professor'}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Student's Sent Questions & Exclusive Professor Replies */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
              Minhas Perguntas Enviadas
            </h2>
            <span className="text-xs text-[#475569] tabular-nums">
              {questions.length} {questions.length === 1 ? 'pergunta' : 'perguntas'}
            </span>
          </div>

          {questions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#0D1646]">
                Você ainda não enviou nenhuma pergunta a um professor.
              </p>
              <p className="text-xs text-[#475569]">
                Quando o professor escolhido responder, a resposta aparecerá aqui exclusivamente para você.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0D1646]">
                        Para: {item.professorName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(item.createdAt).toLocaleString('pt-BR')}
                      </span>
                    </div>

                    {item.reply ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Respondida
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#C59434]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Aguardando resposta do professor
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-[#0D1646]">{item.subject}</h3>
                    <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                      {item.question}
                    </p>
                  </div>

                  {item.reply && (
                    <div className="p-4 rounded-lg bg-[#F5F6FA] border border-[#C59434]/45 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0D1646]">
                          Resposta de {item.repliedByName ?? item.professorName}
                        </span>
                        {item.repliedAt && (
                          <span className="text-[#475569] tabular-nums">
                            {new Date(item.repliedAt).toLocaleString('pt-BR')}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#0D1646] leading-relaxed whitespace-pre-line">
                        {item.reply}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // PROFESSOR (own received questions ONLY) or ADMINISTRADOR (all questions)
  const pendingCount = questions.filter((q) => !q.reply).length;
  const repliedCount = questions.filter((q) => Boolean(q.reply)).length;

  const filteredQuestions = questions.filter((item) => {
    if (statusFilter === 'Pendentes' && item.reply) return false;
    if (statusFilter === 'Respondidas' && !item.reply) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        item.studentName.toLowerCase().includes(q) ||
        item.professorName.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.question.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
          {isAdmin ? 'Perguntas aos Professores' : 'Perguntas Recebidas'}
        </h1>
        <p className="text-sm text-[#475569]">
          {isAdmin
            ? 'Visão administrativa das perguntas enviadas pelos alunos aos professores cadastrados.'
            : 'Perguntas endereçadas exclusivamente a você pelos alunos. Somente você visualiza estas perguntas e cada resposta é entregue apenas ao aluno que a enviou.'}
        </p>
      </div>

      {/* Summary Strip */}
      <section aria-label="Resumo de perguntas" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Total Recebidas</span>
          <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums">
            {questions.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Aguardando Resposta</span>
          <div className="text-2xl font-semibold text-[#C59434] font-mono tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Respondidas</span>
          <div className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
            {repliedCount}
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#F5F6FA] rounded-lg">
          {(['Todas', 'Pendentes', 'Respondidas'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-white text-[#0D1646] shadow-xs'
                  : 'text-[#475569] hover:text-[#0D1646]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar aluno ou assunto..."
            aria-label="Buscar perguntas"
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F5F6FA] border border-slate-200 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0D1646]"
          />
        </div>
      </div>

      {replyError && (
        <div
          role="alert"
          className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          {replyError}
        </div>
      )}

      {/* Questions List */}
      {filteredQuestions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0D1646]">
            {questions.length === 0
              ? 'Nenhuma pergunta foi enviada ainda.'
              : 'Nenhuma pergunta encontrada para os filtros selecionados.'}
          </p>
          <p className="text-xs text-[#475569]">
            {isAdmin
              ? 'As perguntas enviadas pelos alunos aos professores aparecerão aqui.'
              : 'Quando um aluno selecionar o seu nome e enviar uma pergunta, ela aparecerá aqui exclusivamente para você responder.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((item) => {
            const isReplying = replyingId === item.id;
            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                      <span className="font-semibold text-[#0D1646]">
                        De: {item.studentName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Aluno</span>
                      {isAdmin && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C59434] font-semibold">
                            Para: {item.professorName}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(item.createdAt).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-semibold text-[#0D1646]">
                      {item.subject}
                    </h2>
                  </div>

                  <div className="shrink-0">
                    {item.reply ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Respondida
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C59434]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Pendente
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                  {item.question}
                </p>

                {item.reply && !isReplying && (
                  <div className="p-4 rounded-lg bg-[#F5F6FA] border border-slate-200 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0D1646]">
                        Resposta enviada exclusivamente para {item.studentName}
                      </span>
                      {item.repliedAt && (
                        <span className="text-[#475569] tabular-nums">
                          {new Date(item.repliedAt).toLocaleString('pt-BR')}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#0D1646] leading-relaxed whitespace-pre-line">
                      {item.reply}
                    </p>
                  </div>
                )}

                {isReplying ? (
                  <form
                    onSubmit={(e) => handleSendReply(e, item.id)}
                    className="p-4 rounded-lg bg-[#F5F6FA] border border-[#C59434]/50 space-y-3"
                  >
                    <label
                      htmlFor={`sq-reply-${item.id}`}
                      className="block text-xs font-semibold text-[#0D1646]"
                    >
                      Resposta privada para {item.studentName}
                    </label>
                    <textarea
                      id={`sq-reply-${item.id}`}
                      rows={3}
                      required
                      minLength={3}
                      maxLength={1500}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={`Escreva sua resposta ao aluno ${item.studentName}...`}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(null);
                          setReplyDraft('');
                        }}
                        className="px-3.5 py-1.5 text-xs font-medium text-[#475569] bg-white border border-slate-300 rounded-lg cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingReply}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        {savingReply ? 'Enviando...' : 'Enviar Resposta'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openReplyForm(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg transition-colors cursor-pointer"
                    >
                      <Reply className="w-3.5 h-3.5 text-[#E0B556]" aria-hidden="true" />
                      {item.reply ? 'Editar Resposta' : `Responder a ${item.studentName}`}
                    </button>

                    {isAdmin && (
                      <>
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDeleteQuestion(item.id)}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                            >
                              {deletingId === item.id ? 'Excluindo...' : 'Confirmar'}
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
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Excluir
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
