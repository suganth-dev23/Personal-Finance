import type { AISettings } from '../types/finance';
import { formatINR } from '../utils/currency';
import { resolveAIModel, type FinancialAggregates } from './aiService';

export interface AIChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Masks known personal contact or merchant names before sending prompt payloads to BYOK AI providers.
 */
export function redactPersonalNames(text: string, sensitiveNames: readonly string[]): string {
  if (!text || sensitiveNames.length === 0) return text;
  const cleaned = Array.from(
    new Set(
      sensitiveNames
        .map((n) => n.trim())
        .filter((n) => n.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  let result = text;
  for (const name of cleaned) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    result = result.replace(regex, '[REDACTED]');
  }
  return result;
}

export function buildCopilotSystemContext(
  aggregates: FinancialAggregates,
  options?: { redactPII?: boolean; sensitiveNames?: readonly string[] }
): string {
  const cats = (aggregates.categorySpending || [])
    .slice(0, 8)
    .map((c) => `- ${c.category}: ${formatINR(c.spent)}${c.budget ? ` / budget ${formatINR(c.budget)}` : ''}`)
    .join('\n');

  const goals = (aggregates.goals || [])
    .map((g) => `- ${g.name}: ${formatINR(g.saved)} / ${formatINR(g.target)} (${Math.round(g.percentComplete)}%)`)
    .join('\n');

  const raw = [
    'You are DhanVeda Copilot, a concise Indian personal finance advisor (INR ₹, 80C/80D/NPS, SIPs, emergency funds).',
    'Answer the user directly using their computed summary below. Never fabricate figures.',
    `Month: ${aggregates.currentMonthName}`,
    `Income: ${formatINR(aggregates.monthlyIncome)} | Expenses: ${formatINR(aggregates.monthlyExpenses)} | Net: ${formatINR(aggregates.netSavings)} (${aggregates.savingsRate.toFixed(1)}% savings rate)`,
    `Emergency Fund: ${formatINR(aggregates.emergencyFund.saved)} / ${formatINR(aggregates.emergencyFund.target)} (${aggregates.emergencyFund.monthsCovered.toFixed(1)} months)`,
    `Investments: ${formatINR(aggregates.investments.currentValue)} (invested ${formatINR(aggregates.investments.totalInvested)})`,
    cats ? `Top Spending:\n${cats}` : 'Top Spending: none logged yet.',
    goals ? `Goals:\n${goals}` : 'Goals: none set yet.',
  ].join('\n');

  return options?.redactPII && options.sensitiveNames?.length
    ? redactPersonalNames(raw, options.sensitiveNames)
    : raw;
}

/**
 * Parses an SSE text chunk buffer, calling `onData` with each complete `data:` payload.
 * Returns the remaining incomplete trailing line buffer.
 */
export function parseSSEBuffer(buffer: string, onData: (payload: string) => void): string {
  const lines = buffer.split(/\r?\n/);
  const remainder = lines.pop() ?? '';
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const payload = trimmed.slice(5).trim();
    if (payload && payload !== '[DONE]') {
      onData(payload);
    }
  }
  return remainder;
}

async function readSSEStream(
  response: Response,
  extractToken: (json: Record<string, unknown>) => string | null,
  onToken: (chunk: string) => void
): Promise<string> {
  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text();
    let full = '';
    parseSSEBuffer(`${text}\n`, (payload) => {
      try {
        const parsed = JSON.parse(payload) as Record<string, unknown>;
        const tok = extractToken(parsed);
        if (tok) {
          full += tok;
          onToken(tok);
        }
      } catch {
        // Ignore malformed SSE fragments
      }
    });
    return full;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    buffer = parseSSEBuffer(buffer, (payload) => {
      try {
        const parsed = JSON.parse(payload) as Record<string, unknown>;
        const tok = extractToken(parsed);
        if (tok) {
          full += tok;
          onToken(tok);
        }
      } catch {
        // Ignore non-JSON keepalive lines
      }
    });
  }
  if (buffer.trim()) {
    parseSSEBuffer(`${buffer}\n`, (payload) => {
      try {
        const parsed = JSON.parse(payload) as Record<string, unknown>;
        const tok = extractToken(parsed);
        if (tok) {
          full += tok;
          onToken(tok);
        }
      } catch {
        // Ignore trailing non-JSON
      }
    });
  }
  return full;
}

export function extractGeminiSSEToken(json: Record<string, unknown>): string | null {
  const candidates = json.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  return candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

export function extractOpenAISSEToken(json: Record<string, unknown>): string | null {
  const choices = json.choices as Array<{ delta?: { content?: string } }> | undefined;
  return choices?.[0]?.delta?.content ?? null;
}

export function extractAnthropicSSEToken(json: Record<string, unknown>): string | null {
  if (json.type === 'content_block_delta') {
    const delta = json.delta as { text?: string } | undefined;
    return delta?.text ?? null;
  }
  return null;
}

export interface StreamChatParams {
  settings: AISettings;
  messages: AIChatMessage[];
  aggregates: FinancialAggregates;
  sensitiveNames?: readonly string[];
  onToken: (delta: string) => void;
  signal?: AbortSignal;
  fetchFn?: typeof fetch;
}

export async function streamAIChat({
  settings,
  messages,
  aggregates,
  sensitiveNames = [],
  onToken,
  signal,
  fetchFn = fetch,
}: StreamChatParams): Promise<string> {
  const { provider, apiKey, model, redactPII } = settings;
  const trimmedKey = apiKey?.trim();
  if (!trimmedKey) {
    throw new Error(`API key for ${provider.toUpperCase()} is missing.`);
  }

  const systemPrompt = buildCopilotSystemContext(aggregates, { redactPII, sensitiveNames });
  const sanitizedMessages: AIChatMessage[] = messages.map((m) => ({
    role: m.role,
    content: redactPII ? redactPersonalNames(m.content, sensitiveNames) : m.content,
  }));
  const selectedModel = resolveAIModel(provider, model);

  if (provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:streamGenerateContent?alt=sse`;
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': trimmedKey },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: sanitizedMessages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        generationConfig: { temperature: 0.6, maxOutputTokens: 1200 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini streaming error (HTTP ${res.status})`);
    return readSSEStream(res, extractGeminiSSEToken, onToken);
  }

  if (provider === 'openai') {
    const res = await fetchFn('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${trimmedKey}` },
      signal,
      body: JSON.stringify({
        model: selectedModel,
        stream: true,
        messages: [{ role: 'system', content: systemPrompt }, ...sanitizedMessages],
        temperature: 0.6,
        max_tokens: 1200,
      }),
    });
    if (!res.ok) throw new Error(`OpenAI streaming error (HTTP ${res.status})`);
    return readSSEStream(res, extractOpenAISSEToken, onToken);
  }

  if (provider === 'anthropic') {
    const res = await fetchFn('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': trimmedKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      signal,
      body: JSON.stringify({
        model: selectedModel,
        stream: true,
        max_tokens: 1200,
        system: systemPrompt,
        messages: sanitizedMessages,
      }),
    });
    if (!res.ok) throw new Error(`Anthropic streaming error (HTTP ${res.status})`);
    return readSSEStream(res, extractAnthropicSSEToken, onToken);
  }

  throw new Error(`Unsupported AI provider: ${provider}`);
}
