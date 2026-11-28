import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { BODY_AREAS, COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import { generatePlan, transcribeAudioFile } from '../services/api';
import { ExerciseMedia } from '../components/ExerciseIllustration';
import ScaleButton from '../components/ScaleButton';

export default function RecordScreen({ lang, onPlanGenerated }) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [patientName, setPatientName] = useState('');
  const [bodyArea, setBodyArea] = useState('knee');
  const [instructions, setInstructions] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [busyMsg, setBusyMsg] = useState('');
  const [wakingUp, setWakingUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showLibrary, setShowLibrary] = useState(false);
  const [libSearch, setLibSearch] = useState('');
  const [libArea, setLibArea] = useState('all');
  const timerRef = useRef(null);
  const wakeTimerRef = useRef(null);

  useEffect(() => {
    clearTimeout(wakeTimerRef.current);
    if (busyMsg) {
      setWakingUp(false);
      wakeTimerRef.current = setTimeout(() => setWakingUp(true), 8000);
    } else {
      setWakingUp(false);
    }
    return () => clearTimeout(wakeTimerRef.current);
  }, [busyMsg]);

  const startRecording = async () => {
    setErrorMsg('');
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Microphone', isUr ? 'آواز ریکارڈ کرنے کے لیے مائیک کی اجازت دیں۔' : 'Microphone permission is required.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
      setRecSeconds(0);
      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setRecSeconds(prev => {
          if (prev >= 119) {
            stopRecording();
          }
          return prev + 1;
        });
      }, 1000);
    } catch (e) {
      setErrorMsg(e.message || 'Could not start microphone.');
    }
  };

  const stopRecording = async () => {
    if (!isRecording) return;
    clearInterval(timerRef.current);
    setIsRecording(false);
    setBusyMsg(isUr ? 'آواز کو تحریر میں بدلا جا رہا ہے...' : 'Transcribing spoken instructions...');
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error('No audio recorded.');
      const res = await transcribeAudioFile(uri, recSeconds || 1);
      if (res.transcript) {
        setInstructions(prev => (prev ? `${prev}\n${res.transcript}` : res.transcript));
      }
    } catch (e) {
      setErrorMsg(e.message || 'Transcription failed. Please retry.');
    } finally {
      setBusyMsg('');
    }
  };

  const handleGenerate = async () => {
    setErrorMsg('');
    if (patientName.trim().length < 2) {
      setErrorMsg(isUr ? 'مریض کا نام درج کریں۔' : 'Please enter the patient name.');
      return;
    }
    if (instructions.trim().length < 10) {
      setErrorMsg(isUr ? 'کم از کم 10 حروف کی ہدایات لکھیں یا ریکارڈ کریں۔' : 'Please record or enter at least 10 characters of instructions.');
      return;
    }

    setBusyMsg(isUr ? 'AI آسان پلان تیار کر رہا ہے...' : 'Generating safe Urdu & English plan...');
    try {
      const res = await generatePlan({
        patient_name: patientName.trim(),
        body_area: bodyArea,
        instructions: instructions.trim(),
        language: lang,
      });
      onPlanGenerated(res.plan);
    } catch (e) {
      setErrorMsg(e.message || 'Could not generate plan. Please retry.');
    } finally {
      setBusyMsg('');
    }
  };

  const addLibraryExercise = (ex) => {
    const line = `${ex.title}: ${ex.sets} sets of ${ex.reps} reps, hold ${ex.hold_seconds}s. ${ex.desc}`;
    setInstructions(prev => (prev.trim() ? `${prev.trim()}\n${line}` : line));
    setBodyArea(ex.area);
    setShowLibrary(false);
  };

  const filteredExercises = EXERCISE_LIBRARY.filter(ex => {
    const matchesArea = libArea === 'all' || ex.area === libArea;
    const q = libSearch.trim().toLowerCase();
    const matchesSearch = !q || ex.title.toLowerCase().includes(q) || ex.title_ur.includes(q) || ex.desc.toLowerCase().includes(q);
    return matchesArea && matchesSearch;
  });

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'recordTitle')}</Text>

          {errorMsg ? (
            <View style={styles.errBox}>
              <Ionicons name="alert-circle" size={18} color={COLORS.error} />
              <Text style={styles.errText}>{errorMsg}</Text>
            </View>
          ) : null}

          <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'patientNameLabel')}</Text>
          <TextInput
            style={[styles.input, isUr && { textAlign: 'right' }]}
            value={patientName}
            onChangeText={setPatientName}
            placeholder={isUr ? 'مریض کا اصل نام لکھیں' : 'Enter patient full name'}
          />

          <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'bodyAreaLabel')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {BODY_AREAS.map(b => (
              <ScaleButton
                key={b.id}
                style={[styles.chip, bodyArea === b.id && styles.chipActive]}
                onPress={() => setBodyArea(b.id)}
              >
                <Text style={[styles.chipText, bodyArea === b.id && { color: '#fff' }]}>{isUr ? b.ur : b.en}</Text>
              </ScaleButton>
            ))}
          </ScrollView>

          <ScaleButton
            style={[styles.micBtn, isRecording && styles.micBtnActive]}
            onPress={isRecording ? stopRecording : startRecording}
            disabled={Boolean(busyMsg)}
          >
            <Ionicons name={isRecording ? 'stop-circle' : 'mic'} size={24} color={isRecording ? '#fff' : COLORS.primary} />
            <Text style={[styles.micText, isRecording && { color: '#fff' }]}>
              {isRecording ? `${t(lang, 'stopRecord')} (${recSeconds}s)` : t(lang, 'tapRecord')}
            </Text>
          </ScaleButton>

          <ScaleButton
            style={[styles.libraryBtn, { marginTop: 10 }]}
            onPress={() => setShowLibrary(true)}
            disabled={Boolean(busyMsg)}
          >
            <Ionicons name="fitness-outline" size={20} color={COLORS.primary} />
            <Text style={styles.libraryBtnText}>
              {isUr ? `ورزش لائبریری دیکھیں (${EXERCISE_LIBRARY.length})` : `Browse Exercise Library (${EXERCISE_LIBRARY.length})`}
            </Text>
          </ScaleButton>

          <TextInput
            style={[styles.input, styles.textArea, isUr && { textAlign: 'right' }]}
            multiline
            value={instructions}
            onChangeText={setInstructions}
            placeholder={isUr ? 'فزیوتھراپسٹ کی ہدایات یہاں لکھیں...' : 'Type or dictate physiotherapy instructions here...'}
          />

          {busyMsg ? (
            <View style={styles.busyBox}>
              <View style={styles.busyRow}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.busyText}>{busyMsg}</Text>
              </View>
              {wakingUp ? (
                <Text style={styles.wakeSubText}>
                  {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
                </Text>
              ) : null}
            </View>
          ) : null}

          <ScaleButton style={styles.primaryBtn} onPress={handleGenerate} disabled={Boolean(busyMsg) || isRecording}>
            <Ionicons name="sparkles" size={18} color="#fff" />
            <Text style={styles.primaryText}>{t(lang, 'generateBtn')}</Text>
          </ScaleButton>
        </View>
      </ScrollView>

      <Modal visible={showLibrary} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
            <View style={styles.between}>
              <Text style={styles.title}>{isUr ? 'ورزش لائبریری' : 'Clinical Exercises'}</Text>
              <TouchableOpacity onPress={() => setShowLibrary(false)} style={styles.closeBtn}>
                <Ionicons name="close-circle" size={28} color={COLORS.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search" size={18} color={COLORS.muted} />
              <TextInput
                style={styles.searchInput}
                value={libSearch}
                onChangeText={setLibSearch}
                placeholder={isUr ? 'ورزش تلاش کریں...' : `Search ${EXERCISE_LIBRARY.length} clinical exercises...`}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10, maxHeight: 42 }}>
              <ScaleButton
                style={[styles.chip, libArea === 'all' && styles.chipActive]}
                onPress={() => setLibArea('all')}
              >
                <Text style={[styles.chipText, libArea === 'all' && { color: '#fff' }]}>
                  All ({EXERCISE_LIBRARY.length})
                </Text>
              </ScaleButton>
              {BODY_AREAS.map(b => (
                <ScaleButton
                  key={b.id}
                  style={[styles.chip, libArea === b.id && styles.chipActive]}
                  onPress={() => setLibArea(b.id)}
                >
                  <Text style={[styles.chipText, libArea === b.id && { color: '#fff' }]}>
                    {isUr ? b.ur : b.en}
                  </Text>
                </ScaleButton>
              ))}
            </ScrollView>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {filteredExercises.map(ex => (
                <View key={ex.id} style={styles.libCard}>
                  <View style={styles.libTop}>
                    <ExerciseMedia exercise={{ exercise_slug: ex.slug }} bodyArea={ex.area} size={64} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.libMeta}>
                        {ex.area.toUpperCase()} · {ex.reps}×{ex.sets}
                      </Text>
                      <Text style={styles.libTitle}>{ex.title}</Text>
                      <Text style={styles.libTitleUr}>{ex.title_ur}</Text>
                    </View>
                    <ScaleButton style={styles.addChipBtn} onPress={() => addLibraryExercise(ex)}>
                      <Ionicons name="add-circle" size={18} color={COLORS.primary} />
                      <Text style={styles.addChipText}>Add</Text>
                    </ScaleButton>
                  </View>
                  <Text style={styles.libDesc}>{ex.desc}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 2,
    shadowColor: '#101A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  title: { fontFamily: FONTS.extraBold, fontSize: 20, color: COLORS.text, marginBottom: 8 },
  label: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.muted, marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceLow, borderRadius: 14, padding: 14, fontSize: 15, fontFamily: FONTS.regular, color: COLORS.text, borderWidth: 1, borderColor: COLORS.outline },
  textArea: { minHeight: 120, textAlign: 'top', marginTop: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: COLORS.primaryTint, marginRight: 8 },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
  micBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 28,
  },
  micBtnActive: { backgroundColor: COLORS.error, borderColor: COLORS.error },
  micText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 16 },
  libraryBtn: {
    width: '100%',
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryTint,
    borderRadius: 24,
  },
  libraryBtnText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 14 },
  busyBox: { backgroundColor: COLORS.primaryTint, borderRadius: 14, padding: 12, marginTop: 14 },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  busyText: { flex: 1, fontFamily: FONTS.semiBold, color: COLORS.primary, fontSize: 14 },
  wakeSubText: { fontFamily: FONTS.regular, color: COLORS.muted, fontSize: 12, marginTop: 6 },
  primaryBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 28,
    marginTop: 16,
  },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorSoft, padding: 12, borderRadius: 14, marginBottom: 8 },
  errText: { flex: 1, color: COLORS.errorText, fontFamily: FONTS.semiBold, fontSize: 13 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  modalBg: { flex: 1, backgroundColor: 'rgba(16,26,58,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.outline,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontFamily: FONTS.regular, fontSize: 14, color: COLORS.text },
  libCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.outline,
  },
  libTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  libMeta: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primary },
  libTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  libTitleUr: { fontFamily: FONTS.urduRegular, fontSize: 13, color: COLORS.primary, textAlign: 'right' },
  libDesc: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.muted, marginTop: 8, lineHeight: 18 },
  addChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: 19,
  },
  addChipText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primary },
});
