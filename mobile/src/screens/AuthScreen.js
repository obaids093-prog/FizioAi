import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { resetPassword, signIn, signUp } from '../services/supabaseAuth';
import HeroLogo from '../components/HeroLogo';
import LoginAmbientBackground from '../components/LoginAmbientBackground';
import GlassCard from '../components/GlassCard';
import { logLoginAnim } from '../utils/loginAnimDebug';
import {
  AnimatedCtaButton,
  AuthInput,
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

  if (score <= 1) return { score: 1, label: 'Weak password', labelUr: 'کمزور پاس ورڈ', color: COLORS.errorText };
  if (score === 2) return { score: 2, label: 'Fair password', labelUr: 'درمیانہ پاس ورڈ', color: COLORS.primaryContainer };
  if (score === 3) return { score: 3, label: 'Good password', labelUr: 'اچھا پاس ورڈ', color: COLORS.primaryContainer };
  return { score: 4, label: 'Strong password', labelUr: 'مضبوط پاس ورڈ', color: COLORS.primaryContainer };
}

const HERO_COPY = {
  signup: {
    en: { lead: 'Create', highlight: 'Account', sub: 'Start guided physiotherapy plans today' },
    ur: { lead: 'نیا اکاؤنٹ', highlight: 'بنائیں', sub: 'آج ہی رہنمائی شدہ فزیوتھراپی پلان شروع کریں' },
  },
  reset: {
    en: { lead: 'Reset', highlight: 'Password', sub: 'We will send a recovery link to your email' },
    ur: { lead: 'پاس ورڈ', highlight: 'ری سیٹ', sub: 'ہم آپ کے ای میل پر لنک بھیجیں گے' },
  },
  login: {
    en: { lead: 'Welcome', highlight: 'Back', sub: 'Sign in to your FizioAI clinic account' },
    ur: { lead: 'خوش', highlight: 'آمدید', sub: 'اپنے فزیو اے آئی اکاؤنٹ میں لاگ ان کریں' },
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

function AnimatedTitleWord({ text, index, isHighlight, shimmerDelay, isUr, triggerKey }) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : 12);
  const shimmerX = useSharedValue(-60);
  const shimmerOp = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      translateY.value = 0;
      shimmerOp.value = 0;
      return;
    }

    opacity.value = 0;
    translateY.value = 12;
    const delay = index * 75;
    logLoginAnim('title_word_reveal', `"${text}" delay=${delay}ms`);
    opacity.value = withDelay(delay, withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) }));
    translateY.value = withDelay(delay, withSpring(0, { damping: 16, stiffness: 170 }));

    if (isHighlight) {
      logLoginAnim('title_highlight_shimmer', `"${text}" single sweep at ${shimmerDelay}ms`);
      shimmerX.value = -50;
      shimmerOp.value = 0;
      shimmerOp.value = withDelay(
        shimmerDelay,
        withSequence(
          withTiming(0.85, { duration: 140 }),
          withTiming(0.85, { duration: 360 }),
          withTiming(0, { duration: 180 })
        )
      );
      shimmerX.value = withDelay(
        shimmerDelay,
        withTiming(130, { duration: 680, easing: Easing.inOut(Easing.ease) })
      );
    }
  }, [triggerKey, text, index, isHighlight, shimmerDelay, reducedMotion, opacity, translateY, shimmerX, shimmerOp]);

  const wordStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: shimmerOp.value,
    transform: [{ translateX: shimmerX.value }, { skewX: '-20deg' }],
  }));

  return (
    <Animated.View style={[styles.wordWrap, wordStyle]}>
      <Text style={[styles.heroTitle, isHighlight && styles.heroHighlight, isUr && styles.urduTitle]}>
        {text}
      </Text>
      {isHighlight && (
        <Animated.View pointerEvents="none" style={[styles.shimmerSweep, shimmerStyle]}>
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </Animated.View>
  );
}

function TitleReveal({ lead, highlight, isUr, triggerKey }) {
  const leadWords = useMemo(() => (lead || '').split(' ').filter(Boolean), [lead]);
  const shimmerDelay = (leadWords.length + 1) * 75 + 120;

  return (
    <View style={[styles.titleLine, isUr && styles.titleLineRtl]}>
      {leadWords.map((word, i) => (
        <AnimatedTitleWord
          key={`${triggerKey}-w-${i}`}
          text={word}
          index={i}
          isHighlight={false}
          shimmerDelay={shimmerDelay}
          isUr={isUr}
          triggerKey={triggerKey}
        />
      ))}
      <AnimatedTitleWord
        key={`${triggerKey}-hl`}
        text={highlight}
        index={leadWords.length}
        isHighlight
        shimmerDelay={shimmerDelay}
        isUr={isUr}
        triggerKey={triggerKey}
      />
    </View>
  );
}

function AuthHeroSection({
  topInset,
  mode,
  lang,
  isUr,
  emailValid,
  passwordValid,
  loading,
  success,
  shakeKey,
  heroCopy,
  langAnimStyle,
  onBack,
  onToggleLang,
}) {
  return (
    <View style={[styles.hero, { paddingTop: topInset + 14 }]}>
      <View style={[styles.heroTop, mode !== 'reset' && { justifyContent: 'flex-end' }]}>
        {mode === 'reset' && (
          <TouchableOpacity
            style={styles.backIconBtn}
            onPress={onBack}
            accessibilityLabel="Back to Log In"
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.text} />
          </TouchableOpacity>
        )}
        <GlassCard variant="pill" radius={999} contentStyle={styles.langSwitchTrack}>
          <Ionicons name="language" size={16} color={COLORS.primaryContainer} style={{ marginLeft: 6 }} />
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
        </GlassCard>
      </View>

      <HeroLogo
        emailValid={emailValid}
        passwordValid={passwordValid}
        loading={loading}
        success={success}
        shakeKey={shakeKey}
      />

      <Animated.View style={[styles.titleBlock, langAnimStyle]}>
        <TitleReveal
          lead={heroCopy.lead}
          highlight={heroCopy.highlight}
          isUr={isUr}
          triggerKey={`${mode}-${lang}`}
        />
        <Text style={[styles.heroSub, isUr && styles.urduBody]}>{heroCopy.sub}</Text>
      </Animated.View>
    </View>
  );
}

function AuthFormBanners({ errorMsg, infoMsg }) {
  return (
    <>
      {errorMsg ? (
        <View style={styles.errBanner}>
          <Ionicons name="alert-circle" size={20} color={COLORS.errorText} />
          <Text style={styles.errBannerText}>{errorMsg}</Text>
        </View>
      ) : null}
      {infoMsg ? (
        <View style={styles.infoBanner}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.primaryContainer} />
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

  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'reset'
  const [role, setRole] = useState('physio'); // 'physio' | 'patient'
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
  const sessionRef = useRef(null);

  // Glass card spring entrance + error horizontal shake
  const cardOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const cardY = useSharedValue(reducedMotion ? 0 : 30);
  const cardShakeX = useSharedValue(0);

  // Mode cross-fade & 16px slide, plus smooth EN <-> Urdu morph
  const formOpacity = useSharedValue(1);
  const formSlideX = useSharedValue(0);
  const langMorph = useSharedValue(1);
  const screenFade = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    logLoginAnim('form_card_entrance', 'spring slide up');
    cardOpacity.value = withDelay(80, withTiming(1, { duration: 340 }));
    cardY.value = withDelay(80, withSpring(0, { damping: 16, stiffness: 150 }));
  }, [reducedMotion, cardOpacity, cardY]);

  const handleToggleLang = () => {
    logLoginAnim('language_morph', `${lang} -> ${lang === 'en' ? 'ur' : 'en'}`);
    if (!reducedMotion) {
      langMorph.value = 0.25;
      langMorph.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    }
    onToggleLang();
  };

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardY.value }, { translateX: cardShakeX.value }],
  }));

  const formAnimStyle = useAnimatedStyle(() => ({
    opacity: formOpacity.value,
    transform: [{ translateX: formSlideX.value }],
  }));

  const langAnimStyle = useAnimatedStyle(() => ({
    opacity: langMorph.value,
  }));

  const rootFadeStyle = useAnimatedStyle(() => ({
    flex: 1,
    opacity: screenFade.value,
  }));

  const emailValid = isValidEmail(email);
  const passwordValid = password.length >= 8;
  const strength = useMemo(() => computeStrength(password), [password]);
  const heroCopy = getHeroCopy(mode, isUr);
  const btnCopy = getButtonCopy(mode, isUr);

  const triggerErrorFeedback = (msg, field = '') => {
    logLoginAnim('error_shake_and_coral_flash', `field=${field || 'form'}`);
    setErrorMsg(msg);
    setErrorField(field);
    setShakeKey((k) => k + 1);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
    if (!reducedMotion) {
      cardShakeX.value = withSequence(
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
    logLoginAnim('mode_switch_slide', `${mode} -> ${nextMode} (16px)`);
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

  const handleAuthSuccess = (session) => {
    sessionRef.current = session;
    setPendingSession(session);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    if (!reducedMotion) {
      screenFade.value = withDelay(280, withTiming(0.82, { duration: 240 }));
    }
  };

  const handleRippleComplete = useCallback(() => {
    if (sessionRef.current) {
      onAuthenticated(sessionRef.current);
    }
  }, [onAuthenticated]);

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
        const res = await signUp({ email: trimmedEmail, password, fullName, role });
        if (res.access_token) {
          handleAuthSuccess(res);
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
      handleAuthSuccess(session);
    } catch (err) {
      triggerErrorFeedback(
        err.message || (isUr ? 'ای میل یا پاس ورڈ غلط ہے' : 'Wrong email or password'),
        'password'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginAmbientBackground
      success={Boolean(pendingSession)}
      onRippleComplete={handleRippleComplete}
    >
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bgMint} />
      <Animated.View style={rootFadeStyle}>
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
              emailValid={emailValid}
              passwordValid={passwordValid}
              loading={loading}
              success={Boolean(pendingSession)}
              shakeKey={shakeKey}
              heroCopy={heroCopy}
              langAnimStyle={langAnimStyle}
              onBack={() => switchMode('login')}
              onToggleLang={handleToggleLang}
            />

            <Animated.View style={[styles.cardWrap, cardAnimStyle, langAnimStyle]}>
              <GlassCard variant="elevated" intensity={42} radius={28} contentStyle={styles.card}>
                <Animated.View style={[styles.formStack, formAnimStyle]}>
                  {mode !== 'reset' && (
                    <SlidingAuthSwitch
                      mode={mode}
                      loginLabel={t(lang, 'login')}
                      signupLabel={t(lang, 'signup')}
                      onSwitch={switchMode}
                      staggerIndex={0}
                    />
                  )}

                  <AuthFormBanners errorMsg={errorMsg} infoMsg={infoMsg} />

                  {mode === 'reset' && (
                    <>
                      <ForgotEnvelopeIllustration />
                      <Text style={[styles.resetDesc, isUr && styles.urduBody]}>
                        {isUr
                          ? 'اپنے فزیو اے آئی اکاؤنٹ سے منسلک ای میل درج کریں۔'
                          : 'Enter the email linked to your FizioAI clinic account.'}
                      </Text>
                    </>
                  )}

                  {mode === 'signup' && (
                    <>
                      <View style={[styles.roleRow, isUr && { flexDirection: 'row-reverse' }]}>
                        <TouchableOpacity
                          style={[styles.roleCard, role === 'physio' && styles.roleCardActive]}
                          onPress={() => setRole('physio')}
                          activeOpacity={0.85}
                        >
                          <View style={[styles.roleIconWrap, role === 'physio' && styles.roleIconWrapActive]}>
                            <Ionicons
                              name="medkit"
                              size={18}
                              color={role === 'physio' ? '#FFFFFF' : COLORS.primaryContainer}
                            />
                          </View>
                          <Text style={[styles.roleTitle, role === 'physio' && styles.roleTitleActive]}>
                            {t(lang, 'physioRole')}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.roleCard, role === 'patient' && styles.roleCardActive]}
                          onPress={() => setRole('patient')}
                          activeOpacity={0.85}
                        >
                          <View style={[styles.roleIconWrap, role === 'patient' && styles.roleIconWrapActive]}>
                            <Ionicons
                              name="heart"
                              size={18}
                              color={role === 'patient' ? '#FFFFFF' : COLORS.primaryContainer}
                            />
                          </View>
                          <Text style={[styles.roleTitle, role === 'patient' && styles.roleTitleActive]}>
                            {t(lang, 'patientRole')}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <AuthInput
                        label={t(lang, 'fullName')}
                        icon="person-outline"
                        value={fullName}
                        onChangeText={setFullName}
                        placeholder={isUr ? 'اپنا پورا نام درج کریں' : 'Enter your full name'}
                        hasError={errorField === 'name'}
                        shakeKey={shakeKey}
                        staggerIndex={1}
                        isUr={isUr}
                      />
                    </>
                  )}

                  <AuthInput
                    label={isUr ? 'ای میل' : 'Email address'}
                    icon="mail-outline"
                    value={email}
                    onChangeText={setEmail}
                    placeholder={isUr ? 'اپنا ای میل درج کریں' : 'Enter your email address'}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    hasError={errorField === 'email'}
                    shakeKey={shakeKey}
                    staggerIndex={mode === 'signup' ? 2 : 1}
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
                      staggerIndex={mode === 'signup' ? 3 : 2}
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
                    <TouchableOpacity
                      style={[styles.forgotLinkWrap, isUr && { alignSelf: 'flex-start' }]}
                      onPress={() => switchMode('reset')}
                    >
                      <Text style={styles.forgotLinkText}>{t(lang, 'resetPassword')}</Text>
                    </TouchableOpacity>
                  )}

                  <AnimatedCtaButton
                    label={btnCopy.idle}
                    loadingLabel={btnCopy.loading}
                    loading={loading}
                    onPress={handleSubmit}
                    staggerIndex={mode === 'signup' ? 4 : 3}
                    variant={mode === 'signup' ? 'coral' : 'teal'}
                  />

                  {mode === 'reset' ? (
                    <TouchableOpacity style={styles.backToLoginLink} onPress={() => switchMode('login')}>
                      <Text style={styles.forgotLinkText}>
                        {isUr ? 'لاگ ان پر واپس جائیں' : 'Back to Log In'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={[styles.trustRow, isUr && { flexDirection: 'row-reverse' }]}>
                      <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.primaryContainer} />
                      <Text style={styles.trustText}>
                        {isUr ? 'کلینک معیار کی محفوظ انکرپشن' : 'Encrypted, clinic grade security'}
                      </Text>
                    </View>
                  )}
                </Animated.View>
              </GlassCard>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    </LoginAmbientBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  hero: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    alignItems: 'center',
  },
  heroTop: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langSwitchTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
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
    backgroundColor: COLORS.primaryContainer,
  },
  langChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text,
  },
  langChipTextActive: {
    color: '#FFFFFF',
  },
  titleBlock: {
    alignItems: 'center',
  },
  titleLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 4,
  },
  titleLineRtl: {
    flexDirection: 'row-reverse',
  },
  wordWrap: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 8,
  },
  shimmerSweep: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 44,
  },
  heroTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 30,
    lineHeight: 38,
    color: COLORS.text,
    textAlign: 'center',
  },
  heroHighlight: {
    color: COLORS.primaryContainer,
  },
  heroSub: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.muted,
    textAlign: 'center',
  },
  urduTitle: {
    fontFamily: FONTS.urduBold,
    fontSize: 24,
    lineHeight: 46,
  },
  urduBody: {
    fontFamily: FONTS.urduRegular,
    lineHeight: 30,
  },
  cardWrap: {
    paddingHorizontal: 18,
  },
  card: {
    padding: 20,
  },
  formStack: {
    gap: 14,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleCard: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceLow,
    borderWidth: 1.5,
    borderColor: COLORS.outlineVariant,
    alignItems: 'center',
    gap: 6,
  },
  roleCardActive: {
    backgroundColor: '#FFFFFF',
    borderColor: COLORS.primaryContainer,
    shadowColor: COLORS.primaryContainer,
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  roleIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconWrapActive: {
    backgroundColor: COLORS.primaryContainer,
  },
  roleTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.muted,
    textAlign: 'center',
  },
  roleTitleActive: {
    color: COLORS.text,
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
    color: COLORS.primaryContainer,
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
    color: COLORS.primaryContainer,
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
