import React, { useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import Logo from './Logo';
import GradientBackground from './GradientBackground';
import GlassCard from './GlassCard';
import PrimaryButton from './PrimaryButton';
import ScaleButton from './ScaleButton';

const SLIDES = [
  {
    icon: 'mic',
    accentBg: COLORS.coral,
    accentFg: COLORS.text,
    ringColor: 'rgba(255, 127, 97, 0.22)',
    badgeEn: 'Voice & Text Capture',
    badgeUr: 'آواز اور تحریر',
    leadEn: 'Capture ',
    highlightEn: 'Clinic Plans',
    tailEn: ' in Seconds',
    titleUr: 'چند سیکنڈ میں کلینک پلان بنائیں',
    descEn: 'Speak or type exercise steps once. FizioAI formats sets, hold timers, and pain stop rules automatically.',
    descUr: 'فزیوتھراپسٹ چند سیکنڈ میں مریض کے لیے ورزش کی ہدایات ریکارڈ یا تحریر کریں۔',
  },
  {
    icon: 'language',
    accentBg: COLORS.primaryContainer,
    accentFg: '#FFFFFF',
    ringColor: 'rgba(31, 143, 126, 0.20)',
    badgeEn: 'Bilingual Guidance',
    badgeUr: 'آسان اردو اور انگلش',
    leadEn: 'Bilingual ',
    highlightEn: 'Urdu & English',
    tailEn: ' Care',
    titleUr: 'آسان اردو اور انگلش پلان',
    descEn: 'Patients follow daily steps in plain Urdu and English with voice playback and clear pain warnings.',
    descUr: 'AI ہدایات کو آسان اردو، تصاویر اور درد کی احتیاطی وارننگ کے ساتھ پلان میں بدلتا ہے۔',
  },
  {
    icon: 'logo-whatsapp',
    accentBg: COLORS.primaryContainer,
    accentFg: '#FFFFFF',
    ringColor: 'rgba(31, 143, 126, 0.22)',
    badgeEn: 'Direct Home Sharing',
    badgeUr: 'واٹس ایپ شیئرنگ',
    leadEn: 'Approve & ',
    highlightEn: 'Share',
    tailEn: ' via WhatsApp',
    titleUr: 'تصدیق کریں اور واٹس ایپ پر بھیجیں',
    descEn: 'Review and approve every draft first, then send a private WhatsApp link patients can open without logging in.',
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
    <GradientBackground>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bgMint} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.wrap,
          {
            paddingTop: Math.max(insets.top, 10) + 12,
            paddingBottom: Math.max(insets.bottom, 20) + 20,
          },
        ]}
      >
        {/* Top Glass Header: Logo + Language Pill + Skip Pill */}
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <Logo size={40} />
            <Text style={styles.brand}>
              Fizio<Text style={{ color: COLORS.primary }}>AI</Text>
            </Text>
          </View>

          <View style={styles.topActions}>
            {onToggleLang && (
              <GlassCard variant="pill" radius={22} contentStyle={styles.langTrack}>
                <ScaleButton
                  style={[styles.langChip, lang === 'en' && styles.langChipActive]}
                  onPress={() => { if (lang !== 'en') onToggleLang(); }}
                  accessibilityLabel="Switch to English"
                >
                  <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>EN</Text>
                </ScaleButton>
                <ScaleButton
                  style={[styles.langChip, lang === 'ur' && styles.langChipActive]}
                  onPress={() => { if (lang !== 'ur') onToggleLang(); }}
                  accessibilityLabel="Switch to Urdu"
                >
                  <Text style={[styles.langText, lang === 'ur' && styles.langTextActive]}>اردو</Text>
                </ScaleButton>
              </GlassCard>
            )}

            <ScaleButton
              style={styles.skipBtn}
              onPress={onFinish}
              accessibilityLabel="Skip onboarding"
            >
              <GlassCard variant="pill" radius={22} contentStyle={styles.skipInner}>
                <Text style={styles.skipText}>{t(lang, 'skip')}</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.text} />
              </GlassCard>
            </ScaleButton>
          </View>
        </View>

        {/* Step Indicator Row */}
        <View style={styles.progressRow}>
          <View style={styles.stepPillBadge}>
            <Text style={styles.stepLabel}>
              {`${String(index + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`}
            </Text>
          </View>
          <View style={styles.stepPills}>
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.stepBar,
                  i === index && styles.stepBarCurrent,
                  i < index && styles.stepBarDone,
                ]}
              />
            ))}
          </View>
        </View>

        {/* Central Editorial Headline + Frosted Glass Feature Card */}
        <View style={styles.centerStage}>
          {isUr ? (
            <Text style={[styles.heroHeadline, styles.urduTitle]}>{slide.titleUr}</Text>
          ) : (
            <Text style={styles.heroHeadline}>
              {slide.leadEn}
              <Text style={styles.heroHighlight}>{slide.highlightEn}</Text>
              {slide.tailEn}
            </Text>
          )}

          <GlassCard variant="elevated" intensity={42} radius={28} contentStyle={styles.card}>
            <View style={[styles.outerRing, { backgroundColor: slide.ringColor }]}>
              <View style={[styles.iconWrap, { backgroundColor: slide.accentBg }]}>
                <Ionicons name={slide.icon} size={42} color={slide.accentFg} />
              </View>
            </View>

            <View style={styles.featureBadge}>
              <Text style={styles.featureBadgeText}>{isUr ? slide.badgeUr : slide.badgeEn}</Text>
            </View>

            <Text style={[styles.desc, isUr && styles.urduBody]}>
              {isUr ? slide.descUr : slide.descEn}
            </Text>
            <Text style={[styles.descSecondary, isUr ? styles.descEnSecondary : styles.urduSecondary]}>
              {isUr ? slide.descEn : slide.titleUr}
            </Text>
          </GlassCard>
        </View>

        {/* Bottom Coral/Teal Primary CTA + Trust Strip + Sub-navigation */}
        <View style={styles.footer}>
          <PrimaryButton
            title={!isLast ? t(lang, 'next') : t(lang, 'getStarted')}
            variant={isLast ? 'coral' : 'teal'}
            icon={!isLast ? 'arrow-forward' : 'arrow-forward-circle'}
            iconPosition="right"
            onPress={() => (!isLast ? setIndex(index + 1) : onFinish())}
          />

          <View style={styles.trustRow}>
            <Ionicons name="shield-checkmark" size={16} color={COLORS.primaryContainer} />
            <Text style={styles.trustText}>
              {isUr ? 'آپ کے فزیوتھراپسٹ کا تصدیق شدہ' : 'Reviewed by your physiotherapist'}
            </Text>
          </View>

          <View style={styles.subActionRow}>
            {index > 0 ? (
              <ScaleButton
                onPress={() => setIndex(index - 1)}
                accessibilityLabel="Previous slide"
              >
                <GlassCard variant="pill" radius={22} contentStyle={styles.softPillInner}>
                  <Ionicons name="arrow-back" size={16} color={COLORS.primaryContainer} />
                  <Text style={styles.softPillText}>{t(lang, 'back')}</Text>
                </GlassCard>
              </ScaleButton>
            ) : (
              <View />
            )}

            <ScaleButton
              onPress={onFinish}
              accessibilityLabel="Skip to login"
            >
              <GlassCard variant="pill" radius={22} contentStyle={styles.softPillInner}>
                <Text style={styles.softPillText}>{isUr ? 'لاگ ان پر جائیں' : 'Go to Sign In'}</Text>
                <Ionicons name="log-in-outline" size={17} color={COLORS.primaryContainer} />
              </GlassCard>
            </ScaleButton>
          </View>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
    gap: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brand: {
    fontFamily: FONTS.extraBold,
    fontSize: 20,
    color: COLORS.text,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    gap: 4,
  },
  langChip: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langChipActive: {
    backgroundColor: COLORS.primaryContainer,
  },
  langText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text,
  },
  langTextActive: {
    color: '#FFFFFF',
  },
  skipBtn: {
    minHeight: 36,
  },
  skipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    minHeight: 36,
    gap: 4,
  },
  skipText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  stepPillBadge: {
    backgroundColor: COLORS.surfaceLowest,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
  },
  stepLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primaryContainer,
  },
  stepPills: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  stepBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
  stepBarDone: {
    backgroundColor: COLORS.primaryTintStrong,
  },
  stepBarCurrent: {
    backgroundColor: COLORS.primary,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 10,
  },
  heroHeadline: {
    fontFamily: FONTS.extraBold,
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.5,
    color: COLORS.text,
  },
  heroHighlight: {
    color: COLORS.primary,
  },
  urduTitle: {
    fontFamily: FONTS.urduBold,
    fontSize: 24,
    lineHeight: 46,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  card: {
    padding: 26,
    alignItems: 'center',
  },
  outerRing: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  iconWrap: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  featureBadge: {
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 12,
  },
  featureBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primaryContainer,
  },
  desc: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 24,
  },
  urduBody: {
    fontFamily: FONTS.urduRegular,
    lineHeight: 32,
    writingDirection: 'rtl',
  },
  urduPreview: {
    fontFamily: FONTS.urduBold,
    fontSize: 16,
    lineHeight: 34,
    color: COLORS.primaryContainer,
    textAlign: 'center',
    marginTop: 10,
  },
  descSecondary: {
    marginTop: 10,
    textAlign: 'center',
    color: COLORS.primaryContainer,
  },
  descEnSecondary: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    lineHeight: 20,
  },
  urduSecondary: {
    fontFamily: FONTS.urduBold,
    fontSize: 17,
    lineHeight: 36,
    writingDirection: 'rtl',
  },
  footer: {
    gap: 12,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  trustText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.text,
  },
  subActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  softPillInner: {
    minHeight: 42,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  softPillText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.primaryContainer,
  },
});
