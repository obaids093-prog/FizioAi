import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { resetPassword, signIn, signUp } from '../services/supabaseAuth';
import Logo from '../components/Logo';
import ScaleButton from '../components/ScaleButton';

export default function AuthScreen({ lang, onToggleLang, onAuthenticated }) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';

  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'reset'
  const [role, setRole] = useState('physio');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const switchMode = (nextMode) => {
    setErrorMsg('');
    setMode(nextMode);
  };

  const handleSubmit = async () => {
    setErrorMsg('');
    if (!email.trim()) {
      setErrorMsg(isUr ? 'ای میل درج کریں۔' : 'Please enter your email.');
      return;
    }
    if (mode !== 'reset' && password.length < 6) {
      setErrorMsg(isUr ? 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔' : 'Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMsg(isUr ? 'اپنا پورا نام درج کریں۔' : 'Please enter your full name.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await resetPassword(email);
        Alert.alert('FizioAI', t(lang, 'resetSent'));
        setMode('login');
      } else if (mode === 'signup') {
        const res = await signUp({ email, password, fullName, role });
        if (res.access_token) {
          onAuthenticated(res);
        } else {
          Alert.alert(
            'FizioAI',
            isUr
              ? 'اکاؤنٹ بن گیا! براہ کرم ای میل تصدیق کر کے لاگ ان کریں۔'
              : 'Account created! Please check your email and log in.'
          );
          setMode('login');
        }
      } else {
        const session = await signIn({ email, password });
        onAuthenticated(session);
      }
    } catch (err) {
      setErrorMsg(err.message || (isUr ? 'لاگ ان ناکام رہا۔' : 'Authentication failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 28 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
          <View style={styles.heroTop}>
            <View style={styles.brandRow}>
              <Logo size={42} onDark />
              <View>
                <Text style={styles.brand}>FizioAI</Text>
                <Text style={styles.brandSub}>Physio & Urdu Care</Text>
              </View>
            </View>
            <ScaleButton
              style={styles.langPill}
              onPress={onToggleLang}
              accessibilityLabel="Toggle language EN or Urdu"
            >
              <Ionicons name="language" size={20} color="#fff" />
              <Text style={styles.langText}>EN | اردو</Text>
            </ScaleButton>
          </View>

          <Text style={[styles.heroTitle, isUr && styles.urdu]}>
            {mode === 'signup'
              ? (isUr ? 'نیا اکاؤنٹ بنائیں' : 'Create Your Account')
              : mode === 'reset'
                ? t(lang, 'resetPassword')
                : (isUr ? 'خوش آمدید' : 'Welcome Back')}
          </Text>
          <Text style={[styles.heroSub, isUr && styles.urdu]}>{t(lang, 'tagline')}</Text>
        </View>

        <View style={styles.card}>
          {mode !== 'reset' ? (
            <View style={styles.modeTabs}>
              <ScaleButton
                style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
                onPress={() => switchMode('login')}
              >
                <Text style={[styles.modeTabText, mode === 'login' && styles.modeTabTextActive]}>
                  {t(lang, 'login')}
                </Text>
              </ScaleButton>
              <ScaleButton
                style={[styles.modeTab, mode === 'signup' && styles.modeTabActive]}
                onPress={() => switchMode('signup')}
              >
                <Text style={[styles.modeTabText, mode === 'signup' && styles.modeTabTextActive]}>
                  {t(lang, 'signup')}
                </Text>
              </ScaleButton>
            </View>
          ) : (
            <View style={styles.resetHeader}>
              <ScaleButton style={styles.backChip} onPress={() => switchMode('login')}>
                <Ionicons name="arrow-back" size={18} color={COLORS.primary} />
                <Text style={styles.backChipText}>{t(lang, 'back')}</Text>
              </ScaleButton>
            </View>
          )}

          {errorMsg ? (
            <View style={styles.errBox}>
              <Ionicons name="alert-circle" size={18} color={COLORS.error} />
              <Text style={styles.errText}>{errorMsg}</Text>
            </View>
          ) : null}

          {mode === 'signup' && (
            <>
              <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'roleTitle')}</Text>
              <View style={styles.roleRow}>
                {[
                  {
                    id: 'physio',
                    icon: 'medkit',
                    label: t(lang, 'rolePhysio'),
                    hint: isUr ? 'پلان بنائیں' : 'Create & share plans',
                  },
                  {
                    id: 'patient',
                    icon: 'person',
                    label: t(lang, 'rolePatient'),
                    hint: isUr ? 'ورزش ٹریک کریں' : 'Track daily exercises',
                  },
                ].map(r => {
                  const active = role === r.id;
                  return (
                    <ScaleButton
                      key={r.id}
                      style={[styles.roleCard, active && styles.roleCardActive]}
                      onPress={() => setRole(r.id)}
                    >
                      <View style={[styles.roleIconWrap, active && styles.roleIconWrapActive]}>
                        <Ionicons name={r.icon} size={20} color={active ? '#fff' : COLORS.primary} />
                      </View>
                      <Text style={[styles.roleLabel, active && { color: '#fff' }]}>{r.label}</Text>
                      <Text style={[styles.roleHint, active && { color: COLORS.primaryTint }]}>{r.hint}</Text>
                    </ScaleButton>
                  );
                })}
              </View>

              <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'fullName')}</Text>
              <View style={[styles.inputWrap, focusedField === 'name' && styles.inputWrapFocused]}>
                <Ionicons name="person-outline" size={20} color={focusedField === 'name' ? COLORS.primary : COLORS.muted} />
                <TextInput
                  style={[styles.inputField, isUr && { textAlign: 'right' }]}
                  value={fullName}
                  onChangeText={setFullName}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField('')}
                  placeholder={isUr ? 'مثال: ڈاکٹر ثنا' : 'Dr. Sana Tariq'}
                  placeholderTextColor={COLORS.muted}
                />
              </View>
            </>
          )}

          <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'email')}</Text>
          <View style={[styles.inputWrap, focusedField === 'email' && styles.inputWrapFocused]}>
            <Ionicons name="mail-outline" size={20} color={focusedField === 'email' ? COLORS.primary : COLORS.muted} />
            <TextInput
              style={styles.inputField}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField('')}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="name@clinic.com"
              placeholderTextColor={COLORS.muted}
            />
          </View>

          {mode !== 'reset' && (
            <>
              <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'password')}</Text>
              <View style={[styles.inputWrap, focusedField === 'password' && styles.inputWrapFocused]}>
                <Ionicons name="lock-closed-outline" size={20} color={focusedField === 'password' ? COLORS.primary : COLORS.muted} />
                <TextInput
                  style={styles.inputField}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField('')}
                  secureTextEntry={!showPassword}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.muted}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(v => !v)}
                  style={styles.eyeBtn}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.muted} />
                </TouchableOpacity>
              </View>
            </>
          )}

          {mode === 'login' && (
            <TouchableOpacity style={styles.forgotWrap} onPress={() => switchMode('reset')}>
              <Text style={styles.forgotText}>{t(lang, 'resetPassword')}</Text>
            </TouchableOpacity>
          )}

          <ScaleButton
            style={styles.primaryBtn}
            onPress={handleSubmit}
            disabled={loading}
            accessibilityLabel={mode === 'signup' ? t(lang, 'signup') : mode === 'reset' ? t(lang, 'resetPassword') : t(lang, 'login')}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.primaryText}>
                  {mode === 'signup'
                    ? t(lang, 'signup')
                    : mode === 'reset'
                      ? (isUr ? 'ری سیٹ لنک بھیجیں' : 'Send Reset Link')
                      : t(lang, 'login')}
                </Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </>
            )}
          </ScaleButton>

          <View style={styles.trustFooter}>
            <Ionicons name="shield-checkmark" size={16} color={COLORS.primary} />
            <Text style={styles.trustText}>
              {isUr ? 'محفوظ کلینک گریڈ تصدیق' : 'Encrypted clinic-grade authentication'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  hero: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingBottom: 46,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { fontFamily: FONTS.extraBold, fontSize: 22, color: '#fff' },
  brandSub: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.primaryTint },
  langPill: {
    minWidth: 44,
    minHeight: 44,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 14,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  langText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 13 },
  heroTitle: { fontFamily: FONTS.extraBold, fontSize: 27, color: '#fff' },
  heroSub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.primaryTint, marginTop: 4 },
  card: {
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    marginTop: -26,
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 6,
    shadowColor: '#101A3A',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: 22,
    padding: 4,
    gap: 6,
    marginBottom: 8,
  },
  modeTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modeTabActive: {
    backgroundColor: COLORS.primary,
    elevation: 2,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  modeTabText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.muted },
  modeTabTextActive: { color: '#fff' },
  resetHeader: { marginBottom: 8, alignItems: 'flex-start' },
  backChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 20,
  },
  backChipText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primary },
  label: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.muted, marginTop: 14, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceLow,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: COLORS.outline,
  },
  inputWrapFocused: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.card,
  },
  inputField: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.text,
    paddingVertical: 12,
  },
  eyeBtn: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleCard: {
    flex: 1,
    padding: 14,
    borderRadius: 18,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  roleCardActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    elevation: 3,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  roleIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  roleIconWrapActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  roleLabel: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primary },
  roleHint: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.muted, textAlign: 'center' },
  forgotWrap: { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center', marginTop: 6 },
  forgotText: { fontFamily: FONTS.semiBold, fontSize: 13, color: COLORS.primary },
  primaryBtn: {
    width: '100%',
    height: 56,
    backgroundColor: COLORS.primary,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 18,
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  trustFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
  },
  trustText: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.muted },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorSoft, padding: 12, borderRadius: 14, marginTop: 6 },
  errText: { flex: 1, color: COLORS.errorText, fontFamily: FONTS.semiBold, fontSize: 13 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
});
