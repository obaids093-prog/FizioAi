import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import ScaleButton from './ScaleButton';

const SLIDES = [
  {
    icon: 'mic',
    titleEn: 'Speak or Type Clinic Notes',
    titleUr: 'اپنی ہدایات بولیں یا لکھیں',
    descEn: 'Physiotherapists record or enter patient exercise instructions in seconds.',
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

export default function OnboardingView({ lang = 'en', onFinish }) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isUr = lang === 'ur';

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom + 12, 24) }]}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>FizioAI</Text>
        <ScaleButton style={styles.skipBtn} onPress={onFinish}>
          <Text style={styles.skipText}>{t(lang, 'skip')}</Text>
        </ScaleButton>
      </View>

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
        {index > 0 ? (
          <ScaleButton style={styles.backBtn} onPress={() => setIndex(index - 1)}>
            <Text style={styles.backText}>{t(lang, 'back')}</Text>
          </ScaleButton>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <ScaleButton
          style={styles.nextBtn}
          onPress={() => (index < SLIDES.length - 1 ? setIndex(index + 1) : onFinish())}
        >
          <Text style={styles.nextText}>
            {index < SLIDES.length - 1 ? t(lang, 'next') : t(lang, 'getStarted')}
          </Text>
        </ScaleButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.primary, paddingHorizontal: 20, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontFamily: FONTS.extraBold, fontSize: 22, color: '#fff' },
  skipBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)' },
  skipText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 13 },
  card: { backgroundColor: COLORS.card, borderRadius: 24, padding: 28, alignItems: 'center' },
  iconWrap: { width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  title: { fontFamily: FONTS.extraBold, fontSize: 22, color: COLORS.text, textAlign: 'center', marginBottom: 10 },
  desc: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.muted, textAlign: 'center', lineHeight: 24 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  dots: { flexDirection: 'row', gap: 8, marginTop: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.outline },
  dotActive: { width: 24, backgroundColor: COLORS.primary },
  btnRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  backBtn: { flex: 1, paddingVertical: 15, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center' },
  backText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 15 },
  nextBtn: { flex: 2, paddingVertical: 15, borderRadius: 30, backgroundColor: '#fff', alignItems: 'center' },
  nextText: { fontFamily: FONTS.extraBold, color: COLORS.primary, fontSize: 16 },
});
