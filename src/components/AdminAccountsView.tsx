import { useState } from 'react';
import { Mail, Search, ShieldCheck, Trash2, UserCheck, Users } from 'lucide-react';
import { api } from '../api/client';
import type { AdminAccountEntry, PublicUser, UserRole } from '../types';

interface AdminAccountsViewProps {
  currentUser: PublicUser;
  token: string;
  accounts: AdminAccountEntry[];
  onAccountsUpdated: (accounts: AdminAccountEntry[]) => void;
  onAccountDeletedSideEffects: () => Promise<void>;
}

export function AdminAccountsView({
  currentUser,
  token,
  accounts,
  onAccountsUpdated,
  onAccountDeletedSideEffects,
}: AdminAccountsViewProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'Todos'>('Todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const alunoCount = accounts.filter((a) => a.role === 'Aluno').length;
  const professorCount = accounts.filter((a) => a.role === 'Professor').length;
  const adminCount = accounts.filter((a) => a.role === 'Administrador').length;
  const onlineCount = accounts.filter((a) => a.status === 'Online').length;

  const filteredAccounts = accounts.filter((acc) => {
    if (roleFilter !== 'Todos' && acc.role !== roleFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.currentActivity.toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function handleDeleteUser(id: string) {
    setError(null);
    setDeletingId(id);
    try {
      const res = await api.deleteAdminUser(token, id);
      onAccountsUpdated(res.users);
      setConfirmDeleteId(null);
      await onAccountDeletedSideEffects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir conta.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
          Gestão de Contas
        </h1>
        <p className="text-sm text-[#475569]">
          Administração completa dos usuários cadastrados no seminário, com permissão para revogar acesso e excluir contas.
        </p>
      </div>

      {/* Summary Strip */}
      <section aria-label="Resumo de contas" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <span className="text-xs text-[#475569]">Total de Contas</span>
            <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums mt-0.5">
              {accounts.length}
            </div>
          </div>
          <Users className="w-5 h-5 text-[#C59434]" aria-hidden="true" />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <span className="text-xs text-[#475569]">Alunos</span>
            <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums mt-0.5">
              {alunoCount}
            </div>
          </div>
          <UserCheck className="w-5 h-5 text-[#0D1646]" aria-hidden="true" />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <span className="text-xs text-[#475569]">Professores</span>
            <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums mt-0.5">
              {professorCount}
            </div>
          </div>
          <ShieldCheck className="w-5 h-5 text-[#C59434]" aria-hidden="true" />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <span className="text-xs text-[#475569]">Online Agora</span>
            <div className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-0.5">
              {onlineCount}
              <span className="text-xs font-sans font-normal text-[#475569] ml-1.5">
                ({adminCount} admin)
              </span>
            </div>
          </div>
          <Mail className="w-5 h-5 text-emerald-700" aria-hidden="true" />
        </div>
      </section>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5F6FA] rounded-lg">
          {(['Todos', 'Aluno', 'Professor', 'Administrador'] as const).map((r) => (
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

        <div className="relative w-full sm:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou e-mail..."
            aria-label="Buscar contas"
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F5F6FA] border border-slate-200 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0D1646]"
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {/* Accounts Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredAccounts.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569]">
            Nenhuma conta encontrada para os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F5F6FA] text-xs font-semibold text-[#475569]">
                  <th className="py-3.5 px-6">Nome Completo</th>
                  <th className="py-3.5 px-4">Gmail / E-mail</th>
                  <th className="py-3.5 px-4">Perfil</th>
                  <th className="py-3.5 px-4">Atividade Atual</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Formações</th>
                  <th className="py-3.5 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAccounts.map((acc) => {
                  const isSelf = acc.id === currentUser.id;
                  const isOnline = acc.status === 'Online';

                  return (
                    <tr key={acc.id} className="hover:bg-[#F5F6FA]/50 transition-colors">
                      <td className="py-4 px-6">
                        <div className="font-medium text-[#0D1646]">
                          {acc.name}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-[#C59434]">
                              (Sessão atual)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#475569] tabular-nums">
                          Cadastro em {new Date(acc.createdAt).toLocaleDateString('pt-BR')}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#475569] font-mono">
                        {acc.email}
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            acc.role === 'Administrador'
                              ? 'text-[#C59434]'
                              : acc.role === 'Professor'
                                ? 'text-[#0D1646]'
                                : 'text-[#475569]'
                          }`}
                        >
                          {acc.role}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#475569] max-w-[220px] truncate">
                        {acc.currentActivity}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 text-xs font-medium">
                          <span
                            aria-hidden="true"
                            className={`w-2 h-2 rounded-full ${
                              isOnline ? 'bg-emerald-600' : 'bg-slate-300'
                            }`}
                          />
                          <span className={isOnline ? 'text-emerald-700' : 'text-[#475569]'}>
                            {acc.status}
                          </span>
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#475569] text-right font-mono tabular-nums">
                        {acc.role === 'Professor' ? acc.formationsCount : '—'}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        {isSelf ? (
                          <span className="text-xs text-[#475569]">Conta ativa</span>
                        ) : confirmDeleteId === acc.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === acc.id}
                              onClick={() => handleDeleteUser(acc.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                            >
                              {deletingId === acc.id ? 'Excluindo...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-slate-200 bg-white rounded-lg cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(acc.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Excluir Conta
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
