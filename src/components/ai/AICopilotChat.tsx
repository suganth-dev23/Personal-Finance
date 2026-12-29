import React, { useMemo, useRef, useState } from 'react';
import { Bot, Send, ShieldCheck, Square, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { streamAIChat, type AIChatMessage } from '../../services/aiStreaming';
import { Card } from '../ui';

export const AICopilotChat: React.FC = () => {
  const { aiSettings, contacts, transactions, getAggregatesForAI } = useFinanceStore(
    useShallow((s) => ({
      aiSettings: s.aiSettings,
      contacts: s.contacts,
      transactions: s.transactions,
      getAggregatesForAI: s.getAggregatesForAI,
    }))
  );

  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const sensitiveNames = useMemo(() => {
    const set = new Set<string>();
    for (const c of contacts) if (c.name) set.add(c.name);
    for (const t of transactions) {
      if (t.person) set.add(t.person);
    }
    return Array.from(set);
  }, [contacts, transactions]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt || isStreaming) return;
    if (!aiSettings.apiKey?.trim()) {
      setError('Configure your BYOK API key above to chat with DhanVeda Copilot.');
      return;
    }

    const userMsg: AIChatMessage = { role: 'user', content: prompt };
    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, { role: 'assistant', content: '' }]);
    setInput('');
    setError(null);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamAIChat({
        settings: aiSettings,
        messages: nextHistory,
        aggregates: getAggregatesForAI(),
        sensitiveNames,
        signal: controller.signal,
        onToken: (delta) => {
          setMessages((prev) => {
            if (prev.length === 0) return prev;
            const copy = [...prev];
            const last = copy[copy.length - 1];
            copy[copy.length - 1] = { ...last, content: last.content + delta };
            return copy;
          });
        },
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      setError(err instanceof Error ? err.message : 'Streaming failed. Check your API key.');
      setMessages(nextHistory);
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  return (
    <Card variant="surface" padding="md" className="rounded-xl border border-line space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary-tint text-primary flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink-1">Copilot Follow-Up Q&amp;A (Streaming)</h3>
            <p className="text-xs text-ink-3 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-positive" />
              <span>
                {aiSettings.redactPII
                  ? 'PII redaction ON — contact & merchant names masked'
                  : 'Grounded in your computed summary only'}
              </span>
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              setMessages([]);
              setError(null);
            }}
            aria-label="Clear chat history"
            className="p-1.5 rounded-lg text-ink-3 hover:text-negative hover:bg-negative-tint transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {messages.length > 0 && (
        <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
          {messages.map((msg, idx) => (
            <div
              key={`${msg.role}-${idx}`}
              className={`p-3 rounded-xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-primary-tint text-ink-1 ml-8 border border-primary/20'
                  : 'bg-sunken text-ink-1 mr-8 border border-line'
              }`}
            >
              {msg.content || (isStreaming && idx === messages.length - 1 ? 'Thinking...' : '')}
            </div>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-negative bg-negative-tint border border-negative/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <form onSubmit={handleSend} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. How can I reach 6 months emergency runway faster?"
          className="flex-1 rounded-lg border border-line bg-sunken px-3.5 py-2 text-xs sm:text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            aria-label="Stop streaming"
            className="px-3.5 py-2 rounded-xl bg-negative text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="px-4 py-2 rounded-xl bg-primary hover:opacity-95 disabled:opacity-50 text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-opacity"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        )}
      </form>
    </Card>
  );
};
