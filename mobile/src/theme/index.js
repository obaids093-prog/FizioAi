export const COLORS = {
  // Primary Emerald-Teal system
  primary: '#1F8F7E',
  primaryContainer: '#166E61', // Dark teal for crisp white text (WCAG AA >= 5.9:1)
  primaryDepth: '#0E4C43', // Deep 3D tactile button base lip
  onPrimary: '#FFFFFF',
  onPrimaryDark: '#12363A',
  primaryTint: '#D9F3EE',
  primaryTintStrong: '#BDE8DC',

  // Secondary Coral-Peach system
  secondary: '#FF7F61',
  onSecondary: '#12363A', // Deep teal-navy on coral for WCAG AA (5.5:1)
  coral: '#FF7F61',
  coralDark: '#E5694D',
  coralDepth: '#C94E32', // Deep 3D tactile coral base lip
  coralSoft: '#FFE8E2',
  coralText: '#8C2914',
  peach: '#FFD9C2',
  peachStrong: '#FFC4A8',

  // Ambient surfaces & 3D Tactile Bento
  bg: '#F4F8F7',
  bgCanvas: '#F4F8F7',
  bgMint: '#BDE8DC',
  bgAqua: '#D9F3EE',
  bgPeach: '#FFD9C2',
  bgCoralPeach: '#FFC4A8',
  surfaceLowest: '#FFFFFF',
  surfaceLow: '#EDF5F3',
  card: 'rgba(255, 255, 255, 0.92)',
  glass: 'rgba(255, 255, 255, 0.86)',
  glassStrong: 'rgba(255, 255, 255, 0.96)',
  glassBorder: '#D5E6E3',
  glassDepth: '#C2DBD5',
  outlineVariant: '#D5E6E3',
  bevelHighlight: 'rgba(255, 255, 255, 0.96)',
  bevelBottom: 'rgba(18, 54, 58, 0.10)',

  // Typography & outlines (WCAG AA on Bento cards & mint-peach)
  text: '#12363A',
  muted: '#36585B',
  outline: 'rgba(68, 102, 105, 0.24)',
  outlineMint: '#BDE8DC',
  shadow: '#12363A',

  // Semantic states
  error: '#FF7F61',
  errorSoft: '#FFE8E2',
  errorBorder: 'rgba(255, 127, 97, 0.45)',
  errorText: '#8C2914',
  whatsapp: '#166E61',
};

export const GRADIENTS = {
  mintToPeach: ['#BDE8DC', '#D9F3EE', '#FFD9C2', '#FFC4A8'],
  mintToPeachLocations: [0, 0.36, 0.74, 1],
  tealButton: ['#1F8F7E', '#166E61'],
  coralButton: ['#FF947A', '#FF7F61'],
};

export const RADIUS = {
  sm: 12,
  md: 20,
  lg: 24,
  card: 28,
  pill: 9999,
};

export const FONTS = {
  regular: 'Sora_400Regular',
  semiBold: 'Sora_600SemiBold',
  bold: 'Sora_700Bold',
  extraBold: 'Sora_800ExtraBold',
  urduRegular: 'NotoNastaliqUrdu_400Regular',
  urduBold: 'NotoNastaliqUrdu_700Bold',
};

export const BODY_AREAS = [
  { id: 'knee', en: 'Knee', ur: 'گھٹنا' },
  { id: 'back', en: 'Lower Back', ur: 'کمر' },
  { id: 'shoulder', en: 'Shoulder', ur: 'کندھا' },
  { id: 'neck', en: 'Neck', ur: 'گردن' },
  { id: 'ankle', en: 'Ankle & Foot', ur: 'ٹخنہ' },
  { id: 'wrist', en: 'Wrist & Hand', ur: 'کلائی' },
];

export function getBodyAreaLabel(area, isUr = false) {
  const key = String(area || 'general').toLowerCase();
  const match = BODY_AREAS.find((item) => item.id === key);
  if (match) return isUr ? match.ur : match.en.toUpperCase();
  return isUr ? 'عمومی' : key.toUpperCase();
}

export function getPlanStatusText(status, isUr = false, isArchived = false) {
  if (isArchived) return isUr ? 'آرکائیو' : 'ARCHIVED';
  const norm = String(status || 'draft').toLowerCase();
  if (norm === 'approved') return isUr ? 'تصدیق شدہ' : 'APPROVED';
  if (norm === 'draft') return isUr ? 'مسودہ' : 'DRAFT';
  return isUr ? norm : norm.toUpperCase();
}
