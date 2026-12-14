import type { AISettings } from '../types'

export function hasKey(ai: AISettings | undefined): boolean {
  if (!ai) return false
  if (ai.provider === 'gemini') return !!ai.geminiKey
  if (ai.provider === 'anthropic') return !!ai.anthropicKey
  if (ai.provider === 'openai') return !!ai.openaiKey
  return false
}
