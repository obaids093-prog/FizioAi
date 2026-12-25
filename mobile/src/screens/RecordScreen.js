import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { BODY_AREAS, COLORS, FONTS, getBodyAreaLabel } from '../theme';
import { t } from '../i18n';
import { EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import { generatePlan, listPatients, transcribeAudioFile } from '../services/api';
import { ExerciseMedia } from '../components/ExerciseIllustration';
import ScaleButton from '../components/ScaleButton';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import PatientFormModal from '../components/PatientFormModal';
import ErrorBanner from '../components/ErrorBanner';
import { AnimatedEnter } from '../components/AnimatedPrimitives';
import { AudioWaveformBars } from '../components/MicWaveVisual';
import BodyMapSelector from '../components/BodyMapSelector';

export default function RecordScreen({
  lang,
  defaultPlanLang,
  preselectedPatient = null,
  onPlanGenerated,
  onPatientsChanged,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [selectedPatient, setSelectedPatient] = useState(preselectedPatient);
  const [patientsList, setPatientsList] = useState([]);
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [addPatientOpen, setAddPatientOpen] = useState(false);

  const [bodyArea, setBodyArea] = useState(preselectedPatient?.body_area || 'knee');
  const [instructions, setInstructions] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [busyMsg, setBusyMsg] = useState('');
  const [wakingUp, setWakingUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showLibrary, setShowLibrary] = useState(false);
  const [showBodyMap, setShowBodyMap] = useState(true);
  const [libSearch, setLibSearch] = useState('');
  const [libArea, setLibArea] = useState('all');
  const timerRef = useRef(null);
  const wakeTimerRef = useRef(null);

  useEffect(() => {
    if (preselectedPatient) {
      setSelectedPatient(preselectedPatient);
      if (preselectedPatient.body_area) {
        setBodyArea(preselectedPatient.body_area);
      }
    }
  }, [preselectedPatient]);

  const fetchPatientChoices = async () => {
    setPatientsLoading(true);
    try {
      const res = await listPatients({ archivedOnly: false });
      setPatientsList(res.patients || []);
    } catch {
      // ignore silently here; Retry inside modal handles errors
    } finally {
      setPatientsLoading(false);
    }
  };

  useEffect(() => {
    if (pickerOpen) {
      fetchPatientChoices().catch(() => {});
    }
  }, [pickerOpen]);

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
            stopRecording().catch(() => {});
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
      setErrorMsg(e);
    } finally {
      setBusyMsg('');
    }
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    if (!selectedPatient?.id) {
      setErrorMsg(isUr ? 'براہ کرم پہلے مریض منتخب کریں یا نیا مریض بنائیں۔' : 'Please select an existing patient or add a new one.');
      return;
    }
    if (instructions.trim().length < 10) {
      setErrorMsg(isUr ? 'کم از کم 10 حروف کی ہدایات لکھیں یا ریکارڈ کریں۔' : 'Please record or enter at least 10 characters of instructions.');
      return;
    }

    setBusyMsg(isUr ? 'AI آسان پلان تیار کر رہا ہے...' : 'Generating safe Urdu & English plan...');
    try {
      const res = await generatePlan({
        patient_id: selectedPatient.id,
        patient_name: selectedPatient.full_name,
        body_area: bodyArea,
        instructions: instructions.trim(),
        language: defaultPlanLang || lang,
      });
      onPlanGenerated?.(res.plan);
    } catch (e) {
      setErrorMsg(e);
    } finally {
      setBusyMsg('');
    }
  };

  const filteredPatients = patientsList.filter((pt) => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (pt.full_name || '').toLowerCase().includes(q) ||
      (pt.body_area || '').toLowerCase().includes(q)
    );
  });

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
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }} showsVerticalScrollIndicator={false}>
        <AnimatedEnter index={0}>
          <GlassCard variant="elevated" radius={28} contentStyle={styles.card}>
          <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'recordTitle')}</Text>

          <ErrorBanner error={errorMsg} lang={lang} />

          <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'patientNameLabel')}</Text>
          <ScaleButton
            style={[styles.pickerTrigger, isUr && styles.rowReverse]}
            onPress={() => setPickerOpen(true)}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.pickerValue, !selectedPatient && { color: COLORS.muted }, isUr && { textAlign: 'right' }]}>
                {selectedPatient ? selectedPatient.full_name : t(lang, 'pickPatient')}
              </Text>
              {selectedPatient ? (
                <Text style={[styles.pickerMeta, isUr && { textAlign: 'right' }]}>
                  {getBodyAreaLabel(selectedPatient.body_area, isUr)}
                  {selectedPatient.phone ? ` • ${selectedPatient.phone}` : ''}
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-down" size={20} color={COLORS.primaryContainer} />
          </ScaleButton>

          <BodyAreaPickerRow
            lang={lang}
            isUr={isUr}
            bodyArea={bodyArea}
            showBodyMap={showBodyMap}
            onToggleMap={() => setShowBodyMap((v) => !v)}
            onSelectArea={setBodyArea}
          />

          <ScaleButton
            style={[styles.micBtn, isRecording && styles.micBtnActive]}
            onPress={isRecording ? stopRecording : startRecording}
            depth={3}
            disabled={Boolean(busyMsg)}
          >
            <Ionicons name={isRecording ? 'stop-circle' : 'mic'} size={24} color={isRecording ? COLORS.text : COLORS.primaryContainer} />
            <Text style={[styles.micText, isRecording && { color: COLORS.text }]}>
              {isRecording ? `${t(lang, 'stopRecord')} (${recSeconds}s)` : t(lang, 'tapRecord')}
            </Text>
            {isRecording ? <AudioWaveformBars active /> : null}
          </ScaleButton>

          <ScaleButton
            style={[styles.libraryBtn, { marginTop: 10 }]}
            onPress={() => setShowLibrary(true)}
            disabled={Boolean(busyMsg)}
          >
            <Ionicons name="fitness-outline" size={20} color={COLORS.primaryContainer} />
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
            placeholderTextColor={COLORS.muted}
          />

          {busyMsg ? (
            <View style={styles.busyBox}>
              <View style={styles.busyRow}>
                <ActivityIndicator color={COLORS.primaryContainer} />
                <Text style={styles.busyText}>{busyMsg}</Text>
              </View>
              {wakingUp ? (
                <Text style={styles.wakeSubText}>
                  {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
                </Text>
              ) : null}
            </View>
          ) : null}

          <PrimaryButton
            title={t(lang, 'generateBtn')}
            icon="sparkles"
            variant="teal"
            onPress={handleGenerate}
            disabled={Boolean(busyMsg) || isRecording}
            style={{ marginTop: 16 }}
          />
          </GlassCard>
        </AnimatedEnter>
      </ScrollView>

      <ExerciseLibraryModal
        visible={showLibrary}
        lang={lang}
        isUr={isUr}
        bottomInset={insets.bottom}
        libSearch={libSearch}
        libArea={libArea}
        filteredExercises={filteredExercises}
        onChangeSearch={setLibSearch}
        onSelectArea={setLibArea}
        onAddExercise={addLibraryExercise}
        onClose={() => setShowLibrary(false)}
      />

      <PatientPickerModal
        visible={pickerOpen}
        lang={lang}
        isUr={isUr}
        bottomInset={insets.bottom}
        pickerSearch={pickerSearch}
        patientsLoading={patientsLoading}
        filteredPatients={filteredPatients}
        selectedPatient={selectedPatient}
        onChangeSearch={setPickerSearch}
        onAddNew={() => {
          setPickerOpen(false);
          setAddPatientOpen(true);
        }}
        onSelectPatient={(pt) => {
          setSelectedPatient(pt);
          if (pt.body_area) setBodyArea(pt.body_area);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />

      <PatientFormModal
        visible={addPatientOpen}
        lang={lang}
        onClose={() => setAddPatientOpen(false)}
        onSaved={(newPt) => {
          setSelectedPatient(newPt);
          if (newPt?.body_area) setBodyArea(newPt.body_area);
          fetchPatientChoices().catch(() => {});
          onPatientsChanged?.();
        }}
      />
    </>
  );
}

function getMapToggleLabel(isUr, showBodyMap) {
  if (isUr) return showBodyMap ? 'نقشہ چھپائیں' : 'باڈی میپ';
  return showBodyMap ? 'Hide Map' : 'Body Map';
}

function BodyAreaPickerRow({ lang, isUr, bodyArea, showBodyMap, onToggleMap, onSelectArea }) {
  return (
    <>
      <View style={[styles.between, isUr && styles.rowReverse, { marginTop: 10, marginBottom: 6 }]}>
        <Text style={[styles.label, { marginTop: 0, marginBottom: 0 }, isUr && styles.urdu]}>
          {t(lang, 'bodyAreaLabel')}
        </Text>
        <ScaleButton style={styles.mapToggleBtn} onPress={onToggleMap}>
          <Ionicons name={showBodyMap ? 'body' : 'body-outline'} size={14} color={COLORS.primaryContainer} />
          <Text style={styles.mapToggleText}>{getMapToggleLabel(isUr, showBodyMap)}</Text>
        </ScaleButton>
      </View>

      {showBodyMap ? (
        <BodyMapSelector selectedArea={bodyArea} onSelectArea={onSelectArea} lang={lang} />
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        {BODY_AREAS.map((b) => (
          <ScaleButton
            key={b.id}
            style={[styles.chip, bodyArea === b.id && styles.chipActive]}
            onPress={() => onSelectArea(b.id)}
          >
            <Text style={[styles.chipText, bodyArea === b.id && { color: '#FFFFFF' }]}>
              {isUr ? b.ur : b.en}
            </Text>
          </ScaleButton>
        ))}
      </ScrollView>
    </>
  );
}

function ExerciseLibraryModal({
  visible,
  isUr,
  bottomInset,
  libSearch,
  libArea,
  filteredExercises,
  onChangeSearch,
  onSelectArea,
  onAddExercise,
  onClose,
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalBg}>
        <View style={[styles.modalCard, { paddingBottom: Math.max(bottomInset + 16, 24) }]}>
          <View style={styles.between}>
            <Text style={styles.title}>{isUr ? 'ورزش لائبریری' : 'Clinical Exercises'}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close-circle" size={28} color={COLORS.muted} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={COLORS.muted} />
            <TextInput
              style={styles.searchInput}
              value={libSearch}
              onChangeText={onChangeSearch}
              placeholder={isUr ? 'ورزش تلاش کریں...' : `Search ${EXERCISE_LIBRARY.length} clinical exercises...`}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10, maxHeight: 42 }}>
            <ScaleButton
              style={[styles.chip, libArea === 'all' && styles.chipActive]}
              onPress={() => onSelectArea('all')}
            >
              <Text style={[styles.chipText, libArea === 'all' && { color: '#FFFFFF' }]}>
                All ({EXERCISE_LIBRARY.length})
              </Text>
            </ScaleButton>
            {BODY_AREAS.map(b => (
              <ScaleButton
                key={b.id}
                style={[styles.chip, libArea === b.id && styles.chipActive]}
                onPress={() => onSelectArea(b.id)}
              >
                <Text style={[styles.chipText, libArea === b.id && { color: '#FFFFFF' }]}>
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
                  <ScaleButton style={styles.addChipBtn} onPress={() => onAddExercise(ex)}>
                    <Ionicons name="add-circle" size={18} color={COLORS.primaryContainer} />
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
  );
}

function PatientPickerModal({
  visible,
  lang,
  isUr,
  bottomInset,
  pickerSearch,
  patientsLoading,
  filteredPatients,
  selectedPatient,
  onChangeSearch,
  onAddNew,
  onSelectPatient,
  onClose,
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBg}>
        <View style={[styles.modalCard, { paddingBottom: Math.max(bottomInset + 16, 24) }]}>
          <View style={[styles.between, isUr && styles.rowReverse]}>
            <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'pickPatient')}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close-circle" size={28} color={COLORS.muted} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={COLORS.muted} />
            <TextInput
              style={[styles.searchInput, isUr && { textAlign: 'right' }]}
              value={pickerSearch}
              onChangeText={onChangeSearch}
              placeholder={t(lang, 'searchPatients')}
              placeholderTextColor={COLORS.muted}
            />
          </View>

          <PrimaryButton
            title={t(lang, 'addNewPatientOption')}
            icon="person-add"
            variant="coral"
            onPress={onAddNew}
            style={{ marginVertical: 10 }}
          />

          {patientsLoading ? (
            <ActivityIndicator color={COLORS.primaryContainer} style={{ marginVertical: 20 }} />
          ) : (
            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
              {filteredPatients.length === 0 ? (
                <Text style={styles.emptyPickText}>{t(lang, 'noPatients')}</Text>
              ) : (
                filteredPatients.map((pt) => {
                  const isPicked = selectedPatient?.id === pt.id;
                  return (
                    <ScaleButton
                      key={pt.id}
                      style={[styles.pickRow, isPicked && styles.pickRowActive]}
                      onPress={() => onSelectPatient(pt)}
                    >
                      <View style={styles.pickAvatar}>
                        <Text style={styles.pickAvatarText}>{(pt.full_name || 'P').slice(0, 2).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pickName}>{pt.full_name}</Text>
                        <Text style={styles.pickMeta}>{(pt.body_area || 'general').toUpperCase()}</Text>
                      </View>
                      {isPicked ? <Ionicons name="checkmark-circle" size={22} color={COLORS.primaryContainer} /> : null}
                    </ScaleButton>
                  );
                })
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  card: { padding: 20 },
  title: { fontFamily: FONTS.extraBold, fontSize: 20, color: COLORS.text, marginBottom: 8 },
  label: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.muted, marginTop: 10, marginBottom: 6 },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 16,
    padding: 14,
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
  },
  textArea: { minHeight: 120, textAlignVertical: 'top', marginTop: 12 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    marginRight: 8,
  },
  chipActive: { backgroundColor: COLORS.primaryContainer, borderColor: COLORS.primaryContainer },
  chipText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
  micBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.80)',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 28,
  },
  micBtnActive: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coral,
    shadowColor: COLORS.coral,
    shadowOpacity: 0.36,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  micText: { fontFamily: FONTS.bold, color: COLORS.primaryContainer, fontSize: 16 },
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
  libraryBtnText: { fontFamily: FONTS.bold, color: COLORS.primaryContainer, fontSize: 14 },
  busyBox: { backgroundColor: COLORS.primaryTint, borderRadius: 16, padding: 12, marginTop: 14 },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  busyText: { flex: 1, fontFamily: FONTS.semiBold, color: COLORS.primaryContainer, fontSize: 14 },
  wakeSubText: { fontFamily: FONTS.regular, color: COLORS.muted, fontSize: 12, marginTop: 6 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  modalBg: { flex: 1, backgroundColor: 'rgba(18, 54, 58, 0.42)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: COLORS.surfaceLow,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#FFFFFF',
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryTintStrong,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontFamily: FONTS.regular, fontSize: 14, color: COLORS.text },
  libCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryTintStrong,
  },
  libTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  libMeta: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primaryContainer },
  libTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  libTitleUr: { fontFamily: FONTS.urduRegular, fontSize: 13, color: COLORS.primaryContainer, textAlign: 'right' },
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
  addChipText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primaryContainer },
  mapToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: COLORS.primaryTint,
  },
  mapToggleText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.primaryContainer },
  rowReverse: { flexDirection: 'row-reverse' },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.94)',
  },
  pickerValue: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  pickerMeta: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.primaryContainer, marginTop: 2 },
  emptyPickText: { textAlign: 'center', fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, paddingVertical: 20 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  pickRowActive: { borderColor: COLORS.primaryContainer, backgroundColor: COLORS.primaryTint },
  pickAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickAvatarText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.primaryContainer },
  pickName: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  pickMeta: { fontFamily: FONTS.semiBold, fontSize: 11.5, color: COLORS.muted },
});
