import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { approvePlan, deletePlan, generatePlan, sharePlan, updatePlan } from '../services/api';
import { ExerciseMedia } from '../components/ExerciseIllustration';
import ScaleButton from '../components/ScaleButton';

export default function PlanReviewScreen({ lang, plan, onPlanUpdated, onPlanDeleted, onGoRecord }) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const [draft, setDraft] = useState(plan);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(plan);
  }, [plan]);

  if (!draft) {
    return (
      <View style={styles.emptyCard}>
        <Ionicons name="document-text-outline" size={44} color={COLORS.primary} />
        <Text style={[styles.title, { marginTop: 10, textAlign: 'center' }]}>
          {isUr ? 'جائزہ لینے کے لیے کوئی پلان منتخب نہیں' : 'No plan selected for review'}
        </Text>
        <ScaleButton style={[styles.primaryBtn, { marginTop: 14 }]} onPress={onGoRecord}>
          <Text style={styles.primaryText}>{t(lang, 'recordTitle')}</Text>
        </ScaleButton>
      </View>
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
      const msg = `*FizioAI Home-Care Plan*\nPatient: ${draft.patient_name || ''}\n\nOpen your Urdu/English plan & audio guide:\n${res.url}\n\n⚠️ ${draft.precautions_english}`;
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

  const handleDelete = () => {
    Alert.alert(t(lang, 'deletePlan'), isUr ? 'کیا آپ واقعی یہ پلان حذف کرنا چاہتے ہیں؟' : 'Delete this plan permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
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
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <View style={styles.between}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{draft.patient_name || 'Patient Plan'}</Text>
            <View style={[styles.badge, isApproved && { backgroundColor: COLORS.primaryTint }]}>
              <Text style={[styles.badgeText, isApproved && { color: COLORS.primary }]}>
                {isApproved ? (isUr ? 'تصدیق شدہ' : 'APPROVED') : (isUr ? 'مسودہ (تصدیق باقی)' : 'DRAFT — APPROVAL REQUIRED')}
              </Text>
            </View>
          </View>
          <ScaleButton
            style={styles.softBtn}
            onPress={() => Speech.speak(isUr ? draft.urdu_simple : draft.english_simple, { language: isUr ? 'ur-PK' : 'en-US', rate: 0.9 })}
          >
            <Ionicons name="volume-high" size={18} color={COLORS.primary} />
            <Text style={styles.softText}>{isUr ? 'سنیں' : 'Listen'}</Text>
          </ScaleButton>
        </View>

        <Text style={styles.label}>🇵🇰 آسان اردو ہدایات</Text>
        <TextInput
          style={[styles.input, styles.urduInput]}
          multiline
          value={draft.urdu_simple}
          onChangeText={v => setDraft({ ...draft, urdu_simple: v })}
        />

        <Text style={styles.label}>🇬🇧 Simple English Guidance</Text>
        <TextInput
          style={styles.input}
          multiline
          value={draft.english_simple}
          onChangeText={v => setDraft({ ...draft, english_simple: v })}
        />

        <View style={styles.warnBox}>
          <Ionicons name="warning" size={18} color={COLORS.error} />
          <Text style={styles.warnText}>{isUr ? draft.precautions_urdu : draft.precautions_english}</Text>
        </View>
      </View>

      {(draft.exercises || []).map((ex, idx) => (
        <View key={ex.id || idx} style={styles.card}>
          <View style={styles.between}>
            <ExerciseMedia exercise={ex} bodyArea={draft.body_area} size={64} />
            <ScaleButton style={styles.softBtn} onPress={() => attachPhoto(idx)}>
              <Ionicons name="camera" size={16} color={COLORS.primary} />
              <Text style={styles.softText}>{isUr ? 'تصویر لگائیں' : 'Attach Photo'}</Text>
            </ScaleButton>
          </View>

          <Text style={styles.label}>Title (EN / UR)</Text>
          <TextInput style={styles.input} value={ex.title} onChangeText={v => updateExercise(idx, { title: v })} />
          <TextInput style={[styles.input, styles.urduInput, { marginTop: 6 }]} value={ex.title_ur} onChangeText={v => updateExercise(idx, { title_ur: v })} />

          <Text style={styles.label}>Steps (EN / UR)</Text>
          <TextInput style={styles.input} multiline value={ex.steps_en} onChangeText={v => updateExercise(idx, { steps_en: v })} />
          <TextInput style={[styles.input, styles.urduInput, { marginTop: 6 }]} multiline value={ex.steps_ur} onChangeText={v => updateExercise(idx, { steps_ur: v })} />

          <View style={styles.numRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Sets</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={String(ex.sets)} onChangeText={v => updateExercise(idx, { sets: parseInt(v, 10) || 1 })} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Reps</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={String(ex.reps)} onChangeText={v => updateExercise(idx, { reps: parseInt(v, 10) || 1 })} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Hold (s)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={String(ex.hold_seconds)} onChangeText={v => updateExercise(idx, { hold_seconds: parseInt(v, 10) || 0 })} />
            </View>
          </View>

          <Text style={styles.label}>Pain Warning</Text>
          <TextInput style={styles.input} value={ex.pain_warning_en} onChangeText={v => updateExercise(idx, { pain_warning_en: v })} />
        </View>
      ))}

      <View style={styles.actionsCard}>
        <View style={styles.btnRow}>
          <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={handleSave} disabled={busy}>
            <Text style={styles.softText}>{isUr ? 'محفوظ کریں' : 'Save Edits'}</Text>
          </ScaleButton>
          <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={handleRegenerate} disabled={busy}>
            <Text style={styles.softText}>{t(lang, 'regenerateBtn')}</Text>
          </ScaleButton>
        </View>

        <ScaleButton style={styles.primaryBtn} onPress={handleApprove} disabled={busy}>
          <Ionicons name="shield-checkmark" size={18} color="#fff" />
          <Text style={styles.primaryText}>{t(lang, 'approveBtn')}</Text>
        </ScaleButton>

        <ScaleButton
          style={[styles.waBtn, !isApproved && { opacity: 0.45 }]}
          onPress={handleShareWhatsApp}
          disabled={busy || !isApproved}
        >
          <Ionicons name="logo-whatsapp" size={20} color="#fff" />
          <Text style={styles.primaryText}>{t(lang, 'shareWhatsApp')}</Text>
        </ScaleButton>

        <ScaleButton style={styles.deleteBtn} onPress={handleDelete} disabled={busy}>
          <Ionicons name="trash-outline" size={18} color={COLORS.errorText} />
          <Text style={styles.deleteText}>{t(lang, 'deletePlan')}</Text>
        </ScaleButton>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 2,
    shadowColor: '#101A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  actionsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 2,
    shadowColor: '#101A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  emptyCard: {
    margin: 16,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.outline,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONTS.extraBold, fontSize: 18, color: COLORS.text },
  badge: { alignSelf: 'flex-start', backgroundColor: COLORS.primaryTint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, marginTop: 4 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primary },
  label: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.muted, marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: COLORS.surfaceLow, borderRadius: 12, padding: 12, fontSize: 14, fontFamily: FONTS.regular, color: COLORS.text, borderWidth: 1, borderColor: COLORS.outline },
  urduInput: { textAlign: 'right', fontFamily: FONTS.urduRegular },
  numRow: { flexDirection: 'row', gap: 8 },
  warnBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorSoft, padding: 12, borderRadius: 12, marginTop: 12 },
  warnText: { flex: 1, color: COLORS.errorText, fontFamily: FONTS.semiBold, fontSize: 13 },
  btnRow: { flexDirection: 'row', gap: 10 },
  softBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 24,
  },
  softText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 14 },
  primaryBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 28,
  },
  waBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.whatsapp,
    borderRadius: 28,
  },
  deleteBtn: {
    width: '100%',
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.errorSoft,
    borderRadius: 24,
  },
  deleteText: { fontFamily: FONTS.bold, color: COLORS.errorText, fontSize: 14 },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
});
