import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { approvePlan, deletePlan, extendShareLink, generatePlan, revokeShareLink, sharePlan, updatePlan } from '../services/api';
import { ExerciseMedia } from '../components/ExerciseIllustration';
import ScaleButton from '../components/ScaleButton';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import { formatWhatsAppMessage } from '../utils/whatsapp';

export default function PlanReviewScreen({
  lang,
  plan,
  whatsappTemplate,
  onBack,
  onPlanUpdated,
  onPlanDeleted,
  onGoRecord,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const [draft, setDraft] = useState(plan);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(plan);
  }, [plan]);

  if (!draft) {
    return (
      <GlassCard variant="default" style={styles.emptyCardWrap} contentStyle={styles.emptyCard}>
        <Ionicons name="document-text-outline" size={44} color={COLORS.primaryContainer} />
        <Text style={[styles.title, { marginTop: 10, textAlign: 'center', marginBottom: 14 }]}>
          {isUr ? 'جائزہ لینے کے لیے کوئی پلان منتخب نہیں' : 'No plan selected for review'}
        </Text>
        <PrimaryButton title={t(lang, 'recordTitle')} onPress={onGoRecord} variant="teal" />
      </GlassCard>
    );
  }

  const updateExercise = (idx, patch) => {
    const next = (draft.exercises || []).map((ex, i) => (i === idx ? { ...ex, ...patch } : ex));
    setDraft({ ...draft, exercises: next });
  };

  const attachPhoto = async (idx) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', 'Gallery access is needed to attach an exercise photo.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.4,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]?.base64) {
      updateExercise(idx, { image_url: `data:image/jpeg;base64,${res.assets[0].base64}` });
    }
  };

  const handleSave = async () => {
    setBusy(true);
    try {
      const res = await updatePlan(draft.id, {
        urdu_simple: draft.urdu_simple,
        english_simple: draft.english_simple,
        precautions_urdu: draft.precautions_urdu,
        precautions_english: draft.precautions_english,
        exercises: draft.exercises,
        schedule: draft.schedule,
      });
      const merged = { ...draft, ...res.plan };
      setDraft(merged);
      onPlanUpdated(merged);
      Alert.alert('Saved', isUr ? 'تبدیلیاں محفوظ ہو گئیں۔' : 'Plan edits saved.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    setBusy(true);
    try {
      const res = await generatePlan({
        patient_id: draft.patient_id,
        patient_name: draft.patient_name || 'Patient',
        body_area: draft.body_area || 'knee',
        instructions: draft.original_instructions,
        language: lang,
      });
      setDraft(res.plan);
      onPlanUpdated(res.plan);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async () => {
    setBusy(true);
    try {
      await updatePlan(draft.id, {
        urdu_simple: draft.urdu_simple,
        english_simple: draft.english_simple,
        precautions_urdu: draft.precautions_urdu,
        precautions_english: draft.precautions_english,
        exercises: draft.exercises,
        schedule: draft.schedule,
      });
      const res = await approvePlan(draft.id);
      const merged = { ...draft, ...res.plan };
      setDraft(merged);
      onPlanUpdated(merged);
      Alert.alert('Approved', isUr ? 'پلان کی تصدیق ہو گئی۔ اب آپ واٹس ایپ پر شیئر کر سکتے ہیں۔' : 'Plan approved! You can now share via WhatsApp.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (draft.status !== 'approved') {
      Alert.alert('Approval Required', isUr ? 'شیئر کرنے سے پہلے پلان کی تصدیق کریں۔' : 'Please approve the plan before sharing.');
      return;
    }
    setBusy(true);
    try {
      const res = await sharePlan(draft.id, 30);
      const merged = {
        ...draft,
        active_share_token: res.token,
        share_url: res.url,
        share_expires_at: res.expires_at,
      };
      setDraft(merged);
      onPlanUpdated(merged);
      const msg = formatWhatsAppMessage(whatsappTemplate, draft.patient_name, res.url, draft.precautions_english);
      const wa = 'whatsapp://send?text=' + encodeURIComponent(msg);
      if (await Linking.canOpenURL(wa)) {
        await Linking.openURL(wa);
      } else {
        await Share.share({ message: msg });
      }
    } catch (e) {
      Alert.alert('Share Error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleExtend = async () => {
    setBusy(true);
    try {
      const res = await extendShareLink(draft.id, 30);
      const merged = {
        ...draft,
        active_share_token: res.token,
        share_url: res.url,
        share_expires_at: res.expires_at,
      };
      setDraft(merged);
      onPlanUpdated(merged);
      Alert.alert(t(lang, 'brand'), isUr ? 'لنک کی میعاد 30 دن بڑھا دی گئی۔' : 'Share link extended by 30 days.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    try {
      await revokeShareLink(draft.id);
      const merged = { ...draft, active_share_token: null, share_url: null, share_expires_at: null };
      setDraft(merged);
      onPlanUpdated(merged);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(t(lang, 'deletePlan'), isUr ? 'کیا آپ واقعی یہ پلان حذف کرنا چاہتے ہیں؟' : 'Delete this plan permanently?', [
      { text: isUr ? 'منسوخ' : 'Cancel', style: 'cancel' },
      {
        text: isUr ? 'حذف کریں' : 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deletePlan(draft.id);
            onPlanDeleted();
          } catch (e) {
            Alert.alert('Error', e.message);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const isApproved = draft.status === 'approved';

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }} showsVerticalScrollIndicator={false}>
      {onBack ? (
        <ScaleButton style={[styles.backPill, isUr && { alignSelf: 'flex-end', flexDirection: 'row-reverse' }]} onPress={onBack}>
          <Ionicons name={isUr ? 'arrow-forward' : 'arrow-back'} size={18} color={COLORS.text} />
          <Text style={styles.backPillText}>{t(lang, 'back')}</Text>
        </ScaleButton>
      ) : null}
      <GlassCard variant="elevated" radius={28} style={styles.gap12} contentStyle={styles.card}>
        <View style={[styles.between, isUr && { flexDirection: 'row-reverse' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, isUr && { textAlign: 'right' }]}>{draft.patient_name || 'Patient Plan'}</Text>
            <View style={[styles.badge, isApproved ? styles.badgeApproved : styles.badgeDraft, isUr && { alignSelf: 'flex-end' }]}>
              <Text style={[styles.badgeText, isApproved ? styles.badgeTextApproved : styles.badgeTextDraft]}>
                {isApproved ? (isUr ? 'تصدیق شدہ' : 'APPROVED') : (isUr ? 'مسودہ (تصدیق باقی)' : 'DRAFT — APPROVAL REQUIRED')}
              </Text>
            </View>
          </View>
          <ScaleButton
            style={styles.softBtn}
            onPress={() => Speech.speak(isUr ? draft.urdu_simple : draft.english_simple, { language: isUr ? 'ur-PK' : 'en-US', rate: 0.9 })}
          >
            <Ionicons name="volume-high" size={18} color={COLORS.primaryContainer} />
            <Text style={styles.softText}>{isUr ? 'سنیں' : 'Listen'}</Text>
          </ScaleButton>
        </View>

        <Text style={[styles.label, isUr && { textAlign: 'right' }]}>🇵🇰 آسان اردو ہدایات</Text>
        <TextInput
          style={[styles.input, styles.urduInput]}
          multiline
          value={draft.urdu_simple}
          onChangeText={v => setDraft({ ...draft, urdu_simple: v })}
        />

        <Text style={[styles.label, isUr && { textAlign: 'right' }]}>🇬🇧 Simple English Guidance</Text>
        <TextInput
          style={styles.input}
          multiline
          value={draft.english_simple}
          onChangeText={v => setDraft({ ...draft, english_simple: v })}
        />

        <View style={[styles.warnBox, isUr && { flexDirection: 'row-reverse' }]}>
          <Ionicons name="warning" size={18} color={COLORS.errorText} />
          <Text style={[styles.warnText, isUr && { textAlign: 'right' }]}>{isUr ? draft.precautions_urdu : draft.precautions_english}</Text>
        </View>
      </GlassCard>

      {(draft.exercises || []).map((ex, idx) => (
        <GlassCard key={ex.id || idx} variant="default" radius={28} style={styles.gap12} contentStyle={styles.card}>
          <View style={[styles.between, isUr && { flexDirection: 'row-reverse' }]}>
            <ExerciseMedia exercise={ex} bodyArea={draft.body_area} size={64} />
            <ScaleButton style={styles.softBtn} onPress={() => attachPhoto(idx)}>
              <Ionicons name="camera" size={16} color={COLORS.primaryContainer} />
              <Text style={styles.softText}>{isUr ? 'تصویر لگائیں' : 'Attach Photo'}</Text>
            </ScaleButton>
          </View>

          <Text style={[styles.label, isUr && { textAlign: 'right' }]}>
            {isUr ? 'ورزش کا نام (انگلش / اردو)' : 'Title (EN / UR)'}
          </Text>
          <TextInput style={styles.input} value={ex.title} onChangeText={v => updateExercise(idx, { title: v })} />
          <TextInput style={[styles.input, styles.urduInput, { marginTop: 6 }]} value={ex.title_ur} onChangeText={v => updateExercise(idx, { title_ur: v })} />

          <Text style={[styles.label, isUr && { textAlign: 'right' }]}>
            {isUr ? 'ورزش کا طریقہ (انگلش / اردو)' : 'Steps (EN / UR)'}
          </Text>
          <TextInput style={styles.input} multiline value={ex.steps_en} onChangeText={v => updateExercise(idx, { steps_en: v })} />
          <TextInput style={[styles.input, styles.urduInput, { marginTop: 6 }]} multiline value={ex.steps_ur} onChangeText={v => updateExercise(idx, { steps_ur: v })} />

          <View style={[styles.numRow, isUr && { flexDirection: 'row-reverse' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, isUr && { textAlign: 'right' }]}>{isUr ? 'سیٹ' : 'Sets'}</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={String(ex.sets)} onChangeText={v => updateExercise(idx, { sets: parseInt(v, 10) || 1 })} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, isUr && { textAlign: 'right' }]}>{isUr ? 'تعداد' : 'Reps'}</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={String(ex.reps)} onChangeText={v => updateExercise(idx, { reps: parseInt(v, 10) || 1 })} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, isUr && { textAlign: 'right' }]}>{isUr ? 'روکیں (سیکنڈ)' : 'Hold (s)'}</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={String(ex.hold_seconds)} onChangeText={v => updateExercise(idx, { hold_seconds: parseInt(v, 10) || 0 })} />
            </View>
          </View>

          <Text style={[styles.label, isUr && { textAlign: 'right' }]}>
            {isUr ? 'درد کی وارننگ' : 'Pain Warning'}
          </Text>
          <TextInput style={[styles.input, isUr && styles.urduInput]} value={ex.pain_warning_en} onChangeText={v => updateExercise(idx, { pain_warning_en: v })} />
        </GlassCard>
      ))}

      <GlassCard variant="elevated" radius={28} contentStyle={styles.actionsCard}>
        <View style={styles.btnRow}>
          <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={handleSave} disabled={busy}>
            <Text style={styles.softText}>{isUr ? 'محفوظ کریں' : 'Save Edits'}</Text>
          </ScaleButton>
          <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={handleRegenerate} disabled={busy}>
            <Text style={styles.softText}>{t(lang, 'regenerateBtn')}</Text>
          </ScaleButton>
        </View>

        <PrimaryButton
          title={t(lang, 'approveBtn')}
          icon="shield-checkmark"
          variant="teal"
          onPress={handleApprove}
          disabled={busy}
        />

        <PrimaryButton
          title={t(lang, 'shareWhatsApp')}
          icon="logo-whatsapp"
          variant="coral"
          onPress={handleShareWhatsApp}
          disabled={busy || !isApproved}
          style={!isApproved && { opacity: 0.45 }}
        />

        {draft.active_share_token ? (
          <View style={styles.btnRow}>
            <ScaleButton style={[styles.softBtn, { flex: 1 }]} onPress={handleExtend} disabled={busy}>
              <Text style={styles.softText}>{t(lang, 'extendExpiry')}</Text>
            </ScaleButton>
            <ScaleButton style={[styles.softBtn, { flex: 1, borderColor: COLORS.coral }]} onPress={handleRevoke} disabled={busy}>
              <Text style={[styles.softText, { color: COLORS.coralText }]}>{t(lang, 'revokeLink')}</Text>
            </ScaleButton>
          </View>
        ) : null}

        <PrimaryButton
          title={t(lang, 'deletePlan')}
          icon="trash-outline"
          variant="danger"
          onPress={handleDelete}
          disabled={busy}
        />
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  gap12: { marginBottom: 12 },
  card: { padding: 18 },
  actionsCard: { padding: 18, gap: 10 },
  emptyCardWrap: { margin: 16 },
  emptyCard: { padding: 28, alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONTS.extraBold, fontSize: 18, color: COLORS.text },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, marginTop: 4 },
  badgeApproved: { backgroundColor: COLORS.primaryTint },
  badgeDraft: { backgroundColor: COLORS.coralSoft },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11 },
  badgeTextApproved: { color: COLORS.primaryContainer },
  badgeTextDraft: { color: COLORS.coralText },
  label: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.muted, marginTop: 10, marginBottom: 4 },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 14,
    padding: 12,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
  },
  urduInput: { textAlign: 'right', fontFamily: FONTS.urduRegular },
  numRow: { flexDirection: 'row', gap: 8 },
  warnBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorSoft, padding: 12, borderRadius: 14, marginTop: 12 },
  warnText: { flex: 1, color: COLORS.errorText, fontFamily: FONTS.semiBold, fontSize: 13 },
  btnRow: { flexDirection: 'row', gap: 10 },
  softBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 24,
  },
  softText: { fontFamily: FONTS.bold, color: COLORS.primaryContainer, fontSize: 14 },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.82)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    marginBottom: 10,
  },
  backPillText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
});
