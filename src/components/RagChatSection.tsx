import React, { useState, useRef } from 'react';
import {
  MessageSquare,
  Send,
  Paperclip,
  FileText,
  Database,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Trash2,
  Sparkles,
  Loader2,
  X,
  Clipboard,
  BookOpen,
  Download,
} from 'lucide-react';
import { apiClient } from '../services/api';
import { useProject } from '../context/ProjectContext';
import {
  RagChatHistoryMessage,
  RagChatScope,
  RagChatSource,
} from '../types/api';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  scope?: RagChatScope;
  attachmentName?: string;
  attachmentChars?: number;
  hasSufficientEvidence?: boolean;
  sources?: RagChatSource[];
  llmProvider?: string;
  llmModel?: string;
  requestedModel?: string;
  actualModel?: string;
  fallbackAttempts?: number;
  latencyMs?: number;
  error?: string;
}

const EXAMPLE_PROMPTS: { label: string; question: string; scope: RagChatScope }[] = [
  {
    label: 'Reglas de episodios y excepciones',
    question:
      '¿Qué reglas establece el Marco Teórico para redactar episodios, restricciones y excepciones?',
    scope: 'BASE_DOCUMENTAL',
  },
  {
    label: 'Sujetos del LEL activo',
    question:
      'Según el LEL indexado de este proyecto, ¿qué símbolos de tipo Sujeto existen y cuál es su noción e impacto?',
    scope: 'LEL',
  },
  {
    label: 'Auditar escenario adjunto con fuentes',
    question:
      'Analizá el documento adjunto contrastándolo con el LEL del proyecto y las reglas del Marco Teórico, citando cada fuente.',
    scope: 'ALL',
  },
];

function getSourceDisplayName(source: RagChatSource): string {
  const meta = source.metadata || {};
  if (typeof meta.symbolName === 'string' && meta.symbolName.trim()) {
    const category =
      typeof meta.category === 'string' && meta.category.trim()
        ? ` (${meta.category})`
        : '';
    return `${meta.symbolName}${category}`;
  }
  if (typeof meta.sectionHeading === 'string' && meta.sectionHeading.trim()) {
    return `${source.documentTitle} · ${meta.sectionHeading}`;
  }
  return source.documentTitle;
}

function renderAnswerWithCitations(
  text: string,
  onSelectSource: (sourceNumber: number) => void,
): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-sm text-slate-800 leading-relaxed">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <div key={lineIdx} className="h-1" />;
        }
        const parts = line.split(/(\[Fuente\s*\d+\])/gi);
        return (
          <p key={lineIdx} className="whitespace-pre-wrap">
            {parts.map((part, partIdx) => {
              const match = /^\[Fuente\s*(\d+)\]$/i.exec(part);
              if (match) {
                const num = Number(match[1]);
                return (
                  <button
                    key={partIdx}
                    type="button"
                    onClick={() => onSelectSource(num)}
                    title={`Ver Fuente ${num}`}
                    className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100 transition-colors"
                  >
                    {part}
                  </button>
                );
              }
              return <React.Fragment key={partIdx}>{part}</React.Fragment>;
            })}
          </p>
        );
      })}
    </div>
  );
}

interface SourceCardListProps {
  messageId: string;
  sources: RagChatSource[];
  expandedSources: Record<string, boolean>;
  onToggleSource: (key: string) => void;
}

const SourceCardList: React.FC<SourceCardListProps> = ({
  messageId,
  sources,
  expandedSources,
  onToggleSource,
}) => {
  if (sources.length === 0) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-800 flex items-center gap-2">
        <Database className="w-4 h-4 shrink-0" />
        <span>
          No se recuperaron fragmentos en pgvector para este alcance y proyecto.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="font-semibold flex items-center gap-1.5 text-slate-700">
          <Database className="w-3.5 h-3.5 text-indigo-600" />
          Fuentes recuperadas de pgvector ({sources.length})
        </span>
        <span className="text-[11px]">
          Hacé clic en una fuente para ver el fragmento exacto
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {sources.map((src) => {
          const key = `${messageId}-${src.sourceNumber}`;
          const isExpanded = Boolean(expandedSources[key]);
          const isLel = src.scope === 'LEL_DOMINIO';
          const simPct = `${(src.similarity * 100).toFixed(1)}%`;

          return (
            <div
              key={key}
              className={`rounded-xl border transition-all ${
                src.cited
                  ? 'border-indigo-300 bg-indigo-50/40'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleSource(key)}
                className="w-full text-left px-3 py-2 flex items-start justify-between gap-2"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                        src.cited
                          ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                          : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      Fuente {src.sourceNumber}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                        isLel
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : src.scope === 'DOCUMENTACION_GENERAL'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : src.scope === 'ESCENARIOS_REF'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-cyan-50 text-cyan-700 border-cyan-200'
                      }`}
                    >
                      {isLel
                        ? 'LEL'
                        : src.scope === 'DOCUMENTACION_GENERAL'
                          ? 'DOCUMENTACIÓN'
                          : src.scope === 'ESCENARIOS_REF'
                            ? 'REFERENCIA'
                            : 'MARCO TEÓRICO'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {simPct}
                    </span>
                    {src.cited && (
                      <span className="text-[10px] font-semibold text-indigo-700">
                        · Citada
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-slate-800 truncate">
                    {getSourceDisplayName(src)}
                  </p>
                </div>
                <span className="text-slate-400 pt-0.5 shrink-0">
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              {isExpanded && (
                <div className="px-3 pb-3 pt-1 border-t border-slate-200/80">
                  <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
                    {src.content}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const RagChatSection: React.FC = () => {
  const { activeProject, activeKnowledgeBaseId, activeKnowledgeBase } =
    useProject();
  const [scope, setScope] = useState<RagChatScope>('ALL');
  const [question, setQuestion] = useState('');
  const [attachmentText, setAttachmentText] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [sending, setSending] = useState(false);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleToggleSource = (key: string) => {
    setExpandedSources((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExpandSourceForMessage = (
    messageId: string,
    sourceNumber: number,
  ) => {
    const key = `${messageId}-${sourceNumber}`;
    setExpandedSources((prev) => ({ ...prev, [key]: true }));
  };

  const handleFileAttach = async (file: File) => {
    try {
      const content = await file.text();
      setAttachmentText(content);
      setAttachmentName(file.name);
      setShowPasteBox(false);
    } catch {
      // Keep UI state clean if file read fails
    }
  };

  const handleClearAttachment = () => {
    setAttachmentText('');
    setAttachmentName('');
    setShowPasteBox(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || sending) return;

    const trimmedAttachment = attachmentText.trim();
    const resolvedAttachmentName =
      attachmentName.trim() ||
      (trimmedAttachment ? 'Texto / Escenario pegado' : '');

    const userTurn: ChatTurn = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmedQuestion,
      scope,
      attachmentName: resolvedAttachmentName || undefined,
      attachmentChars: trimmedAttachment ? trimmedAttachment.length : undefined,
    };

    const historyPayload: RagChatHistoryMessage[] = messages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userTurn]);
    setQuestion('');
    setSending(true);

    try {
      const response = await apiClient.chatRag({
        question: trimmedQuestion,
        attachmentText: trimmedAttachment || undefined,
        attachmentName: resolvedAttachmentName || undefined,
        knowledgeBaseId: activeKnowledgeBaseId || undefined,
        projectName: activeProject,
        scope,
        topK: 8,
        history: historyPayload.length > 0 ? historyPayload : undefined,
      });

      const assistantId = `assistant-${Date.now()}`;
      const assistantTurn: ChatTurn = {
        id: assistantId,
        role: 'assistant',
        content: response.answer,
        scope,
        hasSufficientEvidence: response.hasSufficientEvidence,
        sources: response.sources,
        llmProvider: response.llmProvider,
        llmModel: response.llmModel,
        requestedModel: response.requestedModel,
        actualModel: response.actualModel,
        fallbackAttempts: response.fallbackAttempts,
        latencyMs: response.latencyMs,
      };

      setMessages((prev) => [...prev, assistantTurn]);
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Error al consultar el endpoint RAG Chat.';
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-err-${Date.now()}`,
          role: 'assistant',
          content: '',
          error: errMsg,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Consultor RAG con Fuentes"
      className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/60">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                4. Consultor RAG con Fuentes (Grounding Estricto)
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200 text-[11px] font-semibold">
                <Database className="w-3 h-3" />
                {activeKnowledgeBase?.name || 'Corpus Base'}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                <BookOpen className="w-3 h-3" />
                LEL: {activeProject}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Consultá dudas o adjuntá un escenario / archivo <code className="font-mono text-indigo-600">.md</code>. El agente recupera fragmentos reales de <code className="font-mono">pgvector</code> y responde citando sus fuentes antes que su entrenamiento general.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Pills */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 gap-1">
            {(
              [
                { id: 'ALL', label: 'Todo (Base + LEL)' },
                { id: 'BASE_DOCUMENTAL', label: 'Solo Base' },
                { id: 'LEL', label: 'Solo LEL' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  scope === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  const mdLines: string[] = [
                    `# Sesión de Chat RAG con Fuentes`,
                    `- **Base Documental**: ${activeKnowledgeBase?.name || 'Corpus Base'}`,
                    `- **Proyecto LEL**: ${activeProject}`,
                    `- **Fecha**: ${new Date().toLocaleString('es-AR')}`,
                    ``,
                    `---`,
                    ``,
                  ];
                  messages.forEach((m) => {
                    if (m.role === 'user') {
                      mdLines.push(`## Usuario`);
                      if (m.attachmentName) {
                        mdLines.push(`*Adjunto: ${m.attachmentName}*`);
                      }
                      mdLines.push(m.content, ``);
                    } else if (!m.error) {
                      mdLines.push(`## Asistente (${m.actualModel || m.llmModel || 'rag'})`);
                      mdLines.push(`- **Evidencia suficiente**: ${m.hasSufficientEvidence ? 'Sí' : 'No'}`);
                      if (m.fallbackAttempts && m.fallbackAttempts > 0) {
                        mdLines.push(`- **Fallback**: ${m.requestedModel} → ${m.actualModel} (${m.fallbackAttempts} intento/s)`);
                      }
                      mdLines.push(``, m.content, ``);
                      if (m.sources && m.sources.length > 0) {
                        mdLines.push(`### Fuentes recuperadas`);
                        m.sources.forEach((s) => {
                          mdLines.push(
                            `- **[Fuente ${s.sourceNumber}]** (${s.scope} | ${(s.similarity * 100).toFixed(1)}%${s.cited ? ' | CITADA' : ''}) — ${getSourceDisplayName(s)}`,
                          );
                        });
                        mdLines.push(``);
                      }
                    }
                  });
                  const blob = new Blob([mdLines.join('\n')], {
                    type: 'text/markdown;charset=utf-8',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `chat-rag-${Date.now()}.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                title="Exportar sesión completa a Markdown con fuentes y similitudes"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.md</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const blob = new Blob(
                    [
                      JSON.stringify(
                        {
                          exportedAt: new Date().toISOString(),
                          knowledgeBase: activeKnowledgeBase?.name || null,
                          projectName: activeProject,
                          messages,
                        },
                        null,
                        2,
                      ),
                    ],
                    { type: 'application/json;charset=utf-8' },
                  );
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `chat-rag-${Date.now()}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                title="Exportar sesión completa a JSON reproducible"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.json</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setExpandedSources({});
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Messages Thread */}
      <div className="p-6 space-y-5 max-h-[560px] overflow-y-auto">
        {messages.length === 0 ? (
          <div className="py-4 text-center space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Probá con una consulta o adjuntá tu archivo .md abajo</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {EXAMPLE_PROMPTS.map((example) => (
                <button
                  key={example.label}
                  type="button"
                  onClick={() => {
                    setScope(example.scope);
                    setQuestion(example.question);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/50 text-xs font-medium text-slate-700 transition-colors text-left"
                >
                  {example.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((turn) => {
            if (turn.role === 'user') {
              return (
                <div key={turn.id} className="flex justify-end">
                  <div className="max-w-3xl rounded-2xl rounded-tr-sm bg-slate-900 text-white px-4 py-3 space-y-2 shadow-sm">
                    {turn.attachmentName && (
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/10 text-[11px] font-medium text-indigo-200">
                        <FileText className="w-3 h-3" />
                        <span>{turn.attachmentName}</span>
                        {turn.attachmentChars !== undefined && (
                          <span className="opacity-75">
                            ({turn.attachmentChars} chars)
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">
                      {turn.content}
                    </p>
                  </div>
                </div>
              );
            }

            if (turn.error) {
              return (
                <div
                  key={turn.id}
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Error en la consulta RAG</p>
                    <p className="mt-0.5">{turn.error}</p>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={turn.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4 shadow-sm"
              >
                {/* Grounding & Model Metadata Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  {turn.hasSufficientEvidence ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Respuesta fundamentada en fuentes</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Evidencia insuficiente en base vectorial</span>
                    </span>
                  )}

                  {turn.llmProvider && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-500">
                      <span>
                        {turn.llmProvider} · {turn.actualModel || turn.llmModel}
                      </span>
                      {turn.fallbackAttempts !== undefined && turn.fallbackAttempts > 0 && (
                        <span
                          title={`Modelo solicitado: ${turn.requestedModel}`}
                          className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-sans font-semibold"
                        >
                          Fallback ×{turn.fallbackAttempts}
                        </span>
                      )}
                      {turn.latencyMs !== undefined && turn.latencyMs > 0 && (
                        <span className="text-slate-400">
                          · {(turn.latencyMs / 1000).toFixed(1)}s
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* 1. Sources FIRST (Fuentes antes que la respuesta) */}
                {turn.sources && (
                  <SourceCardList
                    messageId={turn.id}
                    sources={turn.sources}
                    expandedSources={expandedSources}
                    onToggleSource={handleToggleSource}
                  />
                )}

                {/* 2. Grounded Answer */}
                <div className="pt-2 border-t border-slate-100">
                  {renderAnswerWithCitations(turn.content, (sourceNum) =>
                    handleExpandSourceForMessage(turn.id, sourceNum),
                  )}
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-indigo-800">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>
              Vectorizando consulta, buscando fuentes en pgvector y redactando respuesta con citas...
            </span>
          </div>
        )}
      </div>

      {/* Attachment + Input Composer */}
      <form
        onSubmit={handleSend}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFileAttach(file);
        }}
        className={`p-4 border-t transition-colors space-y-3 ${
          isDragging
            ? 'border-indigo-400 bg-indigo-50/40'
            : 'border-slate-200 bg-slate-50/50'
        }`}
      >
        {/* Active Attachment Chip */}
        {(attachmentText.trim() || attachmentName) && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-800">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 shrink-0" />
              <span className="font-semibold truncate">
                {attachmentName || 'Texto / Escenario pegado'}
              </span>
              <span className="text-[11px] opacity-80 shrink-0">
                ({attachmentText.trim().length} caracteres adjuntos)
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearAttachment}
              className="p-1 rounded-lg hover:bg-indigo-100 transition-colors shrink-0"
              aria-label="Quitar adjunto"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Collapsible Scenario / Markdown Paste Box */}
        {showPasteBox && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-semibold">
                Pegá acá el texto de un escenario o contenido Markdown para analizarlo contra el RAG:
              </span>
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Ocultar
              </button>
            </div>
            <textarea
              rows={5}
              value={attachmentText}
              onChange={(e) => {
                setAttachmentText(e.target.value);
                if (!attachmentName) {
                  setAttachmentName('Escenario pegado');
                }
              }}
              placeholder="Ej: Título: CARGAR DOCUMENTACIÓN&#10;Objetivo: Permitir al escribiente..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Escribí tu consulta sobre el Marco Teórico, el LEL del proyecto o el documento adjunto... (Enter para enviar, Shift+Enter para salto de línea)"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />

          <div className="flex sm:flex-col justify-end gap-2 shrink-0">
            <div className="flex gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileAttach(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Adjuntar archivo .md o .txt"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>.md</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPasteBox((prev) => !prev)}
                title="Pegar texto de un escenario o markdown"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                  showPasteBox
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
              >
                <Clipboard className="w-3.5 h-3.5" />
                <span>Pegar texto</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={!question.trim() || sending}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm transition-colors"
            >
              {sending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Consultar RAG</span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
