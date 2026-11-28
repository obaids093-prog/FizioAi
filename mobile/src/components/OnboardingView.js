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
    badgeEn: 'Voice & Text Capture',
    badgeUr: 'آواز اور تحریر',
    titleEn: 'Speak once, build a plan',
    titleUr: 'اپنی ہدایات بولیں یا لکھیں',
    descEn: 'Record or type physiotherapy instructions in seconds. AI turns them into clear steps, sets, and safety notes.',
    descUr: 'فزیوتھراپسٹ چند سیکنڈ میں مریض کے لیے ورزش کی ہدایات ریکارڈ یا تحریر کریں۔',
  },
  {
    icon: 'language',
    badgeEn: 'Bilingual Guidance',
    badgeUr: 'آسان اردو اور انگلش',
    titleEn: 'Clear Urdu & English Plans',
    titleUr: 'آسان اردو اور انگلش پلان',
    descEn: 'AI converts instructions into simple home steps with clear pain stop warnings for every exercise.',
    descUr: 'AI ہدایات کو آسان اردو، تصاویر اور درد کی احتیاطی وارننگ کے ساتھ پلان میں بدلتا ہے۔',
  },
  {
    icon: 'logo-whatsapp',
    badgeEn: 'Instant Home Care',
    badgeUr: 'واٹس ایپ شیئرنگ',
    titleEn: 'Approve & Share via WhatsApp',
    titleUr: 'تصدیق کریں اور واٹس ایپ پر بھیجیں',
    descEn: 'Physios review and approve first, then patients open and listen from home with one tap.',
    descUr: 'فزیوتھراپسٹ کی تصدیق کے بعد مریض واٹس ایپ لنک سے گھر بیٹھے سن اور دیکھ سکتے ہیں۔',
  },
];

export default function OnboardingView({ lang = 'en', onToggleLang, onFinish }) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isUr = lang === 'ur';
  const isLast = index === SLIDES.length - 1;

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
                <Ionicons name="language" size={20} color="#fff" />
                <Text style={styles.pillText}>EN | اردو</Text>
              </ScaleButton>
            )}
            <ScaleButton
              style={styles.skipPill}
              onPress={onFinish}
              accessibilityLabel="Skip onboarding"
            >
              <Text style={styles.pillText}>{t(lang, 'skip')}</Text>
              <Ionicons name="chevron-forward" size={16} color="#fff" />
            </ScaleButton>
          </View>
        </View>

        <View style={styles.progressRow}>
          <Text style={styles.stepLabel}>
            {`${String(index + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`}
          </Text>
          <View style={styles.stepPills}>
            {SLIDES.map((_, i) => (
              <View key={i} style={[styles.stepBar, i <= index && styles.stepBarActive]} />
            ))}
          </View>
        </View>
      </View>

      <View style={[styles.body, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.card}>
          <View style={styles.outerRing}>
            <View style={styles.iconWrap}>
              <Ionicons name={slide.icon} size={46} color="#fff" />
            </View>
          </View>

          <View style={styles.featureBadge}>
            <Text style={styles.featureBadgeText}>{isUr ? slide.badgeUr : slide.badgeEn}</Text>
          </View>

          <Text style={[styles.title, isUr && styles.urdu]}>{isUr ? slide.titleUr : slide.titleEn}</Text>
          <Text style={[styles.desc, isUr && styles.urdu]}>{isUr ? slide.descUr : slide.descEn}</Text>
        </View>

        <View style={styles.footerActions}>
          <ScaleButton
            style={styles.primaryBtn}
            onPress={() => (!isLast ? setIndex(index + 1) : onFinish())}
            accessibilityLabel={!isLast ? 'Next slide' : 'Get started'}
          >
            <Text style={styles.primaryText}>
              {!isLast ? t(lang, 'next') : t(lang, 'getStarted')}
            </Text>
            <Ionicons name={!isLast ? 'arrow-forward' : 'checkmark-circle'} size={20} color="#fff" />
          </ScaleButton>

          <View style={styles.subActionRow}>
            {index > 0 ? (
              <ScaleButton
                style={styles.softPillBtn}
                onPress={() => setIndex(index - 1)}
                accessibilityLabel="Previous slide"
              >
                <Ionicons name="arrow-back" size={18} color={COLORS.primary} />
                <Text style={styles.softPillText}>{t(lang, 'back')}</Text>
              </ScaleButton>
            ) : (
              <View />
            )}

            <ScaleButton
              style={styles.softPillBtn}
              onPress={onFinish}
              accessibilityLabel="Skip to login"
            >
              <Text style={styles.softPillText}>{isUr ? 'لاگ ان پر جائیں' : 'Go to Sign In'}</Text>
              <Ionicons name="log-in-outline" size={18} color={COLORS.primary} />
            </ScaleButton>
          </View>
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
    paddingBottom: 38,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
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
  skipPill: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.24)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pillText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 13 },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 12 },
  stepLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.primaryTint },
  stepPills: { flex: 1, flexDirection: 'row', gap: 6 },
  stepBar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
  stepBarActive: { backgroundColor: '#fff' },
  body: { flex: 1, paddingHorizontal: 18, justifyContent: 'space-between' },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 28,
    padding: 28,
    marginTop: -22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 6,
    shadowColor: '#101A3A',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  outerRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  featureBadge: {
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 12,
  },
  featureBadgeText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.primary },
  title: { fontFamily: FONTS.extraBold, fontSize: 22, color: COLORS.text, textAlign: 'center', marginBottom: 10 },
  desc: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.muted, textAlign: 'center', lineHeight: 24 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  footerActions: { gap: 12 },
  primaryBtn: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  subActionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  softPillBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 23,
    backgroundColor: COLORS.primaryTint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  softPillText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 13 },
});
