import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { BODY_AREAS, COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { generatePlan, transcribeAudioFile } from '../services/api';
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
  const [errorMsg, setErrorMsg] = useState('');
  const timerRef = useRef(null);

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

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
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

        <TextInput
          style={[styles.input, styles.textArea, isUr && { textAlign: 'right' }]}
          multiline
          value={instructions}
          onChangeText={setInstructions}
          placeholder={isUr ? 'فزیوتھراپسٹ کی ہدایات یہاں لکھیں...' : 'Type or dictate physiotherapy instructions here...'}
        />

        {busyMsg ? (
          <View style={styles.busyRow}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.busyText}>{busyMsg}</Text>
          </View>
        ) : null}

        <ScaleButton style={styles.primaryBtn} onPress={handleGenerate} disabled={Boolean(busyMsg) || isRecording}>
          <Ionicons name="sparkles" size={18} color="#fff" />
          <Text style={styles.primaryText}>{t(lang, 'generateBtn')}</Text>
        </ScaleButton>
      </View>
    </ScrollView>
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
  textArea: { minHeight: 120, textAlignVertical: 'top', marginTop: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: COLORS.primaryTint, marginRight: 8 },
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
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  busyText: { fontFamily: FONTS.semiBold, color: COLORS.primary, fontSize: 14 },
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
});
