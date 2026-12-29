import React, { useState } from 'react';
import { Sparkles, CheckCircle } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../../store/useFinanceStore';
import { AIProvider } from '../../../types/finance';
import { DEFAULT_AI_MODELS } from '../../../services/aiService';

export const AISettingsSection: React.FC = () => {
  const { aiSettings, updateAISettings } = useFinanceStore(
    useShallow((s) => ({
      aiSettings: s.aiSettings,
      updateAISettings: s.updateAISettings,
    }))
  );

  const [provider, setProvider] = useState<AIProvider>(aiSettings.provider || 'gemini');
  const [apiKey, setApiKey] = useState(aiSettings.apiKey || '');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSaveAI = (e: React.FormEvent) => {
    e.preventDefault();
    updateAISettings({
      provider,
      apiKey: apiKey.trim(),
      model: DEFAULT_AI_MODELS[provider],
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="bg-surface rounded-2xl p-6 shadow-sm border border-line space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-ink-1 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <span>AI Assistant Settings (BYOK)</span>
        </h3>
        {saveSuccess && (
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Saved!</span>
          </span>
        )}
      </div>

      <form onSubmit={handleSaveAI} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
              AI Provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as AIProvider)}
              className="w-full py-2.5 px-3 bg-sunken border border-line rounded-xl text-sm font-semibold text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="gemini">Google Gemini (Recommended Free Tier)</option>
              <option value="openai">OpenAI (ChatGPT)</option>
              <option value="anthropic">Anthropic (Claude)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
              API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste API Key..."
              className="w-full py-2.5 px-3 bg-sunken border border-line rounded-xl text-sm font-mono text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="press px-5 py-2.5 min-h-[44px] bg-primary hover:opacity-95 text-on-primary shadow-xs rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            Update AI Key
          </button>
        </div>
      </form>
    </div>
  );
};
