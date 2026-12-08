import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  Reply,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import type { FeedbackCategory, FeedbackEntry, PublicUser } from '../types';

interface FeedbackViewProps {
  user: PublicUser;
  token: string;
  feedbackItems: FeedbackEntry[];
  onFeedbackUpdated: (items: FeedbackEntry[]) => void;
}

const CATEGORIES: FeedbackCategory[] = ['Sugestão', 'Melhoria', 'Reclamação'];

export function FeedbackView({
  user,
  token,
  feedbackItems,
  onFeedbackUpdated,
}: FeedbackViewProps) {
  const isAdmin = user.role === 'Administrador';

  // Aluno / Professor submission form state
  const [category, setCategory] = useState<FeedbackCategory>('Sugestão');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Admin filters & reply state
  const [statusFilter, setStatusFilter] = useState<'Todas' | 'Pendentes' | 'Respondidas'>('Todas');
  const [categoryFilter, setCategoryFilter] = useState<FeedbackCategory | 'Todas'>('Todas');
  const [roleFilter, setRoleFilter] = useState<'Todos' | 'Aluno' | 'Professor'>('Todos');
  const [search, setSearch] = useState('');

  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [savingReply, setSavingReply] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleSubmitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (isAdmin) return;
    setFormError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await api.createFeedback(token, {
        category,
        subject,
        message,
      });
      onFeedbackUpdated(res.feedback);
      setSubject('');
      setMessage('');
      setSuccessMsg(
        'Mensagem enviada com sucesso. Somente o Administrador pode visualizar e responder ao seu envio.'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
    } finally {
      setSubmitting(false);
    }
  }

  function openReplyForm(item: FeedbackEntry) {
    setReplyingId(item.id);
    setReplyDraft(item.adminReply ?? '');
    setAdminError(null);
  }

  async function handleSendReply(e: React.FormEvent, id: string) {
    e.preventDefault();
    if (!isAdmin) return;
    setAdminError(null);
    setSavingReply(true);
    try {
      const res = await api.replyToFeedback(token, id, replyDraft);
      onFeedbackUpdated(res.feedback);
      setReplyingId(null);
      setReplyDraft('');
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Erro ao enviar resposta.');
    } finally {
      setSavingReply(false);
    }
  }

  async function handleDeleteFeedback(id: string) {
    if (!isAdmin) return;
    setAdminError(null);
    setDeletingId(id);
    try {
      const res = await api.deleteFeedback(token, id);
      onFeedbackUpdated(res.feedback);
      setConfirmDeleteId(null);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Erro ao excluir registro.');
    } finally {
      setDeletingId(null);
    }
  }

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
            Sugestões e Reclamações
          </h1>
          <p className="text-sm text-[#475569]">
            Envie sugestões, propostas de melhoria ou reclamações diretamente para o Administrador do seminário. Este canal é privado: outros alunos e professores não têm acesso às suas mensagens.
          </p>
        </div>

        {/* Submission Form (Aluno & Professor) */}
        <section
          aria-label="Enviar sugestão, melhoria ou reclamação"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3 flex items-center gap-2.5">
            <MessageSquarePlus className="w-5 h-5 text-[#C59434]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
                Nova Mensagem para a Administração
              </h2>
              <p className="text-xs text-[#475569]">
                Identificação automática: {user.name} ({user.role})
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitFeedback} className="space-y-4">
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-[#0D1646]">Tipo de envio</span>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F5F6FA] border border-slate-200 rounded-lg">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      category === cat
                        ? 'bg-[#0D1646] text-white'
                        : 'text-[#475569] hover:text-[#0D1646]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="fb-subject" className="block text-sm font-medium text-[#0D1646]">
                Assunto
              </label>
              <input
                id="fb-subject"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex.: Sugestão de material complementar ou melhoria no portal"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="fb-message" className="block text-sm font-medium text-[#0D1646]">
                Mensagem
              </label>
              <textarea
                id="fb-message"
                rows={4}
                required
                minLength={5}
                maxLength={1500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Descreva sua sugestão, ponto de melhoria ou reclamação com clareza..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            {formError && (
              <div role="alert" className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg">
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
                {submitting ? 'Enviando...' : 'Enviar para o Administrador'}
              </button>
            </div>
          </form>
        </section>

        {/* User's Own Submissions & Admin Responses */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
              Minhas Mensagens Enviadas
            </h2>
            <span className="text-xs text-[#475569] tabular-nums">
              {feedbackItems.length}{' '}
              {feedbackItems.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>

          {feedbackItems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#0D1646]">
                Você ainda não enviou sugestões, melhorias ou reclamações.
              </p>
              <p className="text-xs text-[#475569]">
                Quando o Administrador responder às suas mensagens, a resposta aparecerá aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {feedbackItems.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0D1646]">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(item.createdAt).toLocaleString('pt-BR')}
                      </span>
                    </div>

                    {item.adminReply ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Respondida pelo Administrador
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#C59434]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Aguardando resposta
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-[#0D1646]">{item.subject}</h3>
                    <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                      {item.message}
                    </p>
                  </div>

                  {item.adminReply && (
                    <div className="p-4 rounded-lg bg-[#F5F6FA] border border-[#C59434]/45 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0D1646]">
                          Resposta da Administração ({item.adminReplyBy ?? 'Administrador'})
                        </span>
                        {item.adminRepliedAt && (
                          <span className="text-[#475569] tabular-nums">
                            {new Date(item.adminRepliedAt).toLocaleString('pt-BR')}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#0D1646] leading-relaxed whitespace-pre-line">
                        {item.adminReply}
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

  // ADMINISTRADOR VIEW: Sees ALL submissions from Alunos & Professores and replies individually
  const pendingCount = feedbackItems.filter((f) => !f.adminReply).length;
  const repliedCount = feedbackItems.filter((f) => Boolean(f.adminReply)).length;
  const studentCount = feedbackItems.filter((f) => f.userRole === 'Aluno').length;
  const professorCount = feedbackItems.filter((f) => f.userRole === 'Professor').length;

  const filteredItems = feedbackItems.filter((item) => {
    if (statusFilter === 'Pendentes' && item.adminReply) return false;
    if (statusFilter === 'Respondidas' && !item.adminReply) return false;
    if (categoryFilter !== 'Todas' && item.category !== categoryFilter) return false;
    if (roleFilter !== 'Todos' && item.userRole !== roleFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        item.userName.toLowerCase().includes(q) ||
        (item.userEmail && item.userEmail.toLowerCase().includes(q)) ||
        item.subject.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
          Sugestões e Reclamações
        </h1>
        <p className="text-sm text-[#475569]">
          Acesso exclusivo do Administrador para visualizar todas as sugestões, melhorias e reclamações enviadas por alunos e professores e responder diretamente a cada remetente.
        </p>
      </div>

      {/* Summary Strip */}
      <section aria-label="Resumo da ouvidoria" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Total Recebidas</span>
          <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums">
            {feedbackItems.length}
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
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Por Perfil</span>
          <div className="text-sm font-semibold text-[#0D1646] tabular-nums pt-1">
            {studentCount} Alunos · {professorCount} Professores
          </div>
        </div>
      </section>

      {/* Filters & Search */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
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

            <div className="flex items-center gap-1 p-1 bg-[#F5F6FA] rounded-lg">
              {(['Todas', 'Sugestão', 'Melhoria', 'Reclamação'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-white text-[#0D1646] shadow-xs'
                      : 'text-[#475569] hover:text-[#0D1646]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F5F6FA] rounded-lg">
              {(['Todos', 'Aluno', 'Professor'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    roleFilter === r
                      ? 'bg-white text-[#0D1646] shadow-xs'
                      : 'text-[#475569] hover:text-[#0D1646]'
                  }`}
                >
                  {r === 'Todos' ? 'Todos os Perfis' : r}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar remetente ou assunto..."
              aria-label="Buscar sugestões e reclamações"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F5F6FA] border border-slate-200 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0D1646]"
            />
          </div>
        </div>
      </section>

      {adminError && (
        <div role="alert" className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {adminError}
        </div>
      )}

      {/* Submissions List */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0D1646]">
            {feedbackItems.length === 0
              ? 'Nenhuma sugestão, melhoria ou reclamação foi enviada ainda.'
              : 'Nenhum registro encontrado para os filtros aplicados.'}
          </p>
          <p className="text-xs text-[#475569]">
            As mensagens enviadas por alunos e professores aparecerão aqui exclusivamente para você responder.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const isReplying = replyingId === item.id;
            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                      <span className="font-semibold text-[#C59434]">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#0D1646]">{item.userName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Perfil {item.userRole}</span>
                      {item.userEmail && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{item.userEmail}</span>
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

                  <div className="flex items-center gap-2 shrink-0">
                    {item.adminReply ? (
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
                  {item.message}
                </p>

                {item.adminReply && !isReplying && (
                  <div className="p-4 rounded-lg bg-[#F5F6FA] border border-slate-200 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0D1646]">
                        Sua resposta para {item.userName} ({item.userRole})
                      </span>
                      {item.adminRepliedAt && (
                        <span className="text-[#475569] tabular-nums">
                          {new Date(item.adminRepliedAt).toLocaleString('pt-BR')}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#0D1646] leading-relaxed whitespace-pre-line">
                      {item.adminReply}
                    </p>
                  </div>
                )}

                {isReplying ? (
                  <form
                    onSubmit={(e) => handleSendReply(e, item.id)}
                    className="p-4 rounded-lg bg-[#F5F6FA] border border-[#C59434]/50 space-y-3"
                  >
                    <label
                      htmlFor={`reply-${item.id}`}
                      className="block text-xs font-semibold text-[#0D1646]"
                    >
                      Resposta exclusiva para {item.userName} ({item.userRole})
                    </label>
                    <textarea
                      id={`reply-${item.id}`}
                      rows={3}
                      required
                      minLength={3}
                      maxLength={1500}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={`Escreva sua resposta ao ${item.userRole.toLowerCase()}...`}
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
                      {item.adminReply
                        ? `Editar Resposta para ${item.userRole}`
                        : `Responder ao ${item.userRole}`}
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDeleteFeedback(item.id)}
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
