import { describe, expect, it } from 'vitest';
import {
  buildCopilotSystemContext,
  extractAnthropicSSEToken,
  extractGeminiSSEToken,
  extractOpenAISSEToken,
  parseSSEBuffer,
  redactPersonalNames,
} from '../../services/aiStreaming';
import { parseNaturalLanguageTransaction } from '../nlQuickAdd';
import type { FinancialAggregates } from '../../services/aiService';

describe('AI Streaming, PII Redaction & Natural-Language Quick-Add', () => {
  it('redacts personal contact and merchant names case-insensitively', () => {
    const masked = redactPersonalNames('Paid Amit Sharma and Swiggy for dinner with amit.', [
      'Amit Sharma',
      'Amit',
      'Swiggy',
    ]);
    expect(masked).toBe('Paid [REDACTED] and [REDACTED] for dinner with [REDACTED].');
  });

  it('strips sensitive names from copilot system context when redactPII is enabled', () => {
    const aggregates: FinancialAggregates = {
      currentMonthName: 'December 2026',
      monthlyIncome: 100000,
      monthlyExpenses: 40000,
      netSavings: 60000,
      savingsRate: 60,
      categorySpending: [{ category: 'Food & Dining', spent: 8000 }],
      emergencyFund: { target: 240000, saved: 120000, monthsCovered: 3, targetMonths: 6 },
      investments: { totalInvested: 300000, currentValue: 350000, totalGainLoss: 50000, gainLossPercent: 16.7, breakdown: [] },
      goals: [{ name: 'Trip with Priya', target: 100000, saved: 40000, percentComplete: 40 }],
    };

    const redacted = buildCopilotSystemContext(aggregates, {
      redactPII: true,
      sensitiveNames: ['Priya'],
    });
    expect(redacted).not.toContain('Priya');
    expect(redacted).toContain('[REDACTED]');
  });

  it('parses SSE chunks across Gemini, OpenAI, and Anthropic formats', () => {
    const payloads: string[] = [];
    const remainder = parseSSEBuffer(
      'data: {"candidates":[{"content":{"parts":[{"text":"Hello"}]}}]}\n\ndata: [DONE]\ndata: {"partial":',
      (p) => payloads.push(p)
    );
    expect(payloads).toHaveLength(1);
    expect(remainder).toBe('data: {"partial":');
    expect(extractGeminiSSEToken(JSON.parse(payloads[0]))).toBe('Hello');
    expect(extractOpenAISSEToken({ choices: [{ delta: { content: ' World' } }] })).toBe(' World');
    expect(extractAnthropicSSEToken({ type: 'content_block_delta', delta: { text: '!' } })).toBe('!');
  });

  it('parses natural-language quick-add expenses and income', () => {
    const food = parseNaturalLanguageTransaction('640 swiggy food');
    expect(food).not.toBeNull();
    expect(food?.amount).toBe(640);
    expect(food?.type).toBe('debit');
    expect(food?.category).toBe('Food & Dining');

    const salary = parseNaturalLanguageTransaction('salary 85000');
    expect(salary).not.toBeNull();
    expect(salary?.amount).toBe(85000);
    expect(salary?.type).toBe('credit');

    const card = parseNaturalLanguageTransaction('spent 1,250 uber cab cc');
    expect(card).not.toBeNull();
    expect(card?.amount).toBe(1250);
    expect(card?.paymentMethod).toBe('Credit Card');

    expect(parseNaturalLanguageTransaction('500')).toBeNull();
    expect(parseNaturalLanguageTransaction('hi')).toBeNull();
  });
});
