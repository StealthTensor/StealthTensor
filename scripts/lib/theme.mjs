// Two chosen palettes, not one inverted. The accent is the only colour and
// always marks the one thing that matters in a panel.
const NEUTRALS = {
  dark: {
    ground: '#0b0c0e',
    frame: '#4a505a', // between panels
    rule: '#24282e', // inside a panel
    ink: '#f2f4f7',
    quiet: '#9aa1ab',
    mid: '#8a919c',
    dim: '#383d45',
  },
  light: {
    ground: '#ffffff',
    frame: '#b4bac3',
    rule: '#e6e8ec',
    ink: '#14171c',
    quiet: '#5c636e',
    mid: '#7d8591',
    dim: '#ccd1d8',
  },
};

export const ACCENTS = {
  electric: { dark: '#3b74ff', light: '#1447ff' },
  sky: { dark: '#5cc8ff', light: '#0091e0' },
};

/** Both themes wearing one accent. */
export function themesFor(name) {
  const accent = ACCENTS[name];
  if (!accent) throw new Error(`Unknown accent "${name}". Choose one of: ${Object.keys(ACCENTS).join(', ')}`);
  return Object.fromEntries(Object.entries(NEUTRALS).map(([mode, tones]) => [mode, { ...tones, accent: accent[mode] }]));
}
