import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  BookOpen,
  Search,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
  X,
  Tag,
  FlaskConical,
  Database,
  Plus,
  Trash2,
  FileText,
  Eye,
  FolderKanban,
  Layers,
  Info,
} from 'lucide-react';
import { apiClient } from '../services/api';
import {
  GENERIC_LEL_TEMPLATE,
  JUZGADO_CASE_STUDY_PRESET,
} from '../services/presets';
import {
  DocumentScopeType,
  RagDocumentDetail,
  RagDocumentSummary,
  RagSearchResponse,
} from '../types/api';
import { useProject } from '../context/ProjectContext';

const CATEGORY_BADGE_STYLES: Record<string, string> = {
  Sujeto: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Objeto: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Verbo: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  Estado: 'bg-amber-100 text-amber-800 border-amber-200',
};

const SCOPE_OPTIONS: Array<{
  value: DocumentScopeType;
  label: string;
  hint: string;
  badge: string;
}> = [
  {
    value: 'METODOLOGIA',
    label: 'Metodología / Reglas',
    hint: 'Normas y criterios para auditar escenarios (va a la Base Documental).',
    badge: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  {
    value: 'DOCUMENTACION_GENERAL',
    label: 'Papers / Documentación',
    hint: 'Artículos, PDFs, estándares o notas de investigación (va a la Base Documental).',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    value: 'ESCENARIOS_REF',
    label: 'Escenarios de Referencia',
    hint: 'Ejemplos validados para consulta comparativa (va a la Base Documental).',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    value: 'LEL_DOMINIO',
    label: 'Glosario LEL del Proyecto',
    hint: 'Vocabulario del caso de estudio. Se guarda aparte para cruzarlo con cualquier Base.',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
];

function getScopeLabel(scope: string): { label: string; style: string } {
  const found = SCOPE_OPTIONS.find((s) => s.value === scope);
  if (found) return { label: found.label, style: found.badge };
  return {
    label: scope,
    style: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

function getFormatBadgeStyle(format: string): string {
  switch (format.toLowerCase()) {
    case 'pdf':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'docx':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'txt':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export const RagVectorView: React.FC = () => {
  const {
    activeProject,
    setActiveProject,
    activeKnowledgeBaseId,
    activeKnowledgeBase,
    setActiveKnowledgeBaseId,
    knowledgeBases,
    knownProjects,
    refreshProjects,
    demoActionCounter,
    lastDemoAction,
    triggerLoadJuzgadoDemo,
  } = useProject();

  const [activeSubTab, setActiveSubTab] = useState<'manage' | 'explore'>('manage');

  // KnowledgeBase creation state
  const [showNewKbForm, setShowNewKbForm] = useState(false);
  const [newKbName, setNewKbName] = useState('');
  const [newKbDesc, setNewKbDesc] = useState('');
  const [kbLoading, setKbLoading] = useState(false);
  const [confirmDeleteKbId, setConfirmDeleteKbId] = useState<string | null>(null);

  // Documents list state
  const [docListFilter, setDocListFilter] = useState<'KB' | 'LEL'>('KB');
  const [documents, setDocuments] = useState<RagDocumentSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [confirmDeleteDocId, setConfirmDeleteDocId] = useState<string | null>(null);

  // Chunk Inspector modal state
  const [inspectDoc, setInspectDoc] = useState<RagDocumentDetail | null>(null);
  const [loadingInspect, setLoadingInspect] = useState(false);

  // Guided Upload / Paste state
  const [uploadMode, setUploadMode] = useState<'files' | 'text'>('files');
  const [uploadScope, setUploadScope] = useState<DocumentScopeType>('DOCUMENTACION_GENERAL');
  const [targetLelProject, setTargetLelProject] = useState(activeProject);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [customTitle, setCustomTitle] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // Semantic Explorer state
  const [searchQuery, setSearchQuery] = useState(
    'Sujetos, Objetos, Verbos y Estados del dominio',
  );
  const [scopeFilter, setScopeFilter] = useState<
    'KB_ACTIVE' | 'LEL_ACTIVE' | 'LEL_ALL'
  >('KB_ACTIVE');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searching, setSearching] = useState(false);
  const [searchResponse, setSearchResponse] = useState<RagSearchResponse | null>(null);

  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Keep default LEL target aligned when switching projects outside modal typing
  useEffect(() => {
    setTargetLelProject(activeProject);
  }, [activeProject]);

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const list =
        docListFilter === 'LEL'
          ? await apiClient.listDocuments({ scope: 'LEL_DOMINIO' })
          : activeKnowledgeBaseId
            ? await apiClient.listDocuments({
                knowledgeBaseId: activeKnowledgeBaseId,
              })
            : [];
      setDocuments(list);
    } catch {
      setDocuments([]);
    } finally {
      setLoadingDocs(false);
    }
  }, [docListFilter, activeKnowledgeBaseId]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const runCatalogSearch = async (
    queryText: string,
    scope: 'KB_ACTIVE' | 'LEL_ACTIVE' | 'LEL_ALL',
    projectName: string,
    kbId: string,
  ) => {
    if (!queryText.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await apiClient.searchRag({
        query: queryText.trim(),
        type: scope === 'KB_ACTIVE' ? 'MARCO_TEORICO' : 'LEL',
        knowledgeBaseId: scope === 'KB_ACTIVE' && kbId ? kbId : undefined,
        projectName: scope === 'LEL_ACTIVE' ? projectName : undefined,
        topK: 15,
      });
      setSearchResponse(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al consultar el catálogo vectorial.',
      );
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (activeSubTab !== 'explore') return;
    void runCatalogSearch(
      searchQuery,
      scopeFilter,
      activeProject,
      activeKnowledgeBaseId,
    );
  }, [activeSubTab, activeProject, activeKnowledgeBaseId, scopeFilter]);

  useEffect(() => {
    if (demoActionCounter === 0) return;
    if (lastDemoAction === 'LOAD_JUZGADO') {
      setPastedText(JUZGADO_CASE_STUDY_PRESET.lelMarkdown);
      setTargetLelProject(JUZGADO_CASE_STUDY_PRESET.projectName);
      setScopeFilter('LEL_ACTIVE');
    } else if (lastDemoAction === 'CLEAR_BLANK') {
      setPastedText('');
      setSearchResponse(null);
    }
  }, [demoActionCounter, lastDemoAction]);

  const handleCreateKb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKbName.trim()) return;
    setKbLoading(true);
    setError(null);
    try {
      const created = await apiClient.createCorpus({
        name: newKbName.trim(),
        description: newKbDesc.trim() || undefined,
      });
      setNewKbName('');
      setNewKbDesc('');
      setShowNewKbForm(false);
      setActiveKnowledgeBaseId(created.id);
      await refreshProjects(created.id);
      setDocListFilter('KB');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo crear la base documental.',
      );
    } finally {
      setKbLoading(false);
    }
  };

  const handleDeleteKb = async (id: string) => {
    setError(null);
    try {
      await apiClient.deleteCorpus(id);
      setConfirmDeleteKbId(null);
      await refreshProjects('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar la base documental.',
      );
    }
  };

  const handleDeleteDocument = async (id: string) => {
    setError(null);
    try {
      await apiClient.deleteDocument(id);
      setConfirmDeleteDocId(null);
      await Promise.all([loadDocuments(), refreshProjects()]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar el documento.',
      );
    }
  };

  const handleInspectDocument = async (id: string) => {
    setLoadingInspect(true);
    setError(null);
    try {
      const detail = await apiClient.getDocumentDetail(id);
      setInspectDoc(detail);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los fragmentos del documento.',
      );
    } finally {
      setLoadingInspect(false);
    }
  };

  const handleQueueFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const valid = Array.from(fileList).filter((f) =>
      /\.(md|markdown|txt|pdf|docx)$/i.test(f.name),
    );
    if (valid.length === 0) {
      setError(
        'Formato no admitido. Subí archivos con extensión .md, .txt, .pdf o .docx.',
      );
      return;
    }
    setError(null);
    setQueuedFiles((prev) => [...prev, ...valid].slice(0, 10));
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUploadSuccess(null);

    const isLel = uploadScope === 'LEL_DOMINIO';
    const cleanProject = targetLelProject.trim();

    if (isLel && !cleanProject) {
      setError('Escribí el nombre del Proyecto LEL antes de indexar el glosario.');
      return;
    }

    setUploading(true);
    try {
      if (uploadMode === 'files') {
        if (queuedFiles.length === 0) {
          setError('Arrastrá o seleccioná al menos un archivo (.md, .txt, .pdf o .docx).');
          setUploading(false);
          return;
        }
        const res = await apiClient.uploadDocuments({
          files: queuedFiles,
          scope: uploadScope,
          knowledgeBaseId: isLel ? undefined : activeKnowledgeBaseId || undefined,
          projectName: isLel ? cleanProject : undefined,
          title: queuedFiles.length === 1 && customTitle.trim() ? customTitle.trim() : undefined,
        });
        setUploadSuccess(
          `¡Listo! Se ingirieron ${res.uploadedCount} archivo(s) y se guardaron ${res.totalChunksStored} fragmentos vectorizados.`,
        );
        setQueuedFiles([]);
        setCustomTitle('');
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        if (!pastedText.trim()) {
          setError('Pegá el contenido del documento o glosario LEL antes de indexar.');
          setUploading(false);
          return;
        }
        const resolvedTitle =
          customTitle.trim() ||
          (isLel ? `LEL - ${cleanProject}` : 'Documento pegado');
        const res = await apiClient.ingestTextDocument({
          title: resolvedTitle,
          scope: uploadScope,
          content: pastedText.trim(),
          knowledgeBaseId: isLel ? undefined : activeKnowledgeBaseId || undefined,
          projectName: isLel ? cleanProject : undefined,
          sourceFormat: 'md',
        });
        setUploadSuccess(
          `¡Listo! "${res.title}" quedó indexado con ${res.chunksStored} fragmentos vectorizados.`,
        );
        setPastedText('');
        setCustomTitle('');
      }

      if (isLel) {
        setActiveProject(cleanProject);
        setDocListFilter('LEL');
      } else {
        setDocListFilter('KB');
      }

      await Promise.all([refreshProjects(), loadDocuments()]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al extraer o vectorizar la documentación.',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleReindexDefaultCorpus = async () => {
    setUploading(true);
    setError(null);
    setUploadSuccess(null);
    try {
      const res = await apiClient.ingestCorpus({
        projectName: JUZGADO_CASE_STUDY_PRESET.projectName,
        knowledgeBaseId: activeKnowledgeBaseId || undefined,
      });
      setUploadSuccess(
        `Corpus base cargado: ${res.marcoTeoricoChunksCount} fragmentos teóricos + ${res.lelSymbolsCount} símbolos LEL del Caso Juzgado.`,
      );
      await Promise.all([refreshProjects(), loadDocuments()]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al cargar el Corpus Base oficial.',
      );
    } finally {
      setUploading(false);
    }
  };

  const filteredResults = (searchResponse?.results || []).filter((item) => {
    if (categoryFilter === 'ALL' || scopeFilter === 'KB_ACTIVE') return true;
    const cat = String(item.metadata?.category || '').toLowerCase();
    return cat === categoryFilter.toLowerCase();
  });

  const activeProjectStats = knownProjects.find(
    (p) => p.projectName === activeProject,
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Sub-Tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 border border-cyan-200 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Bases Documentales y Glosarios LEL
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Subí nuevos archivos (<code className="font-mono">.pdf</code>,{' '}
                <code className="font-mono">.docx</code>,{' '}
                <code className="font-mono">.md</code>,{' '}
                <code className="font-mono">.txt</code>) a bases independientes y combinalos libremente con cualquier Proyecto LEL en el Auditor y el Chat RAG.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={handleReindexDefaultCorpus}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Cargar Corpus Base (Hadad + Juzgado)</span>
            </button>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1">
              <button
                type="button"
                onClick={() => setActiveSubTab('manage')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeSubTab === 'manage'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Gestionar e Ingerir</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('explore')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeSubTab === 'explore'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Explorador Semántico</span>
              </button>
            </div>
          </div>
        </div>

        {/* Option 2 Pairing Summary Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
            <Info className="w-3.5 h-3.5 text-indigo-600" />
            Combinación activa:
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200 font-semibold">
            <Database className="w-3 h-3" />
            Base: {activeKnowledgeBase?.name || 'Corpus Base'}
            <span className="font-mono font-normal opacity-80">
              ({activeKnowledgeBase?.embeddingsCount ?? 0} v)
            </span>
          </span>
          <span className="text-slate-400">+</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
            <FolderKanban className="w-3 h-3" />
            LEL: {activeProject}
            <span className="font-mono font-normal opacity-80">
              ({activeProjectStats?.symbolsCount ?? 0} símbolos)
            </span>
          </span>
        </div>
      </div>

      {/* Global Feedback Alerts */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-600 hover:text-rose-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {uploadSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadSuccess(null)}
            className="text-emerald-600 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: MANAGE & INGEST */}
      {activeSubTab === 'manage' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: KnowledgeBases List */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Bases Documentales
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Elegí dónde guardar o qué corpus usar
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewKbForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nueva</span>
                </button>
              </div>

              {showNewKbForm && (
                <form
                  onSubmit={handleCreateKb}
                  className="rounded-xl border border-cyan-200 bg-cyan-50/40 p-3 space-y-2"
                >
                  <input
                    type="text"
                    value={newKbName}
                    onChange={(e) => setNewKbName(e.target.value)}
                    placeholder="Nombre (ej: Papers Investigadora 2026)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-cyan-600"
                    required
                  />
                  <input
                    type="text"
                    value={newKbDesc}
                    onChange={(e) => setNewKbDesc(e.target.value)}
                    placeholder="Descripción opcional..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-cyan-600"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowNewKbForm(false)}
                      className="px-2.5 py-1 rounded-lg text-xs text-slate-600 hover:bg-slate-200"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={kbLoading || !newKbName.trim()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {kbLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Crear Base</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {knowledgeBases.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    No hay bases disponibles todavía (verificá conexión a PostgreSQL).
                  </p>
                ) : (
                  knowledgeBases.map((kb) => {
                    const isSelected = kb.id === activeKnowledgeBase?.id;
                    const confirming = confirmDeleteKbId === kb.id;
                    return (
                      <div
                        key={kb.id}
                        className={`rounded-xl border p-3 transition-all ${
                          isSelected
                            ? 'border-cyan-300 bg-cyan-50/50'
                            : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveKnowledgeBaseId(kb.id);
                              setDocListFilter('KB');
                            }}
                            className="text-left flex-1 min-w-0"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {kb.name}
                              </span>
                              {kb.isDefault && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[9px] font-bold uppercase shrink-0">
                                  Base
                                </span>
                              )}
                            </div>
                            {kb.description && (
                              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                                {kb.description}
                              </p>
                            )}
                            <p className="text-[11px] font-mono text-slate-500 mt-1.5">
                              {kb.documentsCount} docs · {kb.embeddingsCount} vectores
                            </p>
                          </button>

                          {!kb.isDefault && !confirming && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKbId(kb.id)}
                              title="Eliminar esta base"
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {confirming && (
                          <div className="mt-2 pt-2 border-t border-rose-200 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-rose-700 font-medium">
                              ¿Borrar base y sus vectores?
                            </span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKbId(null)}
                                className="px-2 py-0.5 rounded text-[11px] text-slate-600 hover:bg-slate-200"
                              >
                                No
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteKb(kb.id)}
                                className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-semibold"
                              >
                                Sí, borrar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </aside>

          {/* Right Column: Guided Upload Card + Documents Table */}
          <div className="lg:col-span-8 space-y-6">
            {/* Guided Multi-Format Upload Card */}
            <form
              onSubmit={handleUploadSubmit}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Paso 1 · Elegí qué tipo de archivo vas a subir
                  </h3>
                  <p className="text-xs text-slate-500">
                    El sistema adapta automáticamente cómo divide e indexa cada documento.
                  </p>
                </div>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setUploadMode('files')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      uploadMode === 'files'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Subir archivos
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('text')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      uploadMode === 'text'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Pegar texto
                  </button>
                </div>
              </div>

              {/* Role / Scope Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SCOPE_OPTIONS.map((opt) => {
                  const selected = uploadScope === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setUploadScope(opt.value)}
                      className={`text-left rounded-xl border p-3 transition-all ${
                        selected
                          ? 'border-indigo-400 bg-indigo-50/50 ring-1 ring-indigo-300'
                          : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-900 block">
                        {opt.label}
                      </span>
                      <span className="text-[11px] text-slate-500 mt-0.5 block leading-snug">
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Target Destination Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {uploadScope === 'LEL_DOMINIO' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Proyecto LEL destino *
                    </label>
                    <input
                      type="text"
                      value={targetLelProject}
                      onChange={(e) => setTargetLelProject(e.target.value)}
                      placeholder="Ej: Radiomano, Clínica Web..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Base Documental destino
                    </label>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-cyan-600" />
                      <span className="truncate">
                        {activeKnowledgeBase?.name || 'Corpus Base'}
                      </span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Título personalizado (opcional)
                  </label>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Si se deja vacío usa el nombre del archivo"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              {/* Step 2: File Dropzone OR Paste Area */}
              {uploadMode === 'files' ? (
                <div className="space-y-3">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      handleQueueFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                      isDragging
                        ? 'border-indigo-500 bg-indigo-50/50'
                        : 'border-slate-300 hover:border-indigo-400 bg-slate-50/60'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".md,.markdown,.txt,.pdf,.docx"
                      className="hidden"
                      onChange={(e) => handleQueueFiles(e.target.files)}
                    />
                    <Upload className="w-6 h-6 text-indigo-600 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-800">
                      Arrastrá tus archivos aquí o hacé clic para elegirlos
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Admite múltiples archivos: <strong>.pdf</strong>,{' '}
                      <strong>.docx</strong>, <strong>.md</strong> y{' '}
                      <strong>.txt</strong> (máx. 15 MB por archivo)
                    </p>
                  </div>

                  {queuedFiles.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {queuedFiles.map((file, idx) => (
                        <div
                          key={`${file.name}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-800"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span className="font-medium truncate max-w-[180px]">
                            {file.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQueuedFiles((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            className="hover:text-rose-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Contenido en texto o Markdown
                    </label>
                    <div className="flex gap-2">
                      {uploadScope === 'LEL_DOMINIO' && (
                        <>
                          <button
                            type="button"
                            onClick={triggerLoadJuzgadoDemo}
                            className="text-[11px] font-semibold text-indigo-600 hover:underline"
                          >
                            Ejemplo Juzgado
                          </button>
                          <button
                            type="button"
                            onClick={() => setPastedText(GENERIC_LEL_TEMPLATE)}
                            className="text-[11px] font-semibold text-slate-600 hover:underline"
                          >
                            Plantilla LEL
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <textarea
                    rows={6}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder={
                      uploadScope === 'LEL_DOMINIO'
                        ? 'Pegá acá los símbolos LEL (acepta ### Símbolo, **Símbolo N°:**, formato tabular o lista compacta)...'
                        : 'Pegá acá el texto de reglas, paper o documentación que quieras vectorizar...'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-600"
                  />
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Extrayendo y vectorizando...</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" />
                      <span>Ingerir y Vectorizar</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Documents Table */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Documentos Indexados
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Podés inspeccionar los fragmentos exactos que ve el RAG o eliminar documentos obsoletos.
                  </p>
                </div>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setDocListFilter('KB')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      docListFilter === 'KB'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    En Base Activa
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocListFilter('LEL')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      docListFilter === 'LEL'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Glosarios LEL
                  </button>
                </div>
              </div>

              {loadingDocs ? (
                <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                  <span>Cargando documentos...</span>
                </div>
              ) : documents.length === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 space-y-1">
                  <p className="text-xs font-semibold text-slate-700">
                    {docListFilter === 'KB'
                      ? `La base "${activeKnowledgeBase?.name || 'seleccionada'}" todavía no tiene documentos.`
                      : 'Todavía no hay glosarios LEL indexados.'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Usá el formulario de arriba para subir archivos .pdf, .docx, .md o .txt.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Documento</th>
                        <th className="py-2 pr-3 font-semibold">Formato</th>
                        <th className="py-2 pr-3 font-semibold">Tipo / Destino</th>
                        <th className="py-2 pr-3 font-semibold">Fragmentos</th>
                        <th className="py-2 text-right font-semibold">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {documents.map((doc) => {
                        const scopeMeta = getScopeLabel(doc.scope);
                        const confirming = confirmDeleteDocId === doc.id;
                        return (
                          <tr key={doc.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-slate-900">
                                {doc.title}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {new Date(doc.uploadedAt).toLocaleString('es-AR')}
                              </p>
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${getFormatBadgeStyle(doc.sourceFormat)}`}
                              >
                                {doc.sourceFormat}
                              </span>
                            </td>
                            <td className="py-3 pr-3 space-y-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-semibold ${scopeMeta.style}`}
                              >
                                {scopeMeta.label}
                              </span>
                              {doc.projectName && (
                                <span className="block text-[10px] text-slate-500">
                                  Proyecto: <strong>{doc.projectName}</strong>
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3 font-mono font-semibold text-slate-700">
                              {doc.chunksCount}
                            </td>
                            <td className="py-3 text-right">
                              {confirming ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteDocId(null)}
                                    className="px-2 py-1 rounded text-[11px] text-slate-600 hover:bg-slate-200"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteDocument(doc.id)}
                                    className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold"
                                  >
                                    Borrar
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleInspectDocument(doc.id)}
                                    title="Ver fragmentos vectorizados"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-medium"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Ver</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteDocId(doc.id)}
                                    title="Eliminar documento y sus vectores"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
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
        </div>
      )}

      {/* TAB 2: SEMANTIC EXPLORER */}
      {activeSubTab === 'explore' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runCatalogSearch(
                  searchQuery,
                  scopeFilter,
                  activeProject,
                  activeKnowledgeBaseId,
                );
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar concepto, regla metodológica, paper o símbolo LEL..."
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                {searching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Buscar</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">Buscar en:</span>
                {(
                  [
                    {
                      id: 'KB_ACTIVE',
                      label: `Base "${activeKnowledgeBase?.name || 'Activa'}"`,
                    },
                    {
                      id: 'LEL_ACTIVE',
                      label: `LEL "${activeProject}"`,
                    },
                    { id: 'LEL_ALL', label: 'Todos los LEL' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScopeFilter(opt.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      scopeFilter === opt.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {scopeFilter !== 'KB_ACTIVE' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-slate-400" />
                  {['ALL', 'Sujeto', 'Objeto', 'Verbo', 'Estado'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        categoryFilter === cat
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat === 'ALL' ? 'Todos' : cat}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {searching ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Calculando similitud vectorial en pgvector...</span>
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                No se encontraron fragmentos para esta búsqueda.
              </p>
              <p className="text-xs text-slate-500">
                Probá cambiar el alcance o subir documentación desde la pestaña &ldquo;Gestionar e Ingerir&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredResults.map((item) => {
                const cat = String(item.metadata?.category || '');
                const badgeClass =
                  CATEGORY_BADGE_STYLES[cat] ||
                  'bg-slate-100 text-slate-700 border-slate-200';
                const simPct = `${(item.similarity * 100).toFixed(1)}%`;
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {String(
                            item.metadata?.symbolName ||
                              item.metadata?.sectionHeading ||
                              item.documentTitle,
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.documentTitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {cat && (
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${badgeClass}`}
                          >
                            {cat}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-mono font-bold">
                          {simPct}
                        </span>
                      </div>
                    </div>
                    <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed bg-slate-50/70 rounded-xl p-3 border border-slate-100 max-h-40 overflow-y-auto">
                      {item.content}
                    </pre>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Chunk Inspector Modal */}
      {(inspectDoc || loadingInspect) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {inspectDoc?.title || 'Cargando documento...'}
                </h3>
                {inspectDoc && (
                  <p className="text-[11px] text-slate-500">
                    {inspectDoc.chunksCount} fragmentos vectorizados ·{' '}
                    {inspectDoc.totalChars.toLocaleString('es-AR')} caracteres extraídos ·{' '}
                    Formato: {inspectDoc.sourceFormat.toUpperCase()}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setInspectDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              {loadingInspect ? (
                <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                  <span>Recuperando fragmentos de pgvector...</span>
                </div>
              ) : (
                inspectDoc?.chunks.map((chunk, idx) => (
                  <div
                    key={chunk.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-indigo-700">
                        Fragmento #{idx + 1}
                      </span>
                      <span className="font-mono text-slate-400">
                        {chunk.content.length} chars
                      </span>
                    </div>
                    <pre className="text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
                      {chunk.content}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
