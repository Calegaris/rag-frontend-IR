import {
  BenchmarkRequest,
  BenchmarkSuiteReport,
  DocumentScopeType,
  ExperimentRunSummary,
  ExtractScenariosRequest,
  ExtractScenariosResponse,
  IngestCorpusRequest,
  IngestCorpusResponse,
  IngestLelRequest,
  IngestLelResponse,
  IngestTextDocumentRequest,
  KnowledgeBaseItem,
  LlmRuntimeConfig,
  RagChatRequest,
  RagChatResponse,
  RagDocumentDetail,
  RagDocumentSummary,
  RagSearchRequest,
  RagSearchResponse,
  RagStatsResponse,
  ScenarioStructure,
  StructureScenarioRequest,
  StructureScenarioResponse,
  UploadedDocumentItemResult,
  UploadDocumentsResponse,
  ValidateScenarioRequest,
  ValidationLogRecord,
  ValidationReport,
} from '../types/api';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const LLM_CONFIG_STORAGE_KEY = 'escenarios_rag_llm_config';

export function getStoredLlmConfig(): LlmRuntimeConfig {
  try {
    const raw = localStorage.getItem(LLM_CONFIG_STORAGE_KEY);
    if (!raw) {
      return { apiKey: '', provider: '', model: '' };
    }
    const parsed = JSON.parse(raw) as Partial<LlmRuntimeConfig>;
    return {
      apiKey: parsed.apiKey || '',
      provider: parsed.provider || '',
      model: parsed.model || '',
    };
  } catch {
    return { apiKey: '', provider: '', model: '' };
  }
}

export function saveLlmConfig(config: LlmRuntimeConfig): void {
  localStorage.setItem(LLM_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

function buildHeaders(extraHeaders?: Record<string, string>): Record<string, string> {
  const llmConfig = getStoredLlmConfig();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };

  if (llmConfig.apiKey.trim()) {
    headers['x-llm-api-key'] = llmConfig.apiKey.trim();
  }
  if (llmConfig.provider.trim()) {
    headers['x-llm-provider'] = llmConfig.provider.trim();
  }
  if (llmConfig.model.trim()) {
    headers['x-llm-model'] = llmConfig.model.trim();
  }

  return headers;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: buildHeaders(options.headers as Record<string, string> | undefined),
  });

  if (!response.ok) {
    let errorDetail = `HTTP ${response.status} (${response.statusText})`;
    try {
      const errBody = await response.json();
      if (errBody && errBody.message) {
        errorDetail = Array.isArray(errBody.message)
          ? errBody.message.join('; ')
          : String(errBody.message);
      }
    } catch {
      // Fallback to HTTP status text
    }
    throw new Error(errorDetail);
  }

  return response.json() as Promise<T>;
}

export const apiClient = {
  baseUrl: BASE_URL,

  extractScenarios(payload: ExtractScenariosRequest): Promise<ExtractScenariosResponse> {
    return request<ExtractScenariosResponse>('/scenarios/extract', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  structureScenario(payload: StructureScenarioRequest): Promise<StructureScenarioResponse> {
    return request<StructureScenarioResponse>('/scenarios/structure', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  parseScenario(rawMarkdown: string): Promise<ScenarioStructure> {
    return request<ScenarioStructure>('/scenarios/parse', {
      method: 'POST',
      body: JSON.stringify({ rawMarkdown }),
    });
  },

  validateScenario(payload: ValidateScenarioRequest): Promise<ValidationReport> {
    return request<ValidationReport>('/scenarios/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  runBenchmark(payload: BenchmarkRequest = {}): Promise<BenchmarkSuiteReport> {
    return request<BenchmarkSuiteReport>('/scenarios/benchmark', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getValidationHistory(limit = 20): Promise<ValidationLogRecord[]> {
    return request<ValidationLogRecord[]>(`/scenarios/validations?limit=${limit}`, {
      method: 'GET',
    });
  },

  listExperiments(limit = 30): Promise<ExperimentRunSummary[]> {
    return request<ExperimentRunSummary[]>(`/scenarios/experiments?limit=${limit}`, {
      method: 'GET',
    });
  },

  getExperiment(id: string): Promise<ExperimentRunSummary & { resultsJson: BenchmarkSuiteReport }> {
    return request<ExperimentRunSummary & { resultsJson: BenchmarkSuiteReport }>(
      `/scenarios/experiments/${encodeURIComponent(id)}`,
      { method: 'GET' },
    );
  },

  deleteExperiment(id: string): Promise<{ deletedId: string }> {
    return request<{ deletedId: string }>(
      `/scenarios/experiments/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  getExperimentExportUrl(
    id: string,
    format: 'json' | 'csv-scenarios' | 'csv-defects',
  ): string {
    return `${BASE_URL}/scenarios/experiments/${encodeURIComponent(id)}/export?format=${format}`;
  },

  getRagStats(knowledgeBaseId?: string): Promise<RagStatsResponse> {
    const query = knowledgeBaseId
      ? `?knowledgeBaseId=${encodeURIComponent(knowledgeBaseId)}`
      : '';
    return request<RagStatsResponse>(`/rag/stats${query}`, {
      method: 'GET',
    });
  },

  listCorpora(): Promise<KnowledgeBaseItem[]> {
    return request<KnowledgeBaseItem[]>('/rag/corpora', { method: 'GET' });
  },

  createCorpus(payload: {
    name: string;
    description?: string;
  }): Promise<KnowledgeBaseItem> {
    return request<KnowledgeBaseItem>('/rag/corpora', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateCorpus(
    id: string,
    payload: { name?: string; description?: string },
  ): Promise<KnowledgeBaseItem> {
    return request<KnowledgeBaseItem>(`/rag/corpora/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteCorpus(id: string): Promise<{ deletedId: string; name: string }> {
    return request<{ deletedId: string; name: string }>(
      `/rag/corpora/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  listDocuments(params?: {
    knowledgeBaseId?: string;
    scope?: string;
    projectName?: string;
  }): Promise<RagDocumentSummary[]> {
    const search = new URLSearchParams();
    if (params?.knowledgeBaseId) {
      search.set('knowledgeBaseId', params.knowledgeBaseId);
    }
    if (params?.scope) {
      search.set('scope', params.scope);
    }
    if (params?.projectName) {
      search.set('projectName', params.projectName);
    }
    const qs = search.toString();
    return request<RagDocumentSummary[]>(`/rag/documents${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
  },

  getDocumentDetail(id: string): Promise<RagDocumentDetail> {
    return request<RagDocumentDetail>(
      `/rag/documents/${encodeURIComponent(id)}`,
      { method: 'GET' },
    );
  },

  deleteDocument(id: string): Promise<{ deletedId: string; title: string }> {
    return request<{ deletedId: string; title: string }>(
      `/rag/documents/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  async uploadDocuments(params: {
    files: File[];
    scope: DocumentScopeType;
    knowledgeBaseId?: string;
    projectName?: string;
    title?: string;
  }): Promise<UploadDocumentsResponse> {
    const formData = new FormData();
    for (const file of params.files) {
      formData.append('files', file);
    }
    formData.append('scope', params.scope);
    if (params.knowledgeBaseId) {
      formData.append('knowledgeBaseId', params.knowledgeBaseId);
    }
    if (params.projectName) {
      formData.append('projectName', params.projectName);
    }
    if (params.title) {
      formData.append('title', params.title);
    }

    const llmConfig = getStoredLlmConfig();
    const headers: Record<string, string> = {};
    if (llmConfig.apiKey.trim()) headers['x-llm-api-key'] = llmConfig.apiKey.trim();
    if (llmConfig.provider.trim()) headers['x-llm-provider'] = llmConfig.provider.trim();
    if (llmConfig.model.trim()) headers['x-llm-model'] = llmConfig.model.trim();

    const response = await fetch(`${BASE_URL}/rag/documents/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      let errorDetail = `HTTP ${response.status} (${response.statusText})`;
      try {
        const errBody = await response.json();
        if (errBody?.message) {
          errorDetail = Array.isArray(errBody.message)
            ? errBody.message.join('; ')
            : String(errBody.message);
        }
      } catch {
        // Fallback to HTTP status text
      }
      throw new Error(errorDetail);
    }

    return response.json() as Promise<UploadDocumentsResponse>;
  },

  ingestTextDocument(
    payload: IngestTextDocumentRequest,
  ): Promise<UploadedDocumentItemResult> {
    return request<UploadedDocumentItemResult>('/rag/documents/text', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  ingestCorpus(payload: IngestCorpusRequest = {}): Promise<IngestCorpusResponse> {
    return request<IngestCorpusResponse>('/rag/ingest/corpus', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  ingestLel(payload: IngestLelRequest): Promise<IngestLelResponse> {
    return request<IngestLelResponse>('/rag/ingest/lel', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  searchRag(payload: RagSearchRequest): Promise<RagSearchResponse> {
    return request<RagSearchResponse>('/rag/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  chatRag(payload: RagChatRequest): Promise<RagChatResponse> {
    return request<RagChatResponse>('/rag/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
