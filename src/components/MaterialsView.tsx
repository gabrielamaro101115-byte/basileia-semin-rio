import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Globe,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  MaterialType,
  PublicUser,
  StudyMaterial,
  StudyModule,
  StudyModuleItem,
} from '../types';

interface MaterialsViewProps {
  user: PublicUser;
  token: string;
  modules: StudyModuleItem[];
  materials: StudyMaterial[];
  selectedModule: StudyModule | 'Todos';
  onSelectModule: (mod: StudyModule | 'Todos') => void;
  onModulesUpdated: (
    modules: StudyModuleItem[],
    renamed?: { oldName: string; newName: string }
  ) => Promise<void> | void;
  onMaterialCreated: (material: StudyMaterial) => void;
  onMaterialDeleted: (id: string) => void;
  onOpenMaterial: (material: StudyMaterial) => void;
}

export function MaterialsView({
  user,
  token,
  modules,
  materials,
  selectedModule,
  onSelectModule,
  onModulesUpdated,
  onMaterialCreated,
  onMaterialDeleted,
  onOpenMaterial,
}: MaterialsViewProps) {
  const canManage = user.role === 'Professor' || user.role === 'Administrador';

  const [typeFilter, setTypeFilter] = useState<MaterialType | 'Todos'>('Todos');
  const [search, setSearch] = useState('');

  // Professor/Administrador module editor state
  const [showModulesEditor, setShowModulesEditor] = useState(false);
  const [newModuleName, setNewModuleName] = useState('');
  const [addingModule, setAddingModule] = useState(false);
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [editingModuleName, setEditingModuleName] = useState('');
  const [savingModuleId, setSavingModuleId] = useState<string | null>(null);
  const [confirmDeleteModuleId, setConfirmDeleteModuleId] = useState<string | null>(null);
  const [deletingModuleId, setDeletingModuleId] = useState<string | null>(null);
  const [moduleError, setModuleError] = useState<string | null>(null);
  const [moduleNotice, setModuleNotice] = useState<string | null>(null);

  // Professor/Administrador publish drawer state
  const [showPublishForm, setShowPublishForm] = useState(false);
  const [title, setTitle] = useState('');
  const [moduleField, setModuleField] = useState<StudyModule>(modules[0]?.name ?? '');
  const [typeField, setTypeField] = useState<MaterialType>('PDF');
  const [description, setDescription] = useState('');
  const [urlField, setUrlField] = useState('');
  const [durationOrPages, setDurationOrPages] = useState('');
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Professor/Administrador inline delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (modules.length > 0 && !modules.some((m) => m.name === moduleField)) {
      setModuleField(modules[0].name);
    }
  }, [modules, moduleField]);

  const filteredMaterials = materials.filter((item) => {
    if (selectedModule !== 'Todos' && item.module !== selectedModule) return false;
    if (typeFilter !== 'Todos' && item.type !== typeFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function handlePdfFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setPdfBase64(null);
      setPdfFileName(null);
      return;
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setFormError('Selecione um arquivo no formato .pdf válido.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setFormError('O arquivo PDF deve ter no máximo 4 MB.');
      return;
    }
    setFormError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPdfBase64(reader.result);
        setPdfFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await api.createMaterial(token, {
        title,
        module: moduleField,
        type: typeField,
        description,
        url: typeField === 'PDF' && pdfBase64 ? undefined : urlField,
        pdfBase64: typeField === 'PDF' && pdfBase64 ? pdfBase64 : undefined,
        durationOrPages: durationOrPages.trim() || undefined,
      });
      onMaterialCreated(res.material);
      setTitle('');
      setDescription('');
      setUrlField('');
      setDurationOrPages('');
      setPdfBase64(null);
      setPdfFileName(null);
      setShowPublishForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao publicar conteúdo.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!canManage) return;
    setActionError(null);
    setDeletingId(id);
    try {
      await api.deleteMaterial(token, id);
      onMaterialDeleted(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir conteúdo.');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDirectPdfDownload(item: StudyMaterial) {
    try {
      const blobUrl = await api.fetchPdfBlobUrl(token, item.url, true);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${item.title
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 50)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao baixar PDF.');
    }
  }

  async function handleAddModule(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    setModuleError(null);
    setModuleNotice(null);
    setAddingModule(true);
    try {
      const res = await api.createModule(token, newModuleName);
      await onModulesUpdated(res.modules);
      setNewModuleName('');
      setModuleNotice(`Módulo "${res.module.name}" adicionado com sucesso.`);
    } catch (err) {
      setModuleError(err instanceof Error ? err.message : 'Erro ao adicionar módulo.');
    } finally {
      setAddingModule(false);
    }
  }

  async function handleSaveModuleRename(id: string) {
    if (!canManage) return;
    setModuleError(null);
    setModuleNotice(null);
    setSavingModuleId(id);
    try {
      const res = await api.renameModule(token, id, editingModuleName);
      await onModulesUpdated(res.modules, {
        oldName: res.oldName,
        newName: res.module.name,
      });
      setEditingModuleId(null);
      setEditingModuleName('');
      setModuleNotice(
        res.oldName !== res.module.name
          ? `Módulo renomeado para "${res.module.name}" e conteúdos vinculados atualizados.`
          : 'Módulo mantido sem alterações.'
      );
    } catch (err) {
      setModuleError(err instanceof Error ? err.message : 'Erro ao renomear módulo.');
    } finally {
      setSavingModuleId(null);
    }
  }

  async function handleDeleteModule(id: string) {
    if (!canManage) return;
    setModuleError(null);
    setModuleNotice(null);
    setDeletingModuleId(id);
    try {
      const res = await api.deleteModule(token, id);
      await onModulesUpdated(res.modules);
      setConfirmDeleteModuleId(null);
      setModuleNotice('Módulo removido com sucesso.');
    } catch (err) {
      setModuleError(err instanceof Error ? err.message : 'Erro ao remover módulo.');
    } finally {
      setDeletingModuleId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#0D1646]">
            Materiais e Conteúdos
          </h1>
          <p className="text-sm text-[#475569]">
            Apostilas em PDF, videoaulas gravadas e links acadêmicos organizados por módulo.
          </p>
        </div>

        {/* Management buttons ONLY rendered for Professor or Administrador */}
        {canManage && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowModulesEditor((prev) => !prev);
                setShowPublishForm(false);
                setModuleError(null);
                setModuleNotice(null);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0D1646] bg-white hover:bg-slate-50 border border-slate-300 hover:border-[#0D1646] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#C59434]" aria-hidden="true" />
              {showModulesEditor ? 'Fechar Módulos' : 'Editar Módulos'}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPublishForm((prev) => !prev);
                setShowModulesEditor(false);
                setFormError(null);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E0B556]" aria-hidden="true" />
              {showPublishForm ? 'Cancelar Publicação' : 'Publicar Conteúdo'}
            </button>
          </div>
        )}
      </div>

      {/* Professor/Administrador Modules Editor Drawer */}
      {canManage && showModulesEditor && (
        <section
          aria-label="Gerenciamento de módulos de estudo"
          className="bg-white border border-[#C59434]/60 rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
                Editar e Adicionar Módulos
              </h2>
              <p className="text-xs text-[#475569]">
                Adicione novos módulos ou renomeie módulos existentes. Ao renomear, todos os materiais e questões vinculados são atualizados automaticamente.
              </p>
            </div>
            <span className="text-xs font-medium text-[#475569] tabular-nums shrink-0">
              {modules.length} {modules.length === 1 ? 'módulo ativo' : 'módulos ativos'}
            </span>
          </div>

          <form onSubmit={handleAddModule} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <label htmlFor="new-module-name" className="sr-only">
                Nome do novo módulo
              </label>
              <input
                id="new-module-name"
                type="text"
                required
                minLength={3}
                maxLength={80}
                value={newModuleName}
                onChange={(e) => setNewModuleName(e.target.value)}
                placeholder="Ex.: Módulo 5 — Missiologia e Apologética"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>
            <button
              type="submit"
              disabled={addingModule}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-[#E0B556]" aria-hidden="true" />
              {addingModule ? 'Adicionando...' : 'Adicionar Módulo'}
            </button>
          </form>

          {moduleError && (
            <div
              role="alert"
              className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {moduleError}
            </div>
          )}

          {moduleNotice && (
            <div
              role="status"
              className="p-3 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg"
            >
              {moduleNotice}
            </div>
          )}

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {modules.map((mod) => {
              const materialCount = materials.filter((m) => m.module === mod.name).length;
              const isEditing = editingModuleId === mod.id;
              const isConfirmingDelete = confirmDeleteModuleId === mod.id;

              return (
                <div
                  key={mod.id}
                  className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white first:rounded-t-lg last:rounded-b-lg"
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Novo nome para ${mod.name}`}
                        minLength={3}
                        maxLength={80}
                        value={editingModuleName}
                        onChange={(e) => setEditingModuleName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveModuleRename(mod.id);
                          } else if (e.key === 'Escape') {
                            setEditingModuleId(null);
                            setEditingModuleName('');
                          }
                        }}
                        className="flex-1 px-3 py-1.5 text-sm bg-white border border-[#0D1646] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={
                            savingModuleId === mod.id || editingModuleName.trim().length < 3
                          }
                          onClick={() => handleSaveModuleRename(mod.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-[#E0B556]" aria-hidden="true" />
                          {savingModuleId === mod.id ? 'Salvando...' : 'Salvar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModuleId(null);
                            setEditingModuleName('');
                            setModuleError(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0D1646] border border-slate-200 rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-semibold text-[#0D1646] truncate">
                          {mod.name}
                        </div>
                        <div className="text-xs text-[#475569] tabular-nums">
                          {materialCount}{' '}
                          {materialCount === 1 ? 'material vinculado' : 'materiais vinculados'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModuleId(mod.id);
                            setEditingModuleName(mod.name);
                            setConfirmDeleteModuleId(null);
                            setModuleError(null);
                            setModuleNotice(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0D1646] bg-[#F5F6FA] hover:bg-[#E0B556]/25 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#C59434]" aria-hidden="true" />
                          Renomear
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingModuleId === mod.id}
                              onClick={() => handleDeleteModule(mod.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                            >
                              {deletingModuleId === mod.id ? 'Removendo...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteModuleId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-slate-200 rounded-lg cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={modules.length <= 1 || materialCount > 0}
                            title={
                              modules.length <= 1
                                ? 'É necessário manter pelo menos um módulo ativo.'
                                : materialCount > 0
                                  ? 'Módulo em uso por materiais publicados.'
                                  : `Remover ${mod.name}`
                            }
                            onClick={() => {
                              setConfirmDeleteModuleId(mod.id);
                              setModuleError(null);
                            }}
                            aria-label={`Remover ${mod.name}`}
                            className="p-1.5 text-[#475569] hover:text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[#475569] rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Professor/Administrador Publish Form */}
      {canManage && showPublishForm && (
        <section
          aria-label="Formulário de publicação de conteúdo"
          className="bg-white border border-[#C59434]/60 rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="font-display text-2xl font-semibold text-[#0D1646]">
              Publicar Novo Material
            </h2>
            <p className="text-xs text-[#475569]">
              Disponível exclusivamente para docentes e administração. Os conteúdos ficam visíveis imediatamente para todos os alunos.
            </p>
          </div>

          <form onSubmit={handlePublish} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label htmlFor="mat-title" className="block text-sm font-medium text-[#0D1646]">
                Título do material
              </label>
              <input
                id="mat-title"
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Soteriologia Paulina na Carta aos Romanos"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mat-module" className="block text-sm font-medium text-[#0D1646]">
                Módulo / Categoria
              </label>
              <select
                id="mat-module"
                value={moduleField}
                onChange={(e) => setModuleField(e.target.value as StudyModule)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              >
                {modules.map((mod) => (
                  <option key={mod.id} value={mod.name}>
                    {mod.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mat-type" className="block text-sm font-medium text-[#0D1646]">
                Tipo de conteúdo
              </label>
              <select
                id="mat-type"
                value={typeField}
                onChange={(e) => {
                  setTypeField(e.target.value as MaterialType);
                  setFormError(null);
                }}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              >
                <option value="PDF">PDF (Apostila / Texto)</option>
                <option value="Videoaula">Videoaula (Gravada)</option>
                <option value="Link">Link (Referência / Acervo)</option>
              </select>
            </div>

            {typeField === 'PDF' && (
              <div className="md:col-span-2 space-y-2 p-4 rounded-lg bg-[#F5F6FA] border border-slate-200">
                <span className="block text-xs font-semibold text-[#0D1646]">
                  Enviar arquivo PDF do computador (opcional, até 4 MB) ou informar URL abaixo
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0D1646] bg-white border border-slate-300 hover:border-[#0D1646] rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Selecionar arquivo .pdf
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handlePdfFileChange}
                      className="sr-only"
                    />
                  </label>
                  {pdfFileName && (
                    <span className="text-xs text-[#0D1646] font-medium">
                      Arquivo pronto: {pdfFileName}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="mat-url" className="block text-sm font-medium text-[#0D1646]">
                {typeField === 'PDF'
                  ? 'URL do PDF (caso não envie arquivo)'
                  : typeField === 'Videoaula'
                    ? 'URL da Videoaula (YouTube, Vimeo ou MP4)'
                    : 'URL do Link Acadêmico'}
              </label>
              <input
                id="mat-url"
                type="url"
                required={!(typeField === 'PDF' && Boolean(pdfBase64))}
                disabled={typeField === 'PDF' && Boolean(pdfBase64)}
                value={urlField}
                onChange={(e) => setUrlField(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 disabled:bg-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mat-meta" className="block text-sm font-medium text-[#0D1646]">
                Duração ou extensão (opcional)
              </label>
              <input
                id="mat-meta"
                type="text"
                maxLength={50}
                value={durationOrPages}
                onChange={(e) => setDurationOrPages(e.target.value)}
                placeholder={typeField === 'PDF' ? 'Ex.: 16 páginas' : 'Ex.: 38 min'}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label htmlFor="mat-desc" className="block text-sm font-medium text-[#0D1646]">
                Descrição e objetivos do material
              </label>
              <textarea
                id="mat-desc"
                rows={3}
                required
                minLength={5}
                maxLength={800}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva os tópicos abordados e orientações de estudo..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C59434]/50 focus:border-[#0D1646]"
              />
            </div>

            {formError && (
              <div role="alert" className="md:col-span-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {formError}
              </div>
            )}

            <div className="md:col-span-2 flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowPublishForm(false)}
                className="px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0D1646] border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {submitting ? 'Publicando...' : 'Publicar Material'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter & Search Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Module Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectModule('Todos')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedModule === 'Todos'
                  ? 'bg-[#0D1646] text-white'
                  : 'bg-[#F5F6FA] text-[#475569] hover:text-[#0D1646]'
              }`}
            >
              Todos os Módulos
            </button>
            {modules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.name)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedModule === mod.name
                    ? 'bg-[#0D1646] text-white'
                    : 'bg-[#F5F6FA] text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                {mod.name}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar material ou docente..."
              aria-label="Buscar materiais"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F5F6FA] border border-slate-200 rounded-lg text-[#0D1646] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0D1646]"
            />
          </div>
        </div>

        {/* Content Type Segmented Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1 p-1 bg-[#F5F6FA] rounded-lg">
            {(['Todos', 'PDF', 'Videoaula', 'Link'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-[#0D1646] shadow-xs'
                    : 'text-[#475569] hover:text-[#0D1646]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#475569] tabular-nums">
            Exibindo {filteredMaterials.length} de {materials.length} materiais
          </span>
        </div>
      </section>

      {actionError && (
        <div role="alert" className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {actionError}
        </div>
      )}

      {/* Materials Grid */}
      {filteredMaterials.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0D1646]">
            Nenhum material encontrado para os filtros selecionados.
          </p>
          <p className="text-xs text-[#475569]">
            Altere o módulo, o tipo de conteúdo ou limpe o campo de busca.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredMaterials.map((item) => {
            const isInternalPdf = item.type === 'PDF' && item.url.startsWith('/api/materials/');
            const TypeIcon =
              item.type === 'PDF' ? FileText : item.type === 'Videoaula' ? PlayCircle : Globe;

            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  {/* Unboxed Metadata Line (Zero-Pill) */}
                  <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                    <div className="flex items-center gap-2 min-w-0">
                      <TypeIcon className="w-3.5 h-3.5 text-[#C59434] shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-[#0D1646] shrink-0">{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.module}</span>
                    </div>
                    <span className="shrink-0 tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString('pt-BR')}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-semibold text-[#0D1646] leading-snug">
                    {item.title}
                  </h3>

                  <p className="text-sm text-[#475569] leading-relaxed">{item.description}</p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#475569]">
                    <span>{item.authorName}</span>
                    {item.durationOrPages && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{item.durationOrPages}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {isInternalPdf && (
                      <button
                        type="button"
                        onClick={() => handleDirectPdfDownload(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0D1646] bg-[#F5F6FA] hover:bg-[#E0B556]/25 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Baixar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenMaterial(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {item.type === 'PDF'
                        ? 'Abrir PDF'
                        : item.type === 'Videoaula'
                          ? 'Assistir Aula'
                          : 'Abrir Link'}
                      <ExternalLink className="w-3 h-3 text-[#E0B556]" aria-hidden="true" />
                    </button>

                    {/* Delete control strictly available ONLY to Professor or Administrador */}
                    {canManage && (
                      <>
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDelete(item.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {deletingId === item.id ? 'Excluindo...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0D1646] border border-slate-200 rounded-lg cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Excluir ${item.title}`}
                            className="p-1.5 text-[#475569] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
