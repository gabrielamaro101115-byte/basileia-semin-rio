import React, { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, KeyRound, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import type { PublicUser } from '../types';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: PublicUser) => void;
}

const LOGO_URL = '/assets/aistudio/Gemini_Generated_Image_hayjcyhayjcyhayj_2d022846.jpg';

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'admin'>('register');
  const [role, setRole] = useState<'Aluno' | 'Professor'>('Aluno');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [approvalCode, setApprovalCode] = useState('');

  // Admin 5-factor credentials state
  const [adminName, setAdminName] = useState('');
  const [adminGmail, setAdminGmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminKeyword, setAdminKeyword] = useState('');
  const [adminRecognitionCode, setAdminRecognitionCode] = useState('');
  const [adminStatus, setAdminStatus] = useState<{
    hasAdminAccount: boolean;
    secretsConfigured: boolean;
  } | null>(null);

  // Professor approval code bootstrap state
  const [professorCodeConfigured, setProfessorCodeConfigured] = useState<boolean | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [settingUpCode, setSettingUpCode] = useState(false);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    api
      .getProfessorCodeStatus()
      .then((res) => setProfessorCodeConfigured(res.configured))
      .catch(() => setProfessorCodeConfigured(true));

    api
      .getAdminStatus()
      .then((res) => setAdminStatus(res))
      .catch(() => setAdminStatus({ hasAdminAccount: true, secretsConfigured: true }));
  }, []);

  async function handleClaimProfessorCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSetupMessage(null);
    if (setupCode.trim().length < 4) {
      setError('O código de aprovação deve ter pelo menos 4 caracteres.');
      return;
    }
    if (setupCode !== setupConfirm) {
      setError('Os códigos digitados não coincidem.');
      return;
    }
    setSettingUpCode(true);
    try {
      await api.setupProfessorCode(setupCode.trim());
      setProfessorCodeConfigured(true);
      setApprovalCode(setupCode.trim());
      setSetupCode('');
      setSetupConfirm('');
      setSetupMessage('Código de aprovação salvo com segurança. Conclua seu cadastro abaixo.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao configurar código de aprovação.');
    } finally {
      setSettingUpCode(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await api.register({
          name,
          email,
          password,
          role,
          approvalCode: role === 'Professor' ? approvalCode : undefined,
        });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await api.login({ email, password });
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao autenticar.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = {
        name: adminName,
        email: adminGmail,
        password: adminPassword,
        keyword: adminKeyword,
        recognitionCode: adminRecognitionCode,
      };
      const res =
        adminStatus && !adminStatus.hasAdminAccount
          ? await api.setupAdmin(payload)
          : await api.loginAdmin(payload);
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao autenticar administrador.');
    } finally {
      setLoading(false);
    }
  }

  const needsFirstRunCodeSetup =
    mode === 'register' && role === 'Professor' && professorCodeConfigured === false;
  const isFirstRunAdminSetup = adminStatus !== null && !adminStatus.hasAdminAccount;

  return (
    <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-6xl bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-sm">
        {/* Left Institutional Showcase Panel */}
        <section className="lg:col-span-6 bg-[#0D1646] text-white p-8 md:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="bg-white rounded-xl p-4 border border-[#C59434]/40 flex items-center justify-center">
              {!logoError ? (
                <img
                  src={LOGO_URL}
                  alt="Logotipo Basileia Seminário Teológico"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-64 h-64 sm:w-80 sm:h-80 object-contain"
                />
              ) : (
                <div className="w-64 h-64 sm:w-80 sm:h-80 flex flex-col items-center justify-center text-center text-[#0D1646]">
                  <BookOpen className="w-12 h-12 text-[#C59434] mb-2" />
                  <span className="font-display text-3xl font-bold tracking-wide">BASILEIA</span>
                  <span className="text-sm text-[#475569]">Seminário Teológico</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-white [text-wrap:balance]">
                Basileia — Seminário Teológico
              </h1>
              <p className="text-[#E0B556] font-display italic text-xl">
                “Pela Palavra. Para o Reino.”
              </p>
            </div>

            <p className="text-sm text-slate-200/90 leading-relaxed">
              Ambiente acadêmico dedicado à formação bíblica, teológica e ministerial. Acesse apostilas em PDF, videoaulas por módulo, atividades avaliativas e o corpo docente do seminário.
            </p>
          </div>

          <div className="pt-6 border-t border-white/15 space-y-3 text-xs text-slate-200">
            <div className="flex items-start gap-2.5">
              <GraduationCap className="w-4 h-4 text-[#E0B556] shrink-0 mt-0.5" />
              <span>
                <strong className="text-white font-semibold">Perfil Aluno:</strong> acesso a módulos, download de PDFs, videoaulas, atividades e formações dos professores.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#E0B556] shrink-0 mt-0.5" />
              <span>
                <strong className="text-white font-semibold">Perfil Professor:</strong> exige código de aprovação da coordenação para publicar e gerenciar conteúdos e atividades.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#E0B556] shrink-0 mt-0.5" />
              <span>
                <strong className="text-white font-semibold">Administrador:</strong> controle total do portal e gestão de contas mediante validação em 5 fatores.
              </span>
            </div>
          </div>
        </section>

        {/* Right Authentication Form Panel */}
        <section className="lg:col-span-6 p-8 md:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-3xl font-semibold text-[#0D1646]">
                {mode === 'register'
                  ? 'Cadastro Acadêmico'
                  : mode === 'admin'
                    ? isFirstRunAdminSetup
                      ? 'Configurar Administrador'
                      : 'Acesso Administrativo'
                    : 'Acesso ao Portal'}
              </h2>
              <p className="text-sm text-[#475569]">
                {mode === 'register'
                  ? 'Crie sua conta selecionando seu perfil de Aluno ou Professor.'
                  : mode === 'admin'
                    ? 'Autenticação restrita com nome completo, Gmail, senha, palavra-chave e código de reconhecimento.'
                    : 'Entre com seu e-mail e senha cadastrados no seminário.'}
              </p>
            </div>

            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Modo de acesso"
              className="grid grid-cols-3 p-1 bg-[#F5F6FA] border border-slate-200 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setSetupMessage(null);
                }}
                className={`py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#0D1646] shadow-xs border border-slate-200/80'
                    : 'text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#0D1646] shadow-xs border border-slate-200/80'
                    : 'text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                Criar Conta
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'admin'}
                onClick={() => {
                  setMode('admin');
                  setError(null);
                  setSetupMessage(null);
                }}
                className={`py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'admin'
                    ? 'bg-[#0D1646] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                Administrador
              </button>
            </div>

            {mode === 'admin' ? (
              <form onSubmit={handleAdminSubmit} className="space-y-3.5">
                {isFirstRunAdminSetup && (
                  <div className="p-3.5 rounded-lg bg-[#F5F6FA] border border-[#C59434]/60 text-xs text-[#475569] leading-relaxed">
                    <strong className="text-[#0D1646] block mb-1">
                      Primeiro Acesso do Administrador
                    </strong>
                    {adminStatus?.secretsConfigured
                      ? 'Informe o nome completo, Gmail e senha desejados juntamente com a palavra-chave e o código de reconhecimento configurados no servidor.'
                      : 'Defina abaixo os 5 dados de acesso permanente do Administrador. Guarde a senha, a palavra-chave e o código de reconhecimento em local seguro.'}
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="adm-name" className="block text-xs font-semibold text-[#0D1646]">
                    Nome completo
                  </label>
                  <input
                    id="adm-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Nome completo do administrador"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="adm-gmail" className="block text-xs font-semibold text-[#0D1646]">
                    Gmail (@gmail.com)
                  </label>
                  <input
                    id="adm-gmail"
                    type="email"
                    required
                    maxLength={120}
                    value={adminGmail}
                    onChange={(e) => setAdminGmail(e.target.value)}
                    placeholder="seu.nome@gmail.com"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="adm-password" className="block text-xs font-semibold text-[#0D1646]">
                    Senha
                  </label>
                  <input
                    id="adm-password"
                    type="password"
                    required
                    minLength={6}
                    maxLength={100}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#F5F6FA] border border-[#C59434]/45">
                  <div className="space-y-1">
                    <label
                      htmlFor="adm-keyword"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[#0D1646]"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#C59434]" aria-hidden="true" />
                      Palavra-chave
                    </label>
                    <input
                      id="adm-keyword"
                      type="password"
                      required
                      minLength={4}
                      maxLength={80}
                      value={adminKeyword}
                      onChange={(e) => setAdminKeyword(e.target.value)}
                      placeholder="Palavra-chave"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="adm-rec-code"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[#0D1646]"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#C59434]" aria-hidden="true" />
                      Código de reconhecimento
                    </label>
                    <input
                      id="adm-rec-code"
                      type="password"
                      required
                      minLength={4}
                      maxLength={80}
                      value={adminRecognitionCode}
                      onChange={(e) => setAdminRecognitionCode(e.target.value)}
                      placeholder="Código secreto"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59434] cursor-pointer"
                >
                  {loading
                    ? 'Verificando credenciais...'
                    : isFirstRunAdminSetup
                      ? 'Cadastrar e Entrar como Administrador'
                      : 'Entrar como Administrador'}
                </button>
              </form>
            ) : (
              <>
                {mode === 'register' && (
                  <div className="space-y-2">
                    <span className="block text-sm font-medium text-[#0D1646]">
                      Perfil de acesso
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setRole('Aluno');
                          setError(null);
                        }}
                        className={`p-3.5 text-left rounded-lg border transition-colors cursor-pointer ${
                          role === 'Aluno'
                            ? 'border-[#0D1646] bg-[#0D1646]/5'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#0D1646]">Aluno</span>
                          <GraduationCap
                            className={`w-4 h-4 ${
                              role === 'Aluno' ? 'text-[#C59434]' : 'text-slate-400'
                            }`}
                          />
                        </div>
                        <p className="mt-1 text-xs text-[#475569] leading-snug">
                          Estudar módulos, baixar PDFs e responder atividades.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRole('Professor');
                          setError(null);
                        }}
                        className={`p-3.5 text-left rounded-lg border transition-colors cursor-pointer ${
                          role === 'Professor'
                            ? 'border-[#0D1646] bg-[#0D1646]/5'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#0D1646]">Professor</span>
                          <ShieldCheck
                            className={`w-4 h-4 ${
                              role === 'Professor' ? 'text-[#C59434]' : 'text-slate-400'
                            }`}
                          />
                        </div>
                        <p className="mt-1 text-xs text-[#475569] leading-snug">
                          Requer código de aprovação para publicar e gerenciar.
                        </p>
                      </button>
                    </div>
                  </div>
                )}

                {/* First-run one-time setup for Professor Approval Code */}
                {needsFirstRunCodeSetup ? (
                  <form
                    onSubmit={handleClaimProfessorCode}
                    className="p-5 rounded-xl bg-[#F5F6FA] border border-[#C59434]/60 space-y-4"
                  >
                    <div className="flex items-start gap-2.5">
                      <KeyRound className="w-4 h-4 text-[#C59434] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-[#0D1646]">
                          Definir Código Secreto de Aprovação Docente
                        </h3>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          Como esta é a primeira configuração, defina um código secreto que somente você saberá. Ele será exigido sempre que alguém tentar cadastrar um perfil Professor.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="setup-code" className="block text-xs font-medium text-[#0D1646]">
                        Novo código de aprovação
                      </label>
                      <input
                        id="setup-code"
                        type="password"
                        required
                        minLength={4}
                        maxLength={64}
                        value={setupCode}
                        onChange={(e) => setSetupCode(e.target.value)}
                        placeholder="Mínimo de 4 caracteres"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="setup-confirm" className="block text-xs font-medium text-[#0D1646]">
                        Confirmar código de aprovação
                      </label>
                      <input
                        id="setup-confirm"
                        type="password"
                        required
                        minLength={4}
                        maxLength={64}
                        value={setupConfirm}
                        onChange={(e) => setSetupConfirm(e.target.value)}
                        placeholder="Repita o código secreto"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                      />
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={settingUpCode}
                      className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {settingUpCode ? 'Salvando código...' : 'Definir Código e Continuar'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {setupMessage && (
                      <div className="p-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                        {setupMessage}
                      </div>
                    )}

                    {mode === 'register' && (
                      <div className="space-y-1.5">
                        <label htmlFor="auth-name" className="block text-sm font-medium text-[#0D1646]">
                          Nome completo
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Ex.: João Pedro Ferreira"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="auth-email" className="block text-sm font-medium text-[#0D1646]">
                        E-mail acadêmico
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        maxLength={120}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="seu.nome@basileia.edu.br"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="auth-password" className="block text-sm font-medium text-[#0D1646]">
                        Senha
                      </label>
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        maxLength={100}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo de 6 caracteres"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                      />
                    </div>

                    {mode === 'register' && role === 'Professor' && (
                      <div className="space-y-1.5 p-3.5 rounded-lg bg-[#F5F6FA] border border-[#C59434]/40">
                        <label
                          htmlFor="auth-approval-code"
                          className="flex items-center gap-1.5 text-xs font-semibold text-[#0D1646]"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#C59434]" aria-hidden="true" />
                          Código de aprovação de Professor
                        </label>
                        <input
                          id="auth-approval-code"
                          type="password"
                          required
                          maxLength={64}
                          value={approvalCode}
                          onChange={(e) => setApprovalCode(e.target.value)}
                          placeholder="Digite o código secreto da coordenação"
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
                        />
                      </div>
                    )}

                    {error && (
                      <div
                        role="alert"
                        className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-5 text-sm font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59434] cursor-pointer"
                    >
                      {loading
                        ? 'Processando...'
                        : mode === 'register'
                          ? `Cadastrar como ${role}`
                          : 'Entrar no Portal'}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
