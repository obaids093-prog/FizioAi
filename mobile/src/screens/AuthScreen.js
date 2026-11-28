import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { resetPassword, signIn, signUp } from '../services/supabaseAuth';
import ScaleButton from '../components/ScaleButton';

export default function AuthScreen({ lang, onToggleLang, onAuthenticated }) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';

  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'reset'
  const [role, setRole] = useState('physio');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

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
          Alert.alert('FizioAI', isUr ? 'اکاؤنٹ بن گیا! براہ کرم ای میل تصدیق کر کے لاگ ان کریں۔' : 'Account created! Please check your email and log in.');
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
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: Math.max(insets.bottom + 20, 32) }} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { paddingTop: Math.max(insets.top + 12, 36) }]}>
          <View style={styles.heroTop}>
            <Text style={styles.brand}>FizioAI</Text>
            <ScaleButton style={styles.langPill} onPress={onToggleLang}>
              <Text style={styles.langText}>{isUr ? 'English' : 'اردو'}</Text>
            </ScaleButton>
          </View>
          <Text style={[styles.heroTitle, isUr && styles.urdu]}>
            {mode === 'signup' ? t(lang, 'signup') : mode === 'reset' ? t(lang, 'resetPassword') : t(lang, 'login')}
          </Text>
          <Text style={[styles.heroSub, isUr && styles.urdu]}>{t(lang, 'tagline')}</Text>
        </View>

        <View style={styles.card}>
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
                  { id: 'physio', icon: 'medkit', label: t(lang, 'rolePhysio') },
                  { id: 'patient', icon: 'person', label: t(lang, 'rolePatient') },
                ].map(r => (
                  <ScaleButton
                    key={r.id}
                    style={[styles.roleCard, role === r.id && styles.roleCardActive]}
                    onPress={() => setRole(r.id)}
                  >
                    <Ionicons name={r.icon} size={22} color={role === r.id ? '#fff' : COLORS.primary} />
                    <Text style={[styles.roleLabel, role === r.id && { color: '#fff' }]}>{r.label}</Text>
                  </ScaleButton>
                ))}
              </View>

              <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'fullName')}</Text>
              <TextInput
                style={[styles.input, isUr && { textAlign: 'right' }]}
                value={fullName}
                onChangeText={setFullName}
                placeholder={isUr ? 'مثال: ڈاکٹر ثنا' : 'Your full name'}
              />
            </>
          )}

          <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'email')}</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="name@clinic.com"
          />

          {mode !== 'reset' && (
            <>
              <Text style={[styles.label, isUr && styles.urdu]}>{t(lang, 'password')}</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="••••••••"
              />
            </>
          )}

          <ScaleButton style={styles.primaryBtn} onPress={handleSubmit} disabled={loading}>
            <Text style={styles.primaryText}>
              {loading
                ? (isUr ? 'انتظار کریں...' : 'Please wait...')
                : mode === 'signup'
                  ? t(lang, 'signup')
                  : mode === 'reset'
                    ? t(lang, 'resetPassword')
                    : t(lang, 'login')}
            </Text>
          </ScaleButton>

          <View style={styles.linksRow}>
            {mode === 'login' ? (
              <>
                <ScaleButton onPress={() => { setErrorMsg(''); setMode('signup'); }}>
                  <Text style={styles.linkText}>{t(lang, 'signup')}</Text>
                </ScaleButton>
                <ScaleButton onPress={() => { setErrorMsg(''); setMode('reset'); }}>
                  <Text style={styles.linkText}>{t(lang, 'resetPassword')}</Text>
                </ScaleButton>
              </>
            ) : (
              <ScaleButton onPress={() => { setErrorMsg(''); setMode('login'); }}>
                <Text style={styles.linkText}>{t(lang, 'login')}</Text>
              </ScaleButton>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  hero: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingBottom: 34, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  brand: { fontFamily: FONTS.extraBold, fontSize: 22, color: '#fff' },
  langPill: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  langText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 13 },
  heroTitle: { fontFamily: FONTS.extraBold, fontSize: 26, color: '#fff' },
  heroSub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.primaryTint, marginTop: 4 },
  card: { backgroundColor: COLORS.card, marginHorizontal: 16, marginTop: -18, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: COLORS.outline },
  label: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.muted, marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceLow, borderRadius: 14, padding: 14, fontSize: 15, fontFamily: FONTS.regular, color: COLORS.text, borderWidth: 1, borderColor: COLORS.outline },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleCard: { flex: 1, padding: 14, borderRadius: 16, backgroundColor: COLORS.primaryTint, alignItems: 'center', gap: 6 },
  roleCardActive: { backgroundColor: COLORS.primary },
  roleLabel: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primary },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: 30, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  linksRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  linkText: { fontFamily: FONTS.semiBold, color: COLORS.primary, fontSize: 13 },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorSoft, padding: 12, borderRadius: 14 },
  errText: { flex: 1, color: COLORS.errorText, fontFamily: FONTS.semiBold, fontSize: 13 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
});
