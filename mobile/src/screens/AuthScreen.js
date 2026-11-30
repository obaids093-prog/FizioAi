import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { resetPassword, signIn, signUp } from '../services/supabaseAuth';
import HeroLogo from '../components/HeroLogo';
import {
  AnimatedCtaButton,
  AuthInput,
  AuthSuccessCard,
  ForgotEnvelopeIllustration,
  PasswordStrengthMeter,
  SlidingAuthSwitch,
} from '../components/AuthFields';

function isValidEmail(val) {
  const s = (val || '').trim();
  if (!s || s.includes(' ')) return false;
  const parts = s.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const dotIdx = parts[1].indexOf('.');
  return dotIdx > 0 && dotIdx < parts[1].length - 1;
}

function computeStrength(pw) {
  if (!pw) return { score: 0, label: '', labelUr: '', color: COLORS.surfaceLow };
  let score = 0;
  if (pw.length >= 5) score += 1;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak password', labelUr: 'کمزور پاس ورڈ', color: COLORS.error };
  if (score === 2) return { score: 2, label: 'Fair password', labelUr: 'درمیانہ پاس ورڈ', color: COLORS.primaryContainer };
  if (score === 3) return { score: 3, label: 'Good password', labelUr: 'اچھا پاس ورڈ', color: COLORS.primary };
  return { score: 4, label: 'Strong password', labelUr: 'مضبوط پاس ورڈ', color: COLORS.primary };
}

const HERO_COPY = {
  success: {
    en: { title: 'All aligned', sub: 'Your FizioAI workspace is verified' },
    ur: { title: 'سب تیار ہے', sub: 'آپ کا فزیو اے آئی اکاؤنٹ تصدیق شدہ ہے' },
  },
  signup: {
    en: { title: 'Create account', sub: 'Start guided physiotherapy plans today' },
    ur: { title: 'نیا اکاؤنٹ بنائیں', sub: 'آج ہی رہنمائی شدہ فزیوتھراپی پلان شروع کریں' },
  },
  reset: {
    en: { title: 'Reset password', sub: 'We will send a recovery link to your email' },
    ur: { title: 'پاس ورڈ ری سیٹ', sub: 'ہم آپ کے ای میل پر لنک بھیجیں گے' },
  },
  login: {
    en: { title: 'Welcome back', sub: 'Sign in to your FizioAI clinic account' },
    ur: { title: 'خوش آمدید', sub: 'اپنے فزیو اے آئی اکاؤنٹ میں لاگ ان کریں' },
  },
};

function getHeroCopy(mode, isUr) {
  const entry = HERO_COPY[mode] || HERO_COPY.login;
  return isUr ? entry.ur : entry.en;
}

function getButtonCopy(mode, isUr) {
  if (mode === 'signup') {
    return {
      idle: isUr ? 'اکاؤنٹ بنائیں' : 'Create Account',
      loading: isUr ? 'اکاؤنٹ بن رہا ہے' : 'Creating account',
    };
  }
  if (mode === 'reset') {
    return {
      idle: isUr ? 'ری سیٹ لنک بھیجیں' : 'Send reset link',
      loading: isUr ? 'لنک بھیجا جا رہا ہے' : 'Sending reset link',
    };
  }
  return {
    idle: isUr ? 'لاگ ان کریں' : 'Log In',
    loading: isUr ? 'سائن ان ہو رہا ہے' : 'Signing you in',
  };
}

function validateForm({ mode, email, password, fullName, isUr }) {
  if (!isValidEmail(email)) {
    return {
      field: 'email',
      msg: isUr ? 'درست ای میل ایڈریس درج کریں۔' : 'Please enter a valid email address.',
    };
  }
  if (mode === 'signup' && fullName.trim().length < 2) {
    return {
      field: 'name',
      msg: isUr ? 'اپنا پورا نام درج کریں۔' : 'Please enter your full name.',
    };
  }
  if (mode !== 'reset' && password.length < 6) {
    return {
      field: 'password',
      msg: isUr ? 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔' : 'Password must be at least 6 characters.',
    };
  }
  return null;
}

function AuthHeroSection({
  topInset,
  mode,
  lang,
  isUr,
  aligned,
  heroCopy,
  heroAnimStyle,
  onBack,
  onToggleLang,
}) {
  return (
    <Animated.View style={[styles.hero, { paddingTop: topInset + 14 }, heroAnimStyle]}>
      <View style={styles.heroGradClip}>
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="authHeroGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#1E3FAE" />
              <Stop offset="1" stopColor="#122A7A" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#authHeroGrad)" />
        </Svg>
        <View style={styles.rippleOuter} />
        <View style={styles.rippleInner} />
      </View>

      <View style={[styles.heroTop, mode !== 'reset' && { justifyContent: 'flex-end' }]}>
        {mode === 'reset' && (
          <TouchableOpacity
            style={styles.backIconBtn}
            onPress={onBack}
            accessibilityLabel="Back to Log In"
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
        <View style={styles.langSwitchTrack}>
          <Ionicons name="language" size={16} color={COLORS.primaryTint} style={{ marginLeft: 6 }} />
          <TouchableOpacity
            style={[styles.langChip, lang === 'en' && styles.langChipActive]}
            onPress={() => { if (lang !== 'en') onToggleLang(); }}
          >
            <Text style={[styles.langChipText, lang === 'en' && styles.langChipTextActive]}>EN</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.langChip, lang === 'ur' && styles.langChipActive]}
            onPress={() => { if (lang !== 'ur') onToggleLang(); }}
          >
            <Text style={[styles.langChipText, lang === 'ur' && styles.langChipTextActive]}>اردو</Text>
          </TouchableOpacity>
        </View>
      </View>

      <HeroLogo aligned={aligned} />

      <Text style={[styles.heroTitle, isUr && styles.urduTitle]}>{heroCopy.title}</Text>
      <Text style={[styles.heroSub, isUr && styles.urduBody]}>{heroCopy.sub}</Text>
    </Animated.View>
  );
}

function AuthFormBanners({ errorMsg, infoMsg, errBannerStyle }) {
  return (
    <>
      {errorMsg ? (
        <Animated.View style={[styles.errBanner, errBannerStyle]}>
          <Ionicons name="alert-circle" size={20} color={COLORS.error} />
          <Text style={styles.errBannerText}>{errorMsg}</Text>
        </Animated.View>
      ) : null}
      {infoMsg ? (
        <View style={styles.infoBanner}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
          <Text style={styles.infoBannerText}>{infoMsg}</Text>
        </View>
      ) : null}
    </>
  );
}

export default function AuthScreen({ lang, onToggleLang, onAuthenticated }) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const isUr = lang === 'ur';

  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'reset' | 'success'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorField, setErrorField] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [pendingSession, setPendingSession] = useState(null);
  const transitionTimerRef = useRef(null);

  // Staggered entrance shared values
  const heroOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const heroY = useSharedValue(reducedMotion ? 0 : -14);
  const cardOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const cardY = useSharedValue(reducedMotion ? 0 : 28);

  // Mode cross-fade & 16px slide
  const formOpacity = useSharedValue(1);
  const formSlideX = useSharedValue(0);
  const errShakeX = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    heroOpacity.value = withTiming(1, { duration: 320 });
    heroY.value = withSpring(0, { damping: 18, stiffness: 160 });
    cardOpacity.value = withDelay(90, withTiming(1, { duration: 340 }));
    cardY.value = withDelay(90, withSpring(0, { damping: 18, stiffness: 150 }));
  }, [reducedMotion, heroOpacity, heroY, cardOpacity, cardY]);

  useEffect(() => () => clearTimeout(transitionTimerRef.current), []);

  const heroAnimStyle = useAnimatedStyle(() => ({
    opacity: heroOpacity.value,
    transform: [{ translateY: heroY.value }],
  }));

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardY.value }],
  }));

  const formAnimStyle = useAnimatedStyle(() => ({
    opacity: formOpacity.value,
    transform: [{ translateX: formSlideX.value }],
  }));

  const errBannerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: errShakeX.value }],
  }));

  const strength = useMemo(() => computeStrength(password), [password]);
  const isFormAligned = isValidEmail(email) && password.length >= 8;
  const heroCopy = getHeroCopy(mode, isUr);
  const btnCopy = getButtonCopy(mode, isUr);

  const triggerErrorFeedback = (msg, field = '') => {
    setErrorMsg(msg);
    setErrorField(field);
    setShakeKey((k) => k + 1);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
    if (!reducedMotion) {
      errShakeX.value = withSequence(
        withTiming(-8, { duration: 45 }),
        withTiming(8, { duration: 45 }),
        withTiming(-6, { duration: 45 }),
        withTiming(6, { duration: 45 }),
        withTiming(0, { duration: 40 })
      );
    }
  };

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    setErrorMsg('');
    setErrorField('');
    setInfoMsg('');
    if (!reducedMotion) {
      const dir = nextMode === 'signup' ? 16 : -16;
      formOpacity.value = 0;
      formSlideX.value = dir;
      formOpacity.value = withTiming(1, { duration: 220 });
      formSlideX.value = withSpring(0, { damping: 18, stiffness: 180 });
    }
    setMode(nextMode);
  };

  const completeAuthSuccess = (session) => {
    setPendingSession(session);
    setMode('success');
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    transitionTimerRef.current = setTimeout(() => {
      onAuthenticated(session);
    }, 1150);
  };

  const handleSubmit = async () => {
    setErrorMsg('');
    setErrorField('');
    setInfoMsg('');
    const trimmedEmail = email.trim();
    const invalid = validateForm({ mode, email: trimmedEmail, password, fullName, isUr });
    if (invalid) {
      triggerErrorFeedback(invalid.msg, invalid.field);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await resetPassword(trimmedEmail);
        setInfoMsg(
          isUr
            ? 'پاس ورڈ ری سیٹ لنک آپ کے ای میل پر بھیج دیا گیا ہے۔ اپنا ان باکس چیک کریں۔'
            : 'Recovery link sent! Check your email inbox to reset your password.'
        );
        switchMode('login');
        return;
      }
      if (mode === 'signup') {
        const res = await signUp({ email: trimmedEmail, password, fullName, role: 'physio' });
        if (res.access_token) {
          completeAuthSuccess(res);
          return;
        }
        setInfoMsg(
          isUr
            ? 'اکاؤنٹ بن گیا! براہ کرم اپنا ای میل تصدیق کر کے لاگ ان کریں۔'
            : 'Account created! Please verify your email and log in.'
        );
        switchMode('login');
        return;
      }
      const session = await signIn({ email: trimmedEmail, password });
      completeAuthSuccess(session);
    } catch (err) {
      triggerErrorFeedback(err.message || (isUr ? 'ای میل یا پاس ورڈ غلط ہے' : 'Wrong email or password'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: Math.max(insets.bottom, 16) + 24,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <AuthHeroSection
          topInset={insets.top}
          mode={mode}
          lang={lang}
          isUr={isUr}
          aligned={isFormAligned || mode === 'success'}
          heroCopy={heroCopy}
          heroAnimStyle={heroAnimStyle}
          onBack={() => switchMode('login')}
          onToggleLang={onToggleLang}
        />

        {/* Overlapping White Form Card (-40px, 32px radius) */}
        <Animated.View style={[styles.cardWrap, cardAnimStyle]}>
          <View style={styles.card}>
            {mode === 'success' ? (
              <AuthSuccessCard
                isUr={isUr}
                onContinue={() => {
                  clearTimeout(transitionTimerRef.current);
                  if (pendingSession) onAuthenticated(pendingSession);
                }}
              />
            ) : (
              <Animated.View style={[styles.formStack, formAnimStyle]}>
                {mode !== 'reset' && (
                  <SlidingAuthSwitch
                    mode={mode}
                    loginLabel={t(lang, 'login')}
                    signupLabel={t(lang, 'signup')}
                    onSwitch={switchMode}
                  />
                )}

                <AuthFormBanners
                  errorMsg={errorMsg}
                  infoMsg={infoMsg}
                  errBannerStyle={errBannerStyle}
                />

                {mode === 'reset' && (
                  <>
                    <ForgotEnvelopeIllustration />
                    <Text style={[styles.resetDesc, isUr && styles.urduBody]}>
                      {isUr
                        ? 'اپنے فزیو اے آئی اکاؤنٹ سے منسلک ای میل درج کریں۔'
                        : 'Enter the email linked to your FizioAI clinic or patient account.'}
                    </Text>
                  </>
                )}

                {mode === 'signup' && (
                  <AuthInput
                    label={t(lang, 'fullName')}
                    icon="person-outline"
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder={isUr ? 'مثال: ڈاکٹر ثنا طارق' : 'Dr. Sana Tariq'}
                    hasError={errorField === 'name'}
                    shakeKey={shakeKey}
                    staggerIndex={0}
                    isUr={isUr}
                  />
                )}

                <AuthInput
                  label={isUr ? 'ای میل' : 'Email address'}
                  icon="mail-outline"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@clinic.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  hasError={errorField === 'email'}
                  shakeKey={shakeKey}
                  staggerIndex={1}
                  isUr={isUr}
                />

                {mode !== 'reset' && (
                  <AuthInput
                    label={t(lang, 'password')}
                    icon="lock-closed-outline"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    secureTextEntry={!showPassword}
                    hasError={errorField === 'password'}
                    shakeKey={shakeKey}
                    staggerIndex={2}
                    isUr={isUr}
                    rightToggle={(
                      <TouchableOpacity
                        onPress={() => setShowPassword((v) => !v)}
                        style={styles.eyeBtn}
                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={20}
                          color={COLORS.muted}
                        />
                      </TouchableOpacity>
                    )}
                  />
                )}

                {mode === 'signup' && (
                  <PasswordStrengthMeter password={password} strength={strength} isUr={isUr} />
                )}

                {mode === 'login' && (
                  <TouchableOpacity style={styles.forgotLinkWrap} onPress={() => switchMode('reset')}>
                    <Text style={styles.forgotLinkText}>{t(lang, 'resetPassword')}</Text>
                  </TouchableOpacity>
                )}

                <AnimatedCtaButton
                  label={btnCopy.idle}
                  loadingLabel={btnCopy.loading}
                  loading={loading}
                  onPress={handleSubmit}
                />

                {mode === 'reset' ? (
                  <TouchableOpacity style={styles.backToLoginLink} onPress={() => switchMode('login')}>
                    <Text style={styles.forgotLinkText}>
                      {isUr ? 'لاگ ان پر واپس جائیں' : 'Back to Log In'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.trustRow}>
                    <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.trustText}>
                      {isUr ? 'کلینک معیار کی محفوظ انکرپشن' : 'Encrypted, clinic grade security'}
                    </Text>
                  </View>
                )}
              </Animated.View>
            )}
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  hero: {
    paddingHorizontal: 20,
    paddingBottom: 64,
    alignItems: 'center',
    overflow: 'hidden',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  heroGradClip: {
    ...StyleSheet.absoluteFillObject,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
    alignItems: 'center',
  },
  rippleOuter: {
    position: 'absolute',
    top: 44,
    width: 310,
    height: 310,
    borderRadius: 155,
    borderWidth: 1,
    borderColor: 'rgba(220, 230, 250, 0.08)',
  },
  rippleInner: {
    position: 'absolute',
    top: 84,
    width: 230,
    height: 230,
    borderRadius: 115,
    borderWidth: 1,
    borderColor: 'rgba(220, 230, 250, 0.14)',
  },
  heroTop: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(50, 86, 199, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langSwitchTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(50, 86, 199, 0.85)',
    gap: 4,
  },
  langChip: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langChipActive: {
    backgroundColor: '#FFFFFF',
  },
  langChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  langChipTextActive: {
    color: COLORS.primary,
  },
  heroTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 28,
    lineHeight: 36,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 4,
  },
  heroSub: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.primaryTint,
    textAlign: 'center',
  },
  urduTitle: {
    fontFamily: FONTS.urduBold,
    fontSize: 24,
    lineHeight: 44,
  },
  urduBody: {
    fontFamily: FONTS.urduRegular,
    lineHeight: 30,
  },
  cardWrap: {
    paddingHorizontal: 16,
    marginTop: -40,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 32,
    padding: 20,
    shadowColor: '#122A7A',
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  formStack: {
    gap: 14,
  },
  eyeBtn: {
    padding: 6,
  },
  forgotLinkWrap: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
  },
  forgotLinkText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.primary,
  },
  backToLoginLink: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  resetDesc: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 22,
  },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.errorSoft,
    borderWidth: 1,
    borderColor: COLORS.error,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errBannerText: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.errorText,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryTint,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  infoBannerText: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.primary,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 4,
  },
  trustText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.muted,
  },
});
