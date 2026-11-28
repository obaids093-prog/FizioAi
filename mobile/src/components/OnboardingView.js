import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import Logo from './Logo';
import ScaleButton from './ScaleButton';

const SLIDES = [
  {
    icon: 'mic',
    titleEn: 'Speak once, build a plan',
    titleUr: 'اپنی ہدایات بولیں یا لکھیں',
    descEn: 'Record or type physiotherapy instructions in seconds. AI turns them into clear steps, sets, and safety notes.',
    descUr: 'فزیوتھراپسٹ چند سیکنڈ میں مریض کے لیے ورزش کی ہدایات ریکارڈ یا تحریر کریں۔',
  },
  {
    icon: 'language',
    titleEn: 'Clear Urdu & English Plans',
    titleUr: 'آسان اردو اور انگلش پلان',
    descEn: 'AI converts instructions into simple home steps with clear pain stop warnings.',
    descUr: 'AI ہدایات کو آسان اردو، تصاویر اور درد کی احتیاطی وارننگ کے ساتھ پلان میں بدلتا ہے۔',
  },
  {
    icon: 'logo-whatsapp',
    titleEn: 'Approve & Share via WhatsApp',
    titleUr: 'تصدیق کریں اور واٹس ایپ پر بھیجیں',
    descEn: 'Physios review and approve first, then patients open and listen from home.',
    descUr: 'فزیوتھراپسٹ کی تصدیق کے بعد مریض واٹس ایپ لنک سے گھر بیٹھے سن اور دیکھ سکتے ہیں۔',
  },
];

export default function OnboardingView({ lang = 'en', onToggleLang, onFinish }) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isUr = lang === 'ur';

  return (
    <View style={styles.root}>
      <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <Logo size={40} onDark />
            <Text style={styles.brand}>FizioAI</Text>
          </View>
          <View style={styles.topActions}>
            {onToggleLang && (
              <ScaleButton
                style={styles.pillBtn}
                onPress={onToggleLang}
                accessibilityLabel="Toggle language EN or Urdu"
              >
                <Ionicons name="language" size={22} color="#fff" />
                <Text style={styles.pillText}>EN | اردو</Text>
              </ScaleButton>
            )}
            <ScaleButton
              style={styles.pillBtn}
              onPress={onFinish}
              accessibilityLabel="Skip onboarding"
            >
              <Text style={styles.pillText}>{t(lang, 'skip')}</Text>
            </ScaleButton>
          </View>
        </View>
        <Text style={styles.stepLabel}>
          {`${String(index + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`}
        </Text>
      </View>

      <View style={[styles.body, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name={slide.icon} size={52} color={COLORS.primary} />
          </View>
          <Text style={[styles.title, isUr && styles.urdu]}>{isUr ? slide.titleUr : slide.titleEn}</Text>
          <Text style={[styles.desc, isUr && styles.urdu]}>{isUr ? slide.descUr : slide.descEn}</Text>

          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>
        </View>

        <View style={styles.btnRow}>
          {index > 0 && (
            <ScaleButton
              style={[styles.secondaryBtn, { flex: 1 }]}
              onPress={() => setIndex(index - 1)}
              accessibilityLabel="Previous slide"
            >
              <Text style={styles.secondaryText}>{t(lang, 'back')}</Text>
            </ScaleButton>
          )}

          <ScaleButton
            style={[styles.primaryBtn, { flex: index > 0 ? 2 : 1 }]}
            onPress={() => (index < SLIDES.length - 1 ? setIndex(index + 1) : onFinish())}
            accessibilityLabel={index < SLIDES.length - 1 ? 'Next slide' : 'Get started'}
          >
            <Text style={styles.primaryText}>
              {index < SLIDES.length - 1 ? t(lang, 'next') : t(lang, 'getStarted')}
            </Text>
          </ScaleButton>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  hero: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingBottom: 34,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { fontFamily: FONTS.extraBold, fontSize: 22, color: '#fff' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pillBtn: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pillText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 13 },
  stepLabel: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.primaryTint, marginTop: 12 },
  body: { flex: 1, paddingHorizontal: 18, justifyContent: 'space-between' },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 28,
    marginTop: -20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 3,
    shadowColor: '#101A3A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  iconWrap: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontFamily: FONTS.extraBold, fontSize: 22, color: COLORS.text, textAlign: 'center', marginBottom: 10 },
  desc: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.muted, textAlign: 'center', lineHeight: 24 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  dots: { flexDirection: 'row', gap: 8, marginTop: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.outline },
  dotActive: { width: 24, backgroundColor: COLORS.primary },
  btnRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  primaryBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  secondaryBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 16 },
});
