/** Design tokens. Source of truth for every client; see docs/architecture/05-design-system.md. */

export const color = {
  light: {
    canvas: '#F5F5F2',
    surface: '#FFFFFF',
    sunken: '#ECECE7',
    text: '#17191C',
    'text-secondary': '#565B63',
    'text-tertiary': '#636871',
    accent: '#2456C4',
    'accent-hover': '#1D479F',
    'on-accent': '#FFFFFF',
    'accent-soft': '#E6EDFB',
    positive: '#1B7348',
    warning: '#8F5300',
    negative: '#B3322B',
    border: '#DCDCD6',
    'border-control': '#83878F',
  },
  dark: {
    canvas: '#0E1013',
    surface: '#181B20',
    sunken: '#22262D',
    text: '#F1F2F4',
    'text-secondary': '#B0B5BE',
    'text-tertiary': '#9399A3',
    accent: '#8FB2FF',
    'accent-hover': '#B0C8FF',
    'on-accent': '#0D1A38',
    'accent-soft': '#1C2A4A',
    positive: '#66CB95',
    warning: '#EDB258',
    negative: '#FF8F87',
    border: '#2C3139',
    'border-control': '#727883',
  },
} as const

export type ColorToken = keyof (typeof color)['light']

/** [size, line height, weight] in px on web, pt on iOS. */
export const type = {
  display: { web: [48, 54, 600], ios: [40, 46, 600] },
  'title-1': { web: [30, 38, 700], ios: [28, 34, 700] },
  'title-2': { web: [22, 30, 600], ios: [22, 28, 600] },
  headline: { web: [16, 24, 600], ios: [17, 22, 600] },
  body: { web: [16, 24, 400], ios: [17, 22, 400] },
  callout: { web: [14, 20, 400], ios: [15, 20, 400] },
  caption: { web: [12, 16, 400], ios: [13, 18, 400] },
} as const

export const radius = { control: 8, card: 12, sheet: 20 } as const
export const duration = { feedback: 120, change: 220, sheet: 320 } as const
