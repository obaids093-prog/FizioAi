import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BODY_AREAS, COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { createPatient, updatePatient } from '../services/api';
import ScaleButton from './ScaleButton';
import PrimaryButton from './PrimaryButton';

/**
 * Shared modal for creating or editing a patient record on Supabase via Flask API.
 */
export default function PatientFormModal({
  visible,
  lang,
  initialPatient = null,
  onClose,
  onSaved,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const isEdit = Boolean(initialPatient?.id);

  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [bodyArea, setBodyArea] = useState('knee');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!visible) return;
    setErrorMsg('');
    if (initialPatient) {
      setFullName(initialPatient.full_name || '');
      setAge(initialPatient.age !== null && initialPatient.age !== undefined ? String(initialPatient.age) : '');
      setPhone(initialPatient.phone || '');
      setBodyArea(initialPatient.body_area || 'knee');
      setNotes(initialPatient.notes || '');
    } else {
      setFullName('');
      setAge('');
      setPhone('');
      setBodyArea('knee');
      setNotes('');
    }
  }, [visible, initialPatient]);

  const handleSave = async () => {
    setErrorMsg('');
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setErrorMsg(isUr ? 'مریض کا پورا نام درج کریں۔' : 'Please enter patient full name (min 2 chars).');
      return;
    }

    let parsedAge = null;
    if (age.trim()) {
      parsedAge = Number.parseInt(age.trim(), 10);
      if (Number.isNaN(parsedAge) || parsedAge < 1 || parsedAge > 120) {
        setErrorMsg(isUr ? 'عمر 1 سے 120 کے درمیان درج کریں۔' : 'Age must be between 1 and 120.');
        return;
      }
    }

    const payload = {
      full_name: trimmedName,
      age: parsedAge,
      phone: phone.trim(),
      body_area: bodyArea,
      notes: notes.trim(),
    };

    setSaving(true);
    try {
      const res = isEdit
        ? await updatePatient(initialPatient.id, payload)
        : await createPatient(payload);
      onSaved?.(res.patient, isEdit);
      onClose?.();
    } catch (e) {
      setErrorMsg(e.message || (isUr ? 'مریض محفوظ نہ ہو سکا۔' : 'Failed to save patient.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalBg}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
          <View style={[styles.between, isUr && styles.rowReverse]}>
            <Text style={[styles.title, isUr && styles.urdu]}>
              {isEdit ? t(lang, 'editPatient') : t(lang, 'addPatient').replace('+ ', '')}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} disabled={saving}>
              <Ionicons name="close-circle" size={28} color={COLORS.muted} />
            </TouchableOpacity>
          </View>

          {errorMsg ? (
            <View style={styles.errBox}>
              <Ionicons name="alert-circle" size={18} color={COLORS.errorText} />
              <Text style={styles.errText}>{errorMsg}</Text>
            </View>
          ) : null}

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
            <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'fullName')}</Text>
            <TextInput
              style={[styles.input, isUr && styles.rtlInput]}
              value={fullName}
              onChangeText={setFullName}
              placeholder={isUr ? 'مریض کا پورا نام' : 'Enter patient full name'}
              placeholderTextColor="#7B9598"
            />

            <View style={[styles.rowGap, isUr && styles.rowReverse]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'ageLabel')}</Text>
                <TextInput
                  style={[styles.input, isUr && styles.rtlInput]}
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                  placeholder={isUr ? 'عمر (سال)' : 'Age in years'}
                  placeholderTextColor="#7B9598"
                />
              </View>
              <View style={{ flex: 1.5 }}>
                <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'phoneLabel')}</Text>
                <TextInput
                  style={[styles.input, isUr && styles.rtlInput]}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder={isUr ? 'واٹس ایپ فون نمبر' : 'Enter WhatsApp number'}
                  placeholderTextColor="#7B9598"
                />
              </View>
            </View>

            <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'bodyAreaLabel')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {BODY_AREAS.map((b) => (
                <ScaleButton
                  key={b.id}
                  style={[styles.chip, bodyArea === b.id && styles.chipActive]}
                  onPress={() => setBodyArea(b.id)}
                >
                  <Text style={[styles.chipText, bodyArea === b.id && styles.chipTextActive]}>
                    {isUr ? b.ur : b.en}
                  </Text>
                </ScaleButton>
              ))}
            </ScrollView>

            <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'notesLabel')}</Text>
            <TextInput
              style={[styles.input, styles.notesInput, isUr && styles.rtlInput]}
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder={isUr ? 'علامات، سرجری یا احتیاطی نوٹس...' : 'Condition summary, post-op week, pain triggers...'}
              placeholderTextColor={COLORS.muted}
            />
          </ScrollView>

          <PrimaryButton
            title={saving ? t(lang, 'loadingText') : t(lang, 'savePatient')}
            variant="teal"
            icon={saving ? undefined : 'checkmark-circle'}
            loading={saving}
            onPress={handleSave}
            disabled={saving}
            style={{ marginTop: 12 }}
          />
          {saving ? <ActivityIndicator size="small" color={COLORS.primaryContainer} style={{ marginTop: 8 }} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(18, 54, 58, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surfaceLow,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#FFFFFF',
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  rowReverse: { flexDirection: 'row-reverse' },
  closeBtn: { padding: 4 },
  title: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.text },
  label: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.muted, marginBottom: 6, marginTop: 8 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  urduRight: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl', textAlign: 'right' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.text,
  },
  rtlInput: { textAlign: 'right' },
  notesInput: { minHeight: 84, textAlignVertical: 'top' },
  rowGap: { flexDirection: 'row', gap: 10 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    marginRight: 8,
  },
  chipActive: { backgroundColor: COLORS.primaryContainer, borderColor: COLORS.primaryContainer },
  chipText: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.text },
  chipTextActive: { color: '#FFFFFF' },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.errorSoft,
    padding: 10,
    borderRadius: 12,
    marginBottom: 8,
  },
  errText: { flex: 1, fontFamily: FONTS.semiBold, fontSize: 13, color: COLORS.errorText },
});
