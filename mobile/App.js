import React, { useEffect, useRef, useState } from 'react';
import { Animated, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Sora_400Regular, Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from '@expo-google-fonts/sora';
import { NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from './src/theme';
import { t } from './src/i18n';
import { getSession, signOut } from './src/services/supabaseAuth';
import { fetchProgress, getCachedProgress, getPlan } from './src/services/api';
import ScaleButton from './src/components/ScaleButton';
import OnboardingView from './src/components/OnboardingView';
import AuthScreen from './src/screens/AuthScreen';
import PhysioHomeScreen from './src/screens/PhysioHomeScreen';
import RecordScreen from './src/screens/RecordScreen';
import PlanReviewScreen from './src/screens/PlanReviewScreen';
import PatientHomeScreen from './src/screens/PatientHomeScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});

const LANG_KEY = 'fizioai_lang';
const ONBOARD_KEY = 'fizioai_onboarded_v2';

function MainApp() {
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts({
    Sora_400Regular,
    Sora_600SemiBold,
    Sora_700Bold,
    Sora_800ExtraBold,
    NotoNastaliqUrdu_400Regular,
    NotoNastaliqUrdu_700Bold,
  });

  const [ready, setReady] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [session, setSession] = useState(null);
  const [lang, setLang] = useState('en');

  const [tab, setTab] = useState('home');
  const [progressData, setProgressData] = useState(null);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState('');
  const [activePlan, setActivePlan] = useState(null);

  const tabFade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    (async () => {
      try {
        const savedLang = await AsyncStorage.getItem(LANG_KEY);
        if (savedLang === 'ur' || savedLang === 'en') setLang(savedLang);
        const onboarded = await AsyncStorage.getItem(ONBOARD_KEY);
        if (!onboarded) setShowOnboarding(true);
        const sess = await getSession();
        if (sess) setSession(sess);
      } finally {
        setReady(true);
        SplashScreen.hideAsync().catch(() => {});
      }
    })();
  }, []);

  const role = session?.user?.user_metadata?.role || progressData?.role || 'physio';

  const loadData = async () => {
    if (!session) return;
    setProgressLoading(true);
    setProgressError('');
    try {
      const data = await fetchProgress();
      setProgressData(data);
    } catch (err) {
      const cached = await getCachedProgress();
      if (cached) {
        setProgressData(cached);
      } else {
        setProgressError(err.message || 'Could not reach server.');
      }
    } finally {
      setProgressLoading(false);
    }
  };

  useEffect(() => {
    if (session) loadData();
  }, [session?.user?.id]);

  const toggleLang = async () => {
    const next = lang === 'en' ? 'ur' : 'en';
    setLang(next);
    await AsyncStorage.setItem(LANG_KEY, next);
  };

  const finishOnboarding = async () => {
    await AsyncStorage.setItem(ONBOARD_KEY, '1');
    setShowOnboarding(false);
  };

  const handleLogout = async () => {
    await signOut();
    setSession(null);
    setProgressData(null);
    setActivePlan(null);
  };

  const switchTab = (next) => {
    if (next === tab) return;
    tabFade.setValue(0.4);
    setTab(next);
    Animated.timing(tabFade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  };

  const openPlanById = async (planId) => {
    try {
      const res = await getPlan(planId);
      setActivePlan(res.plan);
      switchTab('review');
    } catch (err) {
      setProgressError(err.message);
    }
  };

  if (!ready || !fontsLoaded) return null;

  if (showOnboarding) {
    return <OnboardingView lang={lang} onFinish={finishOnboarding} />;
  }

  if (!session) {
    return (
      <AuthScreen
        lang={lang}
        onToggleLang={toggleLang}
        onAuthenticated={(sess) => setSession(sess)}
      />
    );
  }

  const isUr = lang === 'ur';
  const physioTabs = [
    { id: 'home', icon: 'people', label: isUr ? 'مریض' : 'Patients' },
    { id: 'record', icon: 'mic', label: isUr ? 'ریکارڈ' : 'Record' },
    { id: 'review', icon: 'document-text', label: isUr ? 'جائزہ' : 'Review' },
  ];

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <View style={[styles.heroHeader, { paddingTop: Math.max(insets.top + 8, 18) }]}>
        <View>
          <Text style={styles.brand}>FizioAI</Text>
          <Text style={styles.subBrand}>
            {role === 'physio'
              ? (isUr ? 'فزیوتھراپسٹ پورٹل' : 'Physiotherapist Workspace')
              : (isUr ? 'مریض ہوم کیئر' : 'Patient Home Care')}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <ScaleButton style={styles.pillBtn} onPress={toggleLang}>
            <Text style={styles.pillText}>{isUr ? 'EN' : 'اردو'}</Text>
          </ScaleButton>
          <ScaleButton style={styles.pillBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color="#fff" />
          </ScaleButton>
        </View>
      </View>

      <Animated.View style={{ flex: 1, opacity: tabFade }}>
        {role === 'patient' ? (
          <PatientHomeScreen
            lang={lang}
            loading={progressLoading}
            error={progressError}
            data={progressData}
            onRefresh={loadData}
          />
        ) : (
          <>
            {tab === 'home' && (
              <PhysioHomeScreen
                lang={lang}
                loading={progressLoading}
                error={progressError}
                data={progressData}
                onRefresh={loadData}
                onGoRecord={() => switchTab('record')}
                onOpenPlan={openPlanById}
              />
            )}
            {tab === 'record' && (
              <RecordScreen
                lang={lang}
                onPlanGenerated={(plan) => {
                  setActivePlan(plan);
                  loadData();
                  switchTab('review');
                }}
              />
            )}
            {tab === 'review' && (
              <PlanReviewScreen
                lang={lang}
                plan={activePlan}
                onPlanUpdated={(p) => { setActivePlan(p); loadData(); }}
                onPlanDeleted={() => { setActivePlan(null); loadData(); switchTab('home'); }}
                onGoRecord={() => switchTab('record')}
              />
            )}
          </>
        )}
      </Animated.View>

      {role === 'physio' && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {physioTabs.map(item => {
            const active = tab === item.id;
            return (
              <ScaleButton
                key={item.id}
                style={[styles.tabItem, active && styles.tabItemActive]}
                onPress={() => switchTab(item.id)}
              >
                <Ionicons
                  name={active ? item.icon : `${item.icon}-outline`}
                  size={22}
                  color={active ? COLORS.primary : COLORS.muted}
                />
                <Text style={[styles.tabLabel, active && { color: COLORS.primary, fontFamily: FONTS.bold }]}>
                  {item.label}
                </Text>
              </ScaleButton>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  heroHeader: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingBottom: 16,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { fontFamily: FONTS.extraBold, fontSize: 22, color: '#fff' },
  subBrand: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.primaryTint },
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pillBtn: { backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  pillText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 13 },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.outline,
    paddingTop: 10,
    paddingHorizontal: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 6, borderRadius: 18 },
  tabItemActive: { backgroundColor: COLORS.primaryTint },
  tabLabel: { fontFamily: FONTS.semiBold, fontSize: 11, color: COLORS.muted },
});
