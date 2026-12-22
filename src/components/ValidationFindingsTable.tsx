import React, { useState } from 'react';
import {
  CheckCircle2,
  BookOpen,
  Tag,
  Wrench,
  Sparkles,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  DeterministicIssue,
  RagContextUsed,
  SemanticValidationIssue,
} from '../types/api';

interface ValidationFindingsTableProps {
  deterministic: DeterministicIssue[];
  semantic: SemanticValidationIssue[];
  ragContextUsed?: RagContextUsed;
}

const DEFECT_TYPE_LABELS: Record<string, string> = {
  O: 'Omisión (O)',
  E: 'Exceso / Comisión (E)',
  D: 'Discrepancia (D)',
  A: 'Ambigüedad (A)',
};

export const ValidationFindingsTable: React.FC<ValidationFindingsTableProps> = ({
  deterministic,
  semantic,
  ragContextUsed,
}) => {
  const [showRagSources, setShowRagSources] = useState(false);
  const totalIssues = deterministic.length + semantic.length;
  const ragSources = ragContextUsed?.sources || [];

  return (
    <div className="space-y-4">
      {/* Subtle RAG Traceability Pills */}
      {ragContextUsed &&
        (ragContextUsed.marcoTeoricoChunks > 0 ||
          ragContextUsed.lelSymbols.length > 0) && (
          <div className="rounded-xl bg-white border border-slate-200/90 text-xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-slate-600">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>
                  Contexto RAG consultado:{' '}
                  <strong className="text-slate-900">
                    {ragContextUsed.marcoTeoricoChunks} reglas teóricas
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {ragContextUsed.lelSymbols.length > 0 && (
                  <>
                    <span className="text-slate-500 flex items-center gap-1">
                      <Tag className="w-3 h-3 text-emerald-600" />
                      Símbolos LEL:
                    </span>
                    {ragContextUsed.lelSymbols.slice(0, 8).map((sym, i) => (
                      <span
                        key={`${sym}-${i}`}
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200"
                      >
                        {sym}
                      </span>
                    ))}
                    {ragContextUsed.lelSymbols.length > 8 && (
                      <span className="text-[11px] text-slate-400">
                        +{ragContextUsed.lelSymbols.length - 8}
                      </span>
                    )}
                  </>
                )}

                {ragSources.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowRagSources((prev) => !prev)}
                    className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold hover:bg-indigo-100"
                  >
                    <span>
                      {showRagSources
                        ? 'Ocultar evidencia'
                        : `Ver evidencia (${ragSources.length})`}
                    </span>
                    {showRagSources ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {showRagSources && ragSources.length > 0 && (
              <div className="px-3.5 pb-3 pt-2 border-t border-slate-100 bg-slate-50/70 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                {ragSources.map((src, idx) => (
                  <div
                    key={`${src.chunkId}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold text-slate-800 truncate">
                        {src.symbolName || src.sectionHeading || src.documentTitle}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-semibold shrink-0">
                        {(src.similarity * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-3 leading-snug">
                      {src.contentPreview}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      {/* Zero Defects State */}
      {totalIssues === 0 && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold">
              Escenario aprobado sin observaciones
            </p>
            <p className="text-xs text-emerald-700">
              Cumple con la estructura formal BNF y las pautas metodológicas del dominio.
            </p>
          </div>
        </div>
      )}

      {/* Observation Cards Grid */}
      {totalIssues > 0 && (
        <div className="grid grid-cols-1 gap-3">
          {/* 1. Deterministic Observation Cards */}
          {deterministic.map((issue, idx) => {
            const isError = issue.severity === 'ERROR';
            return (
              <div
                key={`det-${issue.ruleId}-${idx}`}
                className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        isError
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      <ShieldAlert className="w-3 h-3" />
                      {isError ? 'Error Estructural' : 'Advertencia BNF'}
                    </span>

                    <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-semibold">
                      Componente: {issue.field}
                    </span>

                    <span className="px-2 py-0.5 rounded text-[11px] text-slate-600 bg-slate-50 border border-slate-200">
                      {DEFECT_TYPE_LABELS[issue.defectType] || issue.defectType}
                    </span>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[11px]">
                    Regla {issue.ruleId} ({issue.itemControl})
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-900 font-medium leading-relaxed">
                  {issue.message}
                </p>

                {issue.suggestion && (
                  <div className="flex items-start gap-2 bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 text-xs text-slate-700">
                    <Wrench className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>
                      <strong className="font-semibold text-slate-900">
                        Sugerencia de corrección:
                      </strong>{' '}
                      {issue.suggestion}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {/* 2. Semantic RAG Observation Cards */}
          {semantic.map((issue, idx) => {
            const sevStyles =
              issue.severity === 'ERROR'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : issue.severity === 'WARNING'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-indigo-50 text-indigo-700 border-indigo-200';

            const sevLabel =
              issue.severity === 'ERROR'
                ? 'Desvío Crítico RAG'
                : issue.severity === 'WARNING'
                ? 'Observación Semántica'
                : 'Recomendación Metodológica';

            return (
              <div
                key={`sem-${issue.code}-${idx}`}
                className="bg-white border border-indigo-200/80 rounded-xl p-4 shadow-sm space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${sevStyles}`}
                    >
                      <Sparkles className="w-3 h-3" />
                      {sevLabel}
                    </span>

                    <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-900 border border-indigo-200/60 text-xs font-semibold">
                      Componente: {issue.component}
                      {issue.episodeNumber !== undefined &&
                      issue.episodeNumber !== null
                        ? ` (Episodio #${issue.episodeNumber})`
                        : ''}
                    </span>
                  </div>

                  {issue.ragReference && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-50/90 text-indigo-800 border border-indigo-200 text-[11px] font-medium">
                      <BookOpen className="w-3 h-3 text-indigo-600 shrink-0" />
                      <span>Cita: {issue.ragReference}</span>
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-900 font-medium leading-relaxed">
                  {issue.message}
                </p>

                {issue.suggestion && (
                  <div className="flex items-start gap-2 bg-indigo-50/40 border border-indigo-100 rounded-lg p-2.5 text-xs text-slate-700">
                    <Wrench className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>
                      <strong className="font-semibold text-indigo-950">
                        Sugerencia de corrección:
                      </strong>{' '}
                      {issue.suggestion}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
