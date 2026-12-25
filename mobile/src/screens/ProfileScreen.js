import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import {
  deleteAccount,
  fetchProfile,
  updateProfile,
  uploadProfilePhoto,
} from '../services/api';
import { updatePassword } from '../services/supabaseAuth';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';
import ErrorBanner from '../components/ErrorBanner';
import { DEFAULT_WHATSAPP_TEMPLATE } from '../utils/whatsapp';

/**
 * Unified Physiotherapist Profile & Account Settings screen:
 * photo upload, clinic & registration fields, default AI plan language,
 * editable WhatsApp template, Change Password, Privacy Policy, WhatsApp Support,
 * Delete Account, and single Log Out.
 */
export default function ProfileScreen({
  lang,
  session,
  onProfileUpdated,
  onLogout,
  onAccountDeleted,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [avatarUrl, setAvatarUrl] = useState('');
  const [fullName, setFullName] = useState(session?.user?.user_metadata?.full_name || '');
  const [clinicName, setClinicName] = useState('');
  const [phone, setPhone] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [defaultPlanLang, setDefaultPlanLang] = useState('en');
  const [whatsappTemplate, setWhatsappTemplate] = useState(DEFAULT_WHATSAPP_TEMPLATE);

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  const onProfileUpdatedRef = useRef(onProfileUpdated);

  useEffect(() => {
    onProfileUpdatedRef.current = onProfileUpdated;
  }, [onProfileUpdated]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchProfile();
      const prof = res.profile || {};
      setAvatarUrl(prof.avatar_url || '');
      setFullName(prof.full_name || session?.user?.user_metadata?.full_name || '');
      setClinicName(prof.clinic_name || '');
      setPhone(prof.phone || '');
      setSpecialization(prof.specialization || '');
      setRegNumber(prof.registration_number || '');
      setDefaultPlanLang(prof.default_language || 'en');
      setWhatsappTemplate(prof.whatsapp_template || DEFAULT_WHATSAPP_TEMPLATE);
      onProfileUpdatedRef.current?.(prof);
    } catch (e) {
      setErrorMsg(e);
    } finally {
      setLoading(false);
    }
  }, [session?.user?.user_metadata?.full_name]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', isUr ? 'تصویر اپ لوڈ کرنے کے لیے گیلری کی اجازت دیں۔' : 'Gallery access is needed.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.65,
    });
    if (picked.canceled || !picked.assets?.[0]) return;

    setUploadingPhoto(true);
    try {
      const res = await uploadProfilePhoto(picked.assets[0]);
      setAvatarUrl(res.avatar_url || '');
      if (res.profile) onProfileUpdated?.(res.profile);
      Alert.alert(t(lang, 'brand'), t(lang, 'saveSuccess'));
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async () => {
    if (fullName.trim().length < 2) {
      Alert.alert(t(lang, 'brand'), isUr ? 'براہ کرم پورا نام درج کریں۔' : 'Full name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const res = await updateProfile({
        full_name: fullName.trim(),
        clinic_name: clinicName.trim(),
        phone: phone.trim(),
        specialization: specialization.trim(),
        registration_number: regNumber.trim(),
        default_language: defaultPlanLang,
        whatsapp_template: whatsappTemplate.trim(),
      });
      if (res.profile) onProfileUpdated?.(res.profile);
      Alert.alert(t(lang, 'brand'), t(lang, 'saveSuccess'));
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      Alert.alert(t(lang, 'brand'), isUr ? 'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔' : 'Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(t(lang, 'brand'), isUr ? 'دونوں پاس ورڈ ایک جیسے نہیں ہیں۔' : 'Passwords do not match.');
      return;
    }
    setPwdSaving(true);
    try {
      await updatePassword(newPassword);
      setPwdModalOpen(false);
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert(t(lang, 'brand'), isUr ? 'پاس ورڈ تبدیل ہو گیا۔' : 'Password updated successfully.');
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not update password.');
    } finally {
      setPwdSaving(false);
    }
  };

  const handleSupportWhatsApp = async () => {
    const msg = encodeURIComponent(
      `Assalam-o-Alaikum FizioAI Support, I need assistance.\nDoctor: ${fullName}\nEmail: ${session?.user?.email || ''}`
    );
    const waUrl = `https://wa.me/?text=${msg}`;
    try {
      await Linking.openURL(waUrl);
    } catch {
      Alert.alert('WhatsApp', isUr ? 'واٹس ایپ نہیں کھل سکا۔' : 'Could not open WhatsApp.');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmInput.trim().toUpperCase() !== 'DELETE') {
      Alert.alert(t(lang, 'brand'), isUr ? 'تصدیق کے لیے DELETE لکھیں۔' : 'Type DELETE to confirm.');
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount();
      setDeleteOpen(false);
      onAccountDeleted?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not delete account.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !fullName) {
    return (
      <View style={{ gap: 12 }}>
        <SkeletonCard height={120} />
        <SkeletonCard height={220} />
        <SkeletonCard height={140} />
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProfile} tintColor={COLORS.primary} />}
      >
        <ErrorBanner error={errorMsg} lang={lang} onRetry={loadProfile} />

        {/* Page Title */}
        <Text style={[styles.pageTitle, isUr && styles.urduRight]}>
          {isUr ? 'پروفائل اور ترتیبات' : 'Profile & Settings'}
        </Text>

        {/* Avatar & Identity Header */}
        <GlassCard variant="elevated" radius={26} style={styles.cardGap} contentStyle={styles.profileTopCentered}>
          <ScaleButton onPress={handlePickPhoto} disabled={uploadingPhoto} style={styles.avatarWrap}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>{(fullName || 'DR').slice(0, 2).toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.camBadge}>
              <Ionicons name="camera" size={14} color={COLORS.onPrimary} />
            </View>
          </ScaleButton>
          <Text style={[styles.displayName, isUr && styles.urdu]}>{fullName || 'Physiotherapist'}</Text>
          <Text style={styles.emailText}>{session?.user?.email || ''}</Text>
          <TouchableOpacity onPress={handlePickPhoto} disabled={uploadingPhoto}>
            <Text style={styles.changePhotoText}>
              {uploadingPhoto ? t(lang, 'loadingText') : t(lang, 'changePhoto')}
            </Text>
          </TouchableOpacity>
        </GlassCard>

        {/* Editable Professional Details */}
        <GlassCard variant="elevated" radius={26} style={styles.cardGap} contentStyle={styles.sectionCard}>
          <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'fullName')}</Text>
          <TextInput
            style={[styles.input, isUr && styles.rtlInput]}
            value={fullName}
            onChangeText={setFullName}
            placeholder={isUr ? 'پورا نام درج کریں' : 'Enter full name'}
            placeholderTextColor="#7B9598"
          />

          <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'clinicNameLabel')}</Text>
          <TextInput
            style={[styles.input, isUr && styles.rtlInput]}
            value={clinicName}
            onChangeText={setClinicName}
            placeholder={isUr ? 'کلینک یا اسپتال کا نام' : 'Enter clinic or hospital name'}
            placeholderTextColor="#7B9598"
          />

          <View style={[styles.twoColRow, isUr && styles.rowReverse]}>
            <View style={styles.twoColItem}>
              <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'phoneProfileLabel')}</Text>
              <TextInput
                style={[styles.input, isUr && styles.rtlInput]}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder={isUr ? 'فون نمبر' : 'Phone number'}
                placeholderTextColor="#7B9598"
              />
            </View>
            <View style={styles.twoColItem}>
              <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'regNumberLabel')}</Text>
              <TextInput
                style={[styles.input, isUr && styles.rtlInput]}
                value={regNumber}
                onChangeText={setRegNumber}
                placeholder={isUr ? 'رجسٹریشن' : 'License ID'}
                placeholderTextColor="#7B9598"
              />
            </View>
          </View>

          <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'specializationLabel')}</Text>
          <TextInput
            style={[styles.input, isUr && styles.rtlInput]}
            value={specialization}
            onChangeText={setSpecialization}
            placeholder={isUr ? 'اپنا شعبہ یا تخصص درج کریں' : 'Enter clinical specialty'}
            placeholderTextColor="#7B9598"
          />

          <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'defaultPlanLangLabel')}</Text>
          <View style={[styles.langRow, isUr && styles.rowReverse]}>
            <ScaleButton
              style={[styles.langPill, defaultPlanLang === 'en' && styles.langPillActive]}
              onPress={() => setDefaultPlanLang('en')}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.langPillText, defaultPlanLang === 'en' && styles.langPillTextActive]}>
                English + اردو
              </Text>
            </ScaleButton>
            <ScaleButton
              style={[styles.langPill, defaultPlanLang === 'ur' && styles.langPillActive]}
              onPress={() => setDefaultPlanLang('ur')}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.langPillText, defaultPlanLang === 'ur' && styles.langPillTextActive]}>
                {isUr ? 'اردو بنیادی' : 'Urdu (اردو)'}
              </Text>
            </ScaleButton>
          </View>

          <Text style={[styles.label, isUr && styles.urduRight]}>{t(lang, 'whatsappTemplateLabel')}</Text>
          <Text style={[styles.helperText, isUr && styles.urduRight]}>{t(lang, 'whatsappPlaceholders')}</Text>
          <TextInput
            style={[styles.input, styles.templateInput, isUr && styles.rtlInput]}
            multiline
            value={whatsappTemplate}
            onChangeText={setWhatsappTemplate}
          />

          <PrimaryButton
            title={saving ? t(lang, 'loadingText') : t(lang, 'saveProfile')}
            icon="checkmark-circle"
            variant="teal"
            loading={saving}
            onPress={handleSaveProfile}
            disabled={saving}
            style={{ marginTop: 14 }}
          />
        </GlassCard>

        {/* Security, Support & Legal */}
        <GlassCard variant="default" radius={24} style={styles.cardGap} contentStyle={styles.linksCard}>
          <ScaleButton style={[styles.linkRow, isUr && styles.rowReverse]} onPress={() => setPwdModalOpen(true)}>
            <Ionicons name="key-outline" size={20} color={COLORS.primaryContainer} />
            <Text style={styles.linkText}>{t(lang, 'changePassword')}</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </ScaleButton>

          <View style={styles.divider} />

          <ScaleButton style={[styles.linkRow, isUr && styles.rowReverse]} onPress={handleSupportWhatsApp}>
            <Ionicons name="logo-whatsapp" size={20} color={COLORS.primaryContainer} />
            <Text style={styles.linkText}>{t(lang, 'supportWhatsApp')}</Text>
            <Ionicons name="open-outline" size={18} color={COLORS.muted} />
          </ScaleButton>

          <View style={styles.divider} />

          <ScaleButton style={[styles.linkRow, isUr && styles.rowReverse]} onPress={() => setPrivacyOpen(true)}>
            <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primaryContainer} />
            <Text style={styles.linkText}>{t(lang, 'privacyPolicy')}</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </ScaleButton>
        </GlassCard>

        {/* Single Logout & Delete Account */}
        <View style={[styles.bottomActionsRow, isUr && styles.rowReverse]}>
          <PrimaryButton title={t(lang, 'logout')} icon="log-out-outline" variant="glass" onPress={onLogout} style={{ flex: 1 }} />
          <PrimaryButton
            title={t(lang, 'deleteAccount')}
            icon="trash-outline"
            variant="danger"
            onPress={() => {
              setDeleteConfirmInput('');
              setDeleteOpen(true);
            }}
            style={{ flex: 1 }}
          />
        </View>
      </ScrollView>

      {/* Change Password Modal */}
      <Modal visible={pwdModalOpen} transparent animationType="fade" onRequestClose={() => setPwdModalOpen(false)}>
        <KeyboardAvoidingView
          style={[styles.modalBg, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t(lang, 'changePassword')}</Text>
            <TextInput
              style={[styles.input, { marginTop: 12 }]}
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder={t(lang, 'newPassword')}
              placeholderTextColor="#7B9598"
            />
            <TextInput
              style={[styles.input, { marginTop: 10, marginBottom: 14 }]}
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder={t(lang, 'confirmPassword')}
              placeholderTextColor="#7B9598"
            />
            <View style={styles.rowGap}>
              <PrimaryButton title={t(lang, 'back')} variant="glass" onPress={() => setPwdModalOpen(false)} style={{ flex: 1 }} />
              <PrimaryButton
                title={t(lang, 'saveProfile')}
                variant="teal"
                loading={pwdSaving}
                onPress={handleChangePassword}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Privacy Policy Modal */}
      <Modal visible={privacyOpen} transparent animationType="slide" onRequestClose={() => setPrivacyOpen(false)}>
        <View style={[styles.modalBg, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t(lang, 'privacyPolicy')}</Text>
            <ScrollView style={{ maxHeight: 320, marginVertical: 12 }}>
              <Text style={styles.policyBody}>
                FizioAI stores physiotherapist profiles, patient care plans, exercise completion logs, and share tokens in encrypted Supabase PostgreSQL storage protected by Row-Level Security (RLS).
                {'\n\n'}1. Only the authenticated physiotherapist owns and manages their patients, drafts, approved plans, and share links.
                {'\n\n'}2. Share links grant read-only access solely to the single shared plan until revoked or expired.
                {'\n\n'}3. FizioAI translates and simplifies clinician-authored home-care instructions; it is not a medical diagnosis tool.
                {'\n\n'}4. You can delete individual patients (with full cascade removal) or permanently delete your entire account at any time from Profile.
              </Text>
            </ScrollView>
            <PrimaryButton title={t(lang, 'back')} variant="teal" onPress={() => setPrivacyOpen(false)} />
          </View>
        </View>
      </Modal>

      {/* Delete Account Modal */}
      <Modal visible={deleteOpen} transparent animationType="fade" onRequestClose={() => setDeleteOpen(false)}>
        <KeyboardAvoidingView
          style={[styles.modalBg, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <Ionicons name="warning" size={34} color={COLORS.errorText} style={{ alignSelf: 'center', marginBottom: 6 }} />
            <Text style={[styles.modalTitle, { color: COLORS.errorText, textAlign: 'center' }]}>{t(lang, 'deleteAccount')}</Text>
            <Text style={[styles.warnDesc, isUr && styles.urdu]}>{t(lang, 'deleteAccountWarning')}</Text>
            <Text style={[styles.helperText, isUr && styles.urduRight]}>
              {isUr ? 'تصدیق کے لیے DELETE لکھیں:' : 'Type DELETE to confirm:'}
            </Text>
            <TextInput
              style={[styles.input, { marginBottom: 14, borderColor: COLORS.errorBorder }]}
              value={deleteConfirmInput}
              onChangeText={setDeleteConfirmInput}
              autoCapitalize="characters"
              placeholder="DELETE"
              placeholderTextColor="#7B9598"
            />
            <View style={styles.rowGap}>
              <PrimaryButton title={t(lang, 'back')} variant="glass" onPress={() => setDeleteOpen(false)} style={{ flex: 1 }} />
              <PrimaryButton
                title={t(lang, 'deleteAccount')}
                variant="danger"
                loading={deleting}
                disabled={deleting || deleteConfirmInput.trim().toUpperCase() !== 'DELETE'}
                onPress={handleDeleteAccount}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },
  pageTitle: { fontFamily: FONTS.extraBold, fontSize: 24, color: COLORS.text, marginBottom: 12 },
  cardGap: { marginBottom: 12 },
  rowReverse: { flexDirection: 'row-reverse' },
  profileTopCentered: { padding: 20, alignItems: 'center', gap: 6 },
  twoColRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  twoColItem: { flex: 1, minWidth: 132 },
  bottomActionsRow: { flexDirection: 'row', gap: 10 },
  avatarWrap: { position: 'relative', marginBottom: 4 },
  avatarImg: { width: 80, height: 80, borderRadius: 40, borderWidth: 2.5, borderColor: '#FFFFFF' },
  avatarFallback: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  avatarInitials: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.primaryContainer },
  camBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  displayName: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.text },
  emailText: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted, marginTop: 2 },
  changePhotoText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primaryContainer, marginTop: 6 },
  sectionCard: { padding: 18 },
  label: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.muted, marginTop: 10, marginBottom: 5 },
  helperText: { fontFamily: FONTS.regular, fontSize: 11.5, color: COLORS.muted, marginBottom: 6 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    color: COLORS.text,
  },
  rtlInput: { textAlign: 'right' },
  templateInput: { minHeight: 90, textAlignVertical: 'top' },
  langRow: { flexDirection: 'row', gap: 10 },
  langPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
  },
  langPillActive: { backgroundColor: COLORS.primaryContainer, borderColor: COLORS.primaryContainer },
  langPillText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
  langPillTextActive: { color: COLORS.onPrimary },
  linksCard: { padding: 6 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  linkText: { flex: 1, fontFamily: FONTS.bold, fontSize: 14.5, color: COLORS.text },
  divider: { height: 1, backgroundColor: COLORS.glassBorder, marginHorizontal: 14 },
  modalBg: { flex: 1, backgroundColor: 'rgba(18,54,58,0.5)', justifyContent: 'center', padding: 20 },
  modalCard: {
    backgroundColor: COLORS.surfaceLow,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text },
  rowGap: { flexDirection: 'row', gap: 10 },
  policyBody: { fontFamily: FONTS.regular, fontSize: 13.5, color: COLORS.text, lineHeight: 20 },
  warnDesc: { fontFamily: FONTS.regular, fontSize: 13.5, color: COLORS.text, textAlign: 'center', marginVertical: 10, lineHeight: 20 },
  urduRight: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl', textAlign: 'right' },
});
