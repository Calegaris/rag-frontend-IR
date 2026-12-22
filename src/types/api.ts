export type CandidateScenarioRole =
  | 'Integrador'
  | 'Particular'
  | 'Sub-Escenario'
  | 'Excepción';

export type PrismaScenarioType = 'ACTUAL' | 'FUTURO' | 'INTEGRADOR';

export type TemplateScenarioRole =
  | 'PARTICULAR'
  | 'SUB_ESCENARIO'
  | 'INTEGRADOR'
  | 'EXCEPCION'
  | string;

export type EpisodeType =
  | 'SIMPLE'
  | 'CONDITIONAL'
  | 'OPTIONAL'
  | 'NON_SEQUENTIAL'
  | 'SUB_SCENARIO';

export interface EpisodeParsed {
  number: number;
  text: string;
  restriction?: string;
  type: EpisodeType;
  rawText: string;
}

export interface ScenarioException {
  causa: string;
  tratamiento: string;
  rawText?: string;
}

export interface ScenarioStructure {
  title: string;
  type: PrismaScenarioType;
  rawRole: TemplateScenarioRole;
  scenarioNumber?: number;
  objective: string;
  contextGeo: string | null;
  contextTime: string | null;
  contextPrecond: string | null;
  actors: string[];
  resources: string[];
  episodes: EpisodeParsed[];
  exceptions: ScenarioException[];
  rawMarkdown: string;
}

export type DefectType = 'O' | 'E' | 'D' | 'A';
export type AcademicSeverity = 'A' | 'M' | 'B';
export type IssueSeverity = 'ERROR' | 'WARNING';

export interface DeterministicIssue {
  ruleId: string;
  itemControl: string;
  defectType: DefectType;
  academicSeverity: AcademicSeverity;
  severity: IssueSeverity;
  field: string;
  line?: number;
  message: string;
  suggestion?: string;
}

export interface SemanticValidationIssue {
  code: string;
  severity: 'ERROR' | 'WARNING' | 'INFO';
  component: string;
  message: string;
  suggestion: string;
  ragReference?: string;
  episodeNumber?: number;
}

export interface ValidationSummary {
  syntaxErrorsCount: number;
  structuralErrorsCount: number;
  warningsCount: number;
  semanticIssuesCount: number;
}

export type EvaluationMode =
  | 'DETERMINISTIC_ONLY'
  | 'LLM_NO_RAG'
  | 'HYBRID_RAG';

export interface RagRetrievedSourceItem {
  chunkId: string;
  documentTitle: string;
  scope: string;
  similarity: number;
  symbolName?: string;
  sectionHeading?: string;
  contentPreview: string;
}

export interface ExecutionMetadata {
  evaluationMode: EvaluationMode;
  knowledgeBaseId?: string | null;
  knowledgeBaseName?: string | null;
  llmProvider?: string | null;
  requestedModel?: string | null;
  actualModel?: string | null;
  fallbackAttempts?: number;
  temperature?: number | null;
  latencyMs?: number;
}

export interface ExperimentRunSummary {
  id: string;
  label: string | null;
  runType: string;
  projectName: string;
  knowledgeBaseId: string | null;
  knowledgeBaseName: string | null;
  evaluationMode: EvaluationMode | string;
  llmProvider: string | null;
  requestedModel: string | null;
  actualModel: string | null;
  fallbackAttempts: number;
  temperature: number | null;
  totalScenarios: number;
  validScenariosCount: number;
  invalidScenariosCount: number;
  totalSyntaxErrors: number;
  totalStructuralErrors: number;
  totalWarnings: number;
  totalSemanticIssues: number;
  executionTimeMs: number;
  createdAt: string;
}

export interface RagContextUsed {
  marcoTeoricoChunks: number;
  lelSymbols: string[];
  sources?: RagRetrievedSourceItem[];
}

export interface ValidationReport {
  experimentId?: string;
  scenarioTitle: string;
  isValid: boolean;
  summary: ValidationSummary;
  parsedScenario: ScenarioStructure;
  validations: {
    deterministic: DeterministicIssue[];
    semantic: SemanticValidationIssue[];
  };
  ragContextUsed?: RagContextUsed;
  evaluationMode?: EvaluationMode;
  executionMeta?: ExecutionMetadata;
}

export interface CandidateScenario {
  number: number;
  title: string;
  type: CandidateScenarioRole;
  justification: string;
  sourceQuote: string;
}

export interface ExtractScenariosRequest {
  projectName: string;
  rawText: string;
  lelMarkdown?: string;
}

export interface ExtractScenariosResponse {
  projectName: string;
  llmProvider: string;
  llmModel: string;
  scenarios: CandidateScenario[];
  formattedListMarkdown: string;
}

export interface StructureScenarioRequest {
  projectName: string;
  scenarioNumber: number;
  scenarioTitle: string;
  scenarioRole: CandidateScenarioRole;
  scenarioTimeframe?: 'ACTUAL' | 'FUTURO';
  rawContextText: string;
  lelMarkdown?: string;
  enableSemanticValidation?: boolean;
}

export interface StructureScenarioResponse {
  projectName: string;
  scenarioNumber: number;
  scenarioTitle: string;
  scenarioRole: CandidateScenarioRole;
  formattedDescriptionMarkdown: string;
  parsedScenario: ScenarioStructure;
  validationReport: ValidationReport;
}

export interface ValidateScenarioRequest {
  rawMarkdown: string;
  enableSemantic?: boolean;
  evaluationMode?: EvaluationMode;
  projectName?: string;
  knowledgeBaseId?: string;
  label?: string;
}

export interface BenchmarkRequest {
  projectName?: string;
  knowledgeBaseId?: string;
  rawMarkdown?: string;
  enableSemantic?: boolean;
  evaluationMode?: EvaluationMode;
  label?: string;
}

export interface BenchmarkScenarioReport {
  scenarioNumber: number;
  title: string;
  type: string;
  isValid: boolean;
  summary: ValidationSummary;
  validations: {
    deterministic: DeterministicIssue[];
    semantic: SemanticValidationIssue[];
  };
  ragContextUsed?: RagContextUsed;
  executionTimeMs: number;
}

export interface BenchmarkSuiteReport {
  experimentId?: string;
  projectName: string;
  knowledgeBaseId?: string | null;
  knowledgeBaseName?: string | null;
  evaluationMode?: EvaluationMode;
  executionMeta?: ExecutionMetadata;
  totalScenarios: number;
  validScenariosCount: number;
  invalidScenariosCount: number;
  totalSyntaxErrors: number;
  totalStructuralErrors: number;
  totalWarnings: number;
  totalSemanticIssues: number;
  executionTimeMs: number;
  scenarios: BenchmarkScenarioReport[];
}

export interface ValidationLogRecord {
  id: string;
  scenarioId: string | null;
  scenarioTitle: string;
  isValid: boolean;
  syntaxErrors: number;
  structuralErrors: number;
  warningsCount: number;
  semanticIssuesCount: number;
  details: unknown;
  createdAt: string;
}

export interface IndexedLelProjectStat {
  projectName: string;
  documentId: string;
  title: string;
  sourceFormat?: string;
  symbolsCount: number;
  uploadedAt: string;
}

export type DocumentScopeType =
  | 'METODOLOGIA'
  | 'DOCUMENTACION_GENERAL'
  | 'ESCENARIOS_REF'
  | 'LEL_DOMINIO';

export interface KnowledgeBaseItem {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  documentsCount: number;
  embeddingsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RagDocumentSummary {
  id: string;
  title: string;
  scope: DocumentScopeType | string;
  sourceFormat: string;
  projectName: string | null;
  knowledgeBaseId: string | null;
  knowledgeBaseName: string | null;
  chunksCount: number;
  uploadedAt: string;
  updatedAt: string;
}

export interface RagDocumentChunkItem {
  id: string;
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface RagDocumentDetail extends RagDocumentSummary {
  contentPreview: string;
  totalChars: number;
  chunks: RagDocumentChunkItem[];
}

export interface UploadedDocumentItemResult {
  filename: string;
  title: string;
  scope: DocumentScopeType;
  sourceFormat: string;
  documentId: string;
  chunksStored: number;
  knowledgeBaseId: string | null;
  projectName: string | null;
}

export interface UploadDocumentsResponse {
  status: 'ok';
  uploadedCount: number;
  totalChunksStored: number;
  items: UploadedDocumentItemResult[];
}

export interface IngestTextDocumentRequest {
  title: string;
  scope: DocumentScopeType;
  content: string;
  knowledgeBaseId?: string;
  projectName?: string;
  sourceFormat?: 'md' | 'txt';
}

export interface RagStatsResponse {
  totalDocuments: number;
  totalEmbeddings: number;
  activeKnowledgeBaseId?: string;
  byType: {
    MARCO_TEORICO: { documents: number; embeddings: number };
    DOCUMENTACION_GENERAL?: { documents: number; embeddings: number };
    ESCENARIOS_REF?: { documents: number; embeddings: number };
    LEL: { documents: number; embeddings: number };
  };
  knowledgeBases?: KnowledgeBaseItem[];
  projects?: IndexedLelProjectStat[];
}

export interface IngestCorpusRequest {
  projectName?: string;
  knowledgeBaseId?: string;
}

export interface IngestCorpusResponse {
  status: 'ok';
  projectName: string;
  marcoTeoricoFilesProcessed: number;
  marcoTeoricoChunksCount: number;
  lelSymbolsCount: number;
  totalEmbeddingsStored: number;
}

export interface IngestLelRequest {
  projectName: string;
  title?: string;
  lelMarkdown: string;
}

export interface IngestLelResponse {
  status: 'ok';
  projectName: string;
  documentId: string;
  title: string;
  lelSymbolsCount: number;
  embeddingsStored: number;
}

export interface RagSearchRequest {
  query: string;
  type?:
    | 'MARCO_TEORICO'
    | 'LEL'
    | 'METODOLOGIA'
    | 'DOCUMENTACION_GENERAL'
    | 'ESCENARIOS_REF'
    | 'LEL_DOMINIO';
  knowledgeBaseId?: string;
  projectName?: string;
  topK?: number;
  minSimilarity?: number;
}

export interface RagSearchResultItem {
  id: string;
  documentId: string;
  documentTitle: string;
  docType: 'MARCO_TEORICO' | 'LEL';
  scope?: string;
  sourceFormat?: string;
  content: string;
  metadata: Record<string, unknown> | null;
  similarity: number;
}

export interface RagSearchResponse {
  query: string;
  count: number;
  results: RagSearchResultItem[];
}

export type RagChatScope = 'ALL' | 'BASE_DOCUMENTAL' | 'MARCO_TEORICO' | 'LEL';

export interface RagChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface RagChatRequest {
  question: string;
  attachmentText?: string;
  attachmentName?: string;
  knowledgeBaseId?: string;
  projectName?: string;
  scope?: RagChatScope;
  topK?: number;
  history?: RagChatHistoryMessage[];
}

export interface RagChatSource {
  sourceNumber: number;
  embeddingId: string;
  documentId: string;
  documentTitle: string;
  scope:
    | 'METODOLOGIA'
    | 'DOCUMENTACION_GENERAL'
    | 'ESCENARIOS_REF'
    | 'LEL_DOMINIO'
    | string;
  sourceFormat?: string;
  content: string;
  metadata: Record<string, unknown>;
  similarity: number;
  cited: boolean;
}

export interface RagChatResponse {
  question: string;
  answer: string;
  hasSufficientEvidence: boolean;
  sources: RagChatSource[];
  llmProvider: string;
  llmModel: string;
  requestedModel?: string;
  actualModel?: string;
  fallbackAttempts?: number;
  latencyMs?: number;
}

export interface LlmRuntimeConfig {
  apiKey: string;
  provider: '' | 'gemini' | 'openai' | 'claude';
  model: string;
}

export type ActiveTabId = 'extraction' | 'structurer' | 'audit' | 'rag';
