import React, { useState } from 'react';
import {
  Code2,
  GraduationCap,
  Loader2,
  Lock,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export type ActiveSection =
  | 'inicio'
  | 'turma'
  | 'mapa'
  | 'virus'
  | 'dados'
  | 'trilha'
  | 'prevencao';

interface TopNavProps {
  activeSection: ActiveSection;
  isAuthed: boolean;
  isOwner: boolean;
  isLoggingIn: boolean;
  onChangeSection: (section: ActiveSection) => void;
  onOpenGithubModal: () => void;
  onOpenClassroomModal: () => void;
  onAdminLogin: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: ActiveSection; label: string }[] = [
  { id: 'inicio', label: 'Início' },
  { id: 'turma', label: 'Sala Virtual' },
  { id: 'mapa', label: 'Atlas 3D' },
  { id: 'virus', label: 'Vírus 3D' },
  { id: 'dados', label: 'Bioestatística' },
  { id: 'trilha', label: 'Trilha de Cuidado' },
  { id: 'prevencao', label: 'Prevenção & SUS' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeSection,
  isAuthed,
  isOwner,
  isLoggingIn,
  onChangeSection,
  onOpenGithubModal,
  onOpenClassroomModal,
  onAdminLogin,
  onLogout,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (id: ActiveSection) => {
    onChangeSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#CBD5E1] bg-white">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('inicio')}
          className="font-display text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 transition-colors hover:text-[#0052A3]"
        >
          Atlas Mpox · SUS
        </button>

        {/* Zone 2: Concise single-line navigation links including Sala Virtual */}
        <nav
          className="hidden lg:flex items-center gap-5 xl:gap-6"
          aria-label="Seções principais"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'font-semibold text-[#0052A3]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#0052A3]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Discreet Admin / Login access */}
        <div className="flex items-center gap-2 shrink-0">
          {!isAuthed ? (
            <button
              type="button"
              onClick={onAdminLogin}
              disabled={isLoggingIn}
              title="Entrar como administradora para sincronizar o mural e gerenciar atividades"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] whitespace-nowrap shrink-0 transition-colors hover:border-[#0052A3] hover:text-[#0052A3] disabled:opacity-60"
            >
              {isLoggingIn ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{isLoggingIn ? 'Entrando...' : 'Adm'}</span>
            </button>
          ) : isOwner ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenClassroomModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052A3] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#003E7E]"
              >
                <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Painel Adm</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sair do modo administrativo"
                aria-label="Sair do modo administrativo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#475569] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              title="Desconectar conta Google"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] whitespace-nowrap shrink-0 transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Sair</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-lg border border-[#CBD5E1] text-[#334155] hover:bg-[#F1F5F9]"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileMenuOpen && (
        <div className="border-t border-[#CBD5E1] bg-white px-4 py-3 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Menu móvel">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E6F0FA] font-semibold text-[#0052A3]'
                      : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="font-mono text-xs text-[#0052A3]">Ativo</span>
                  )}
                </button>
              );
            })}

            <div className="mt-2 border-t border-[#E2E8F0] pt-2.5 flex flex-col gap-1.5">
              {!isAuthed ? (
                <button
                  type="button"
                  disabled={isLoggingIn}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onAdminLogin();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm font-medium text-[#334155] hover:border-[#0052A3] hover:text-[#0052A3] disabled:opacity-60"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{isLoggingIn ? 'Entrando...' : 'Acesso Adm (Google Classroom)'}</span>
                </button>
              ) : isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenClassroomModal();
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0052A3] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#003E7E]"
                  >
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />
                    <span>Painel Adm (Gerenciar Classroom)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#DC2626]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sair do modo Adm</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#DC2626]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sair da conta Google</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenGithubModal();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0052A3] hover:bg-[#F1F5F9]"
              >
                <Code2 className="h-4 w-4" aria-hidden="true" />
                <span>Ver Código e Scripts no GitHub</span>
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
