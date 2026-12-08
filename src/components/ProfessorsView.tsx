import React, { useState } from 'react';
import { Award, GraduationCap, KeyRound, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type { ProfessorProfile, PublicUser } from '../types';

interface ProfessorsViewProps {
  user: PublicUser;
  token: string;
  professors: ProfessorProfile[];
  onProfessorsUpdated: (professors: ProfessorProfile[]) => void;
}

export function ProfessorsView({
  user,
  token,
  professors,
  onProfessorsUpdated,
}: ProfessorsViewProps) {
  const isProfessor = user.role === 'Professor';
  const isAdmin = user.role === 'Administrador';
  const [search, setSearch] = useState('');

  // Add formation form state (Professor only)
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [institution, setInstitution] = useState('');
  const [year, setYear] = useState('');
  const [details, setDetails] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation with password (Professor only, own formations)
  const [deletingTargetId, setDeletingTargetId] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Admin inline delete confirmation (no professor password needed)
  const [adminDeleteKey, setAdminDeleteKey] = useState<string | null>(null);

  const filteredProfessors = professors.filter((prof) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    if (prof.name.toLowerCase().includes(q)) return true;
    return prof.formations.some(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.institution.toLowerCase().includes(q) ||
        (f.details && f.details.toLowerCase().includes(q))
    );
  });

  async function handleAddFormation(e: React.FormEvent) {
    e.preventDefault();
    if (!isProfessor) return;
    setFormError(null);
    setSaving(true);
    try {
      const res = await api.addProfessorFormation(token, {
        title,
        institution,
        year,
        details: details.trim() || undefined,
        password,
      });
      onProfessorsUpdated(res.professors);
      setTitle('');
      setInstitution('');
      setYear('');
      setDetails('');
      setPassword('');
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível salvar a formação.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFormation(e: React.FormEvent, formationId: string) {
    e.preventDefault();
    if (!isProfessor) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await api.deleteProfessorFormation(token, formationId, deletePassword);
      onProfessorsUpdated(res.professors);
      setDeletingTargetId(null);
      setDeletePassword('');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Erro ao excluir formação.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleAdminDeleteFormation(profId: string, formationId: string) {
    if (!isAdmin) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await api.adminDeleteProfessorFormation(token, profId, formationId);
      onProfessorsUpdated(res.professors);
      setAdminDeleteKey(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Erro ao remover formação.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
            Corpo Docente e Formações
          </h1>
          <p className="text-sm text-[#475569]">
            {isProfessor
              ? 'Consulte as formações do corpo docente e registre suas titulações confirmando sua senha de cadastro.'
              : 'Conheça os professores do seminário e suas formações acadêmicas e teológicas.'}
          </p>
        </div>

        {isProfessor && (
          <button
            type="button"
            onClick={() => {
              setShowForm((prev) => !prev);
              setFormError(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E0B556]" aria-hidden="true" />
            {showForm ? 'Cancelar' : 'Adicionar Minha Formação'}
          </button>
        )}
      </div>

      {/* Professor-Only Add Formation Form (Requires Registration Password) */}
      {isProfessor && showForm && (
        <section
          aria-label="Cadastrar formação acadêmica"
          className="bg-white border border-[#C59434]/60 rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3 space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
              Registrar Formação Acadêmica
            </h2>
            <p className="text-xs text-[#475569]">
              Informe os dados da sua titulação e confirme com a senha utilizada no seu cadastro.
            </p>
          </div>

          <form onSubmit={handleAddFormation} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="frm-title" className="block text-sm font-medium text-[#0D1646]">
                Formação / Titulação
              </label>
              <input
                id="frm-title"
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Mestrado em Teologia Sistemática"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="frm-inst" className="block text-sm font-medium text-[#0D1646]">
                Instituição de Ensino
              </label>
              <input
                id="frm-inst"
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Ex.: Seminário Teológico Basileia"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="frm-year" className="block text-sm font-medium text-[#0D1646]">
                Ano de Conclusão / Período
              </label>
              <input
                id="frm-year"
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="Ex.: 2022 ou Em andamento"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="frm-password"
                className="flex items-center gap-1.5 text-sm font-medium text-[#0D1646]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#C59434]" aria-hidden="true" />
                Sua senha de cadastro (obrigatória)
              </label>
              <input
                id="frm-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite sua senha para confirmar"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label htmlFor="frm-details" className="block text-sm font-medium text-[#0D1646]">
                Área de pesquisa ou observações (opcional)
              </label>
              <textarea
                id="frm-details"
                rows={2}
                maxLength={400}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Ex.: Ênfase em Exegese do Novo Testamento e Hermenêutica Bíblica."
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="md:col-span-2 p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
              >
                {formError}
              </div>
            )}

            <div className="md:col-span-2 flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-medium text-[#475569] border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {saving ? 'Verificando e salvando...' : 'Salvar Formação'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs text-[#475569] tabular-nums">
          {filteredProfessors.length}{' '}
          {filteredProfessors.length === 1 ? 'professor cadastrado' : 'professores cadastrados'}
        </span>
        <div className="relative w-full sm:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar professor ou formação..."
            aria-label="Buscar professores"
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F5F6FA] border border-slate-200 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0D1646]"
          />
        </div>
      </div>

      {/* Professors Directory */}
      {filteredProfessors.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0D1646]">
            {professors.length === 0
              ? 'Nenhum professor cadastrado ainda.'
              : 'Nenhum professor encontrado para esta busca.'}
          </p>
          <p className="text-xs text-[#475569]">
            {professors.length === 0
              ? 'Assim que os docentes se cadastrarem e adicionarem suas formações, elas aparecerão aqui.'
              : 'Tente outro termo de pesquisa.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredProfessors.map((prof) => {
            const isOwnProfile = isProfessor && prof.id === user.id;
            return (
              <article
                key={prof.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-lg bg-[#0D1646]/5 flex items-center justify-center text-[#0D1646] shrink-0">
                      <GraduationCap className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
                        {prof.name}
                        {isOwnProfile && (
                          <span className="ml-2 text-xs font-sans font-normal text-[#C59434]">
                            (Você)
                          </span>
                        )}
                      </h2>
                      <div className="text-xs text-[#475569] tabular-nums">
                        Professor · {prof.formations.length}{' '}
                        {prof.formations.length === 1
                          ? 'formação registrada'
                          : 'formações registradas'}
                      </div>
                    </div>
                  </div>
                </div>

                {prof.formations.length === 0 ? (
                  <p className="text-xs text-[#475569] py-2">
                    Este docente ainda não adicionou formações acadêmicas ao perfil.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {prof.formations.map((frm) => (
                      <li key={frm.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Award className="w-3.5 h-3.5 text-[#C59434] shrink-0" aria-hidden="true" />
                              <span className="text-sm font-semibold text-[#0D1646]">
                                {frm.title}
                              </span>
                            </div>
                            <div className="text-xs text-[#475569]">
                              <span>{frm.institution}</span>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="tabular-nums">{frm.year}</span>
                            </div>
                          </div>

                          {isOwnProfile && deletingTargetId !== frm.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingTargetId(frm.id);
                                setDeletePassword('');
                                setDeleteError(null);
                              }}
                              aria-label={`Remover ${frm.title}`}
                              className="p-1.5 text-[#475569] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}

                          {isAdmin && !isOwnProfile && adminDeleteKey !== `${prof.id}:${frm.id}` && (
                            <button
                              type="button"
                              onClick={() => {
                                setAdminDeleteKey(`${prof.id}:${frm.id}`);
                                setDeleteError(null);
                              }}
                              aria-label={`Remover ${frm.title} como administrador`}
                              className="p-1.5 text-[#475569] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        {frm.details && (
                          <p className="text-xs text-[#475569] leading-relaxed pl-5">
                            {frm.details}
                          </p>
                        )}

                        {isAdmin && !isOwnProfile && adminDeleteKey === `${prof.id}:${frm.id}` && (
                          <div className="mt-2 p-3 rounded-lg bg-[#F5F6FA] border border-red-200 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-medium text-[#0D1646]">
                                Remover esta formação como Administrador?
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={deleting}
                                  onClick={() => handleAdminDeleteFormation(prof.id, frm.id)}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                                >
                                  {deleting ? 'Removendo...' : 'Confirmar'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdminDeleteKey(null);
                                    setDeleteError(null);
                                  }}
                                  className="px-3 py-1.5 text-xs font-medium text-[#475569] border border-slate-200 bg-white rounded-md cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                            {deleteError && (
                              <p role="alert" className="text-xs text-red-700 font-medium">
                                {deleteError}
                              </p>
                            )}
                          </div>
                        )}

                        {isOwnProfile && deletingTargetId === frm.id && (
                          <form
                            onSubmit={(e) => handleDeleteFormation(e, frm.id)}
                            className="mt-2 p-3 rounded-lg bg-[#F5F6FA] border border-red-200 space-y-2"
                          >
                            <label
                              htmlFor={`del-pwd-${frm.id}`}
                              className="block text-xs font-medium text-[#0D1646]"
                            >
                              Confirme sua senha de cadastro para remover esta formação:
                            </label>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                id={`del-pwd-${frm.id}`}
                                type="password"
                                required
                                value={deletePassword}
                                onChange={(e) => setDeletePassword(e.target.value)}
                                placeholder="Sua senha"
                                className="flex-1 min-w-[160px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0D1646]"
                              />
                              <button
                                type="submit"
                                disabled={deleting}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                              >
                                {deleting ? 'Removendo...' : 'Confirmar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingTargetId(null);
                                  setDeletePassword('');
                                  setDeleteError(null);
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-[#475569] border border-slate-200 bg-white rounded-md cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                            {deleteError && (
                              <p role="alert" className="text-xs text-red-700 font-medium">
                                {deleteError}
                              </p>
                            )}
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
