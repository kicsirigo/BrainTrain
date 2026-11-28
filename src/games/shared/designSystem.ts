export const GAME_COLORS = {
  surfaceLight: '#F5F7FA',
  surfaceDark: '#052937',
  cardBg: '#FFFFFF',
  cardBorder: '#D5E1EC',
  cardHover: '#EFF6FB',
  primary: '#8DD5E7',
  accent: '#0D77B5',
  buttonStart: '#168CCF',
  buttonEnd: '#0C6CA3',
  textPrimary: '#425278',
  textSecondary: '#537597',
  textMuted: '#88A0B8',
  mutedCell: '#E2E8F0',

  // Domain Accents (APP_BLUEPRINT.md §5.2)
  speed: '#F8C050',
  speedBg: '#FDF2DC',
  reasoning: '#79E0D6',
  reasoningBg: '#E4F8F6',
  attention: '#9275DF',
  attentionBg: '#E9E3F8',
  memory: '#66BBD8',
  memoryBg: '#E0F1F7',

  // Feedback Tokens
  correct: '#7ED321',
  correctBg: '#EEF9E1',
  warning: '#F5A623',
  warningBg: '#FEF4E2',
  error: '#D32125',
  errorBg: '#FDE8E8',

  // High-contrast accessible palette for colored game tokens
  palette: ['#0EA5E9', '#F59E0B', '#10B981', '#F43F5E', '#8B5CF6'] as const,
} as const;

export const GAME_FONT_FAMILY =
  'Gilroy, "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
export const GAME_MONO_FONT_FAMILY =
  '"Roboto Medium", "Roboto", ui-monospace, SFMono-Regular, Menlo, monospace';
