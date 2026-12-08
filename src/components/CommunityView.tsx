import { useState } from 'react';
import { CheckCircle2, CircleMinus, Search } from 'lucide-react';
import type { CommunityMember, PublicUser, UserRole } from '../types';

interface CommunityViewProps {
  currentUser: PublicUser;
  members: CommunityMember[];
}

export function CommunityView({ currentUser, members }: CommunityViewProps) {
  const [roleFilter, setRoleFilter] = useState<'Todos' | UserRole>('Todos');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Online' | 'Offline'>('Todos');
  const [search, setSearch] = useState('');

  const onlineCount = members.filter((m) => m.status === 'Online').length;
  const offlineCount = members.length - onlineCount;
  const professorCount = members.filter((m) => m.role === 'Professor').length;
  const studentCount = members.filter((m) => m.role === 'Aluno').length;

  const filtered = members.filter((m) => {
    if (roleFilter !== 'Todos' && m.role !== roleFilter) return false;
    if (statusFilter !== 'Todos' && m.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        m.name.toLowerCase().includes(q) || m.currentActivity.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
          Comunidade e Presença
        </h1>
        <p className="text-sm text-[#475569]">
          Acompanhe docentes e alunos ativos, suas atividades atuais de estudo e status de presença.
        </p>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Total de Membros</span>
          <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums">
            {members.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Online Agora</span>
          <div className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
            {onlineCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Professores</span>
          <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums">
            {professorCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-[#475569]">Alunos</span>
          <div className="text-2xl font-semibold text-[#0D1646] font-mono tabular-nums">
            {studentCount}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F5F6FA] rounded-lg">
            {(['Todos', 'Professor', 'Aluno'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roleFilter === r
                    ? 'bg-white text-[#0D1646] shadow-xs'
                    : 'text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                {r === 'Todos' ? 'Todos os Perfis' : r === 'Professor' ? 'Professores' : 'Alunos'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F5F6FA] rounded-lg">
            {(['Todos', 'Online', 'Offline'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === s
                    ? 'bg-white text-[#0D1646] shadow-xs'
                    : 'text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                {s === 'Todos'
                  ? `Todos (${members.length})`
                  : s === 'Online'
                    ? `Online (${onlineCount})`
                    : `Offline (${offlineCount})`}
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
            placeholder="Filtrar por nome ou atividade..."
            aria-label="Filtrar membros"
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F5F6FA] border border-slate-200 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0D1646]"
          />
        </div>
      </div>

      {/* Members Attendance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569]">
            Nenhum membro encontrado com os filtros aplicados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F5F6FA] text-xs font-semibold text-[#475569]">
                  <th className="py-3.5 px-6">Nome</th>
                  <th className="py-3.5 px-4">Perfil</th>
                  <th className="py-3.5 px-4">Atividade Atual</th>
                  <th className="py-3.5 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((member) => {
                  const isSelf = member.id === currentUser.id;
                  return (
                    <tr key={member.id} className="hover:bg-[#F5F6FA]/50 transition-colors">
                      <td className="py-3.5 px-6 font-medium text-[#0D1646]">
                        {member.name}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-[#C59434]">
                            (Você)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-[#475569]">
                        <span
                          className={
                            member.role === 'Professor'
                              ? 'text-[#0D1646] font-semibold'
                              : 'text-[#475569]'
                          }
                        >
                          {member.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#475569]">
                        {member.currentActivity}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {member.status === 'Online' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Online
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                            <CircleMinus className="w-3.5 h-3.5" aria-hidden="true" />
                            Offline
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
