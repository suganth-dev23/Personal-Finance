import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Bot, Send, ShieldCheck, Square, Trash2, Sparkles } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { streamAIChat, type AIChatMessage } from '../../services/aiStreaming';
import { Card } from '../ui';
import { SPRING_FLUID } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

const PROMPT_CHIPS = [
  'How can I reach 6 months runway faster?',
  'Where can I trim 15% of monthly spend?',
  'Am I maximizing 80C & NPS deductions?',
  'Suggest a realistic SIP step-up plan',
];

export const AICopilotChat: React.FC = () => {
  const reduced = useReducedMotion();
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

  const sendPrompt = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || isStreaming) return;
    if (!aiSettings.apiKey?.trim()) {
      setError('Configure your BYOK API key in the Executive Report tab to chat with DhanVeda Copilot.');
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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <Card variant="surface" padding="md" className="rounded-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary-tint text-primary flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink-1">DhanVeda Copilot Chat</h3>
            <p className="text-xs text-ink-3">Streaming private Q&amp;A grounded in your summary aggregates</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${
              aiSettings.redactPII
                ? 'bg-positive-tint text-positive border-positive/25'
                : 'bg-sunken text-ink-2 border-line'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{aiSettings.redactPII ? 'PII Shield ON' : 'Aggregates Only'}</span>
          </span>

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
      </div>

      {/* 1-Tap Prompt Chips */}
      {messages.length === 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-reward" />
            <span>Quick prompts</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {PROMPT_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void sendPrompt(chip)}
                className="px-3 py-1.5 rounded-full bg-sunken hover:bg-primary-tint border border-line hover:border-primary/30 text-xs font-medium text-ink-2 hover:text-primary transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Animated Message Stream */}
      {messages.length > 0 && (
        <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => {
              const isLastAssistant =
                isStreaming && msg.role === 'assistant' && idx === messages.length - 1;
              return (
                <m.div
                  key={`${msg.role}-${idx}`}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={reduced ? { duration: 0 } : SPRING_FLUID}
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-primary-tint text-ink-1 ml-8 border border-primary/20'
                      : 'surface-sunken text-ink-1 mr-8'
                  }`}
                >
                  {msg.content}
                  {isLastAssistant && (
                    <m.span
                      aria-hidden="true"
                      animate={reduced ? undefined : { opacity: [0.25, 1, 0.25] }}
                      transition={{ duration: 1.05, repeat: Infinity, ease: 'easeInOut' }}
                      className="inline-block w-2 h-3.5 ml-1 rounded-xs bg-primary align-middle"
                    />
                  )}
                </m.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-negative bg-negative-tint border border-negative/30 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <form onSubmit={handleSend} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. How can I reach 6 months emergency runway faster?"
          className="flex-1 rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-xs sm:text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            aria-label="Stop streaming"
            className="px-3.5 py-2.5 rounded-xl bg-negative text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="px-4 py-2.5 rounded-xl bg-primary hover:opacity-95 disabled:opacity-50 text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-opacity"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        )}
      </form>
    </Card>
  );
};
