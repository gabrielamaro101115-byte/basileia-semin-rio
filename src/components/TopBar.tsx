import { LogOut } from 'lucide-react';
import type { PublicUser } from '../types';

export type NavTab =
  | 'overview'
  | 'materials'
  | 'quiz'
  | 'professors'
  | 'questions'
  | 'community'
  | 'feedback'
  | 'admin';

interface TopBarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  user: PublicUser;
  onLogout: () => void;
}

export function TopBar({ activeTab, onNavigate, user, onLogout }: TopBarProps) {
  const navItems: { id: NavTab; label: string }[] =
    user.role === 'Administrador'
      ? [
          { id: 'overview', label: 'Início' },
          { id: 'materials', label: 'Materiais' },
          { id: 'quiz', label: 'Atividades' },
          { id: 'professors', label: 'Professores' },
          { id: 'questions', label: 'Perguntas' },
          { id: 'community', label: 'Comunidade' },
          { id: 'feedback', label: 'Sugestões' },
          { id: 'admin', label: 'Contas' },
        ]
      : user.role === 'Professor'
        ? [
            { id: 'overview', label: 'Início' },
            { id: 'materials', label: 'Materiais' },
            { id: 'quiz', label: 'Atividades' },
            { id: 'professors', label: 'Professores' },
            { id: 'questions', label: 'Perguntas' },
            { id: 'community', label: 'Comunidade' },
            { id: 'feedback', label: 'Sugestões' },
          ]
        : [
            { id: 'overview', label: 'Início' },
            { id: 'materials', label: 'Materiais' },
            { id: 'quiz', label: 'Atividades' },
            { id: 'professors', label: 'Professores' },
            { id: 'questions', label: 'Perguntas' },
            { id: 'feedback', label: 'Sugestões' },
          ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="font-display text-xl font-bold tracking-wide text-[#0D1646] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C59434] rounded"
        >
          BASILEIA
        </button>

        {/* Zone 2: Concise single-line text nav links */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-4 xl:gap-6"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C59434] ${
                  isActive ? 'text-[#0D1646]' : 'text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#C59434]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary session action + clean unboxed identity */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden xl:flex items-center gap-2 text-xs text-[#475569] whitespace-nowrap">
            <span className="font-medium text-[#0D1646] max-w-[150px] truncate">{user.name}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#C59434] font-semibold">{user.role}</span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C59434]"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sair
          </button>
        </div>
      </div>

      {/* Mobile & tablet compact nav row */}
      <nav
        aria-label="Navegação móvel"
        className="flex lg:hidden items-center justify-around border-t border-slate-100 bg-white px-2 py-1.5 overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'text-[#0D1646] bg-[#F5F6FA] font-semibold' : 'text-[#475569]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
