import React, { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Sora_400Regular, Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from '@expo-google-fonts/sora';
import { NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from './src/theme';
import { getSession, signOut } from './src/services/supabaseAuth';
import { fetchProgress, getCachedProgress, getPlan } from './src/services/api';
import Logo from './src/components/Logo';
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

  const [physioTab, setPhysioTab] = useState('home'); // 'home' | 'patients' | 'settings'
  const [patientSubView, setPatientSubView] = useState('record'); // 'record' | 'review'
  const [patientTab, setPatientTab] = useState('today'); // 'today' | 'progress' | 'profile'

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

  const animateTab = () => {
    tabFade.setValue(0.45);
    Animated.timing(tabFade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  };

  const switchPhysioTab = (next) => {
    if (next === physioTab) return;
    animateTab();
    setPhysioTab(next);
  };

  const switchPatientTab = (next) => {
    if (next === patientTab) return;
    animateTab();
    setPatientTab(next);
  };

  const openPlanById = async (planId) => {
    try {
      const res = await getPlan(planId);
      setActivePlan(res.plan);
      setPatientSubView('review');
      switchPhysioTab('patients');
    } catch (err) {
      setProgressError(err.message);
    }
  };

  if (!ready || !fontsLoaded) {
    return (
      <View style={styles.splashRoot}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
        <Logo size={96} onDark />
        <Text style={styles.splashBrand}>FizioAI</Text>
        <Text style={styles.splashTagline}>آپ کی آواز، مریض کی شفا</Text>
      </View>
    );
  }

  if (showOnboarding) {
    return <OnboardingView lang={lang} onToggleLang={toggleLang} onFinish={finishOnboarding} />;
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
  const tabs = role === 'patient'
    ? [
        { id: 'today', icon: 'calendar', label: isUr ? 'آج' : 'Today' },
        { id: 'progress', icon: 'stats-chart', label: isUr ? 'پیش رفت' : 'Progress' },
        { id: 'profile', icon: 'person', label: isUr ? 'پروفائل' : 'Profile' },
      ]
    : [
        { id: 'home', icon: 'home', label: isUr ? 'ہوم' : 'Home' },
        { id: 'patients', icon: 'people', label: isUr ? 'مریض' : 'Patients' },
        { id: 'settings', icon: 'settings', label: isUr ? 'ترتیبات' : 'Settings' },
      ];

  const activeTabId = role === 'patient' ? patientTab : physioTab;
  const onTabPress = role === 'patient' ? switchPatientTab : switchPhysioTab;
  const userName = session?.user?.user_metadata?.full_name || session?.user?.email || 'FizioAI';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <View style={[styles.heroHeader, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brandRow}>
          <Logo size={40} onDark />
          <View>
            <Text style={styles.brand}>FizioAI</Text>
            <Text style={styles.subBrand}>
              {role === 'physio'
                ? (isUr ? 'فزیوتھراپسٹ پورٹل' : 'Physiotherapist')
                : (isUr ? 'مریض ہوم کیئر' : 'Patient Home Care')}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <ScaleButton
            style={styles.headerActionBtn}
            onPress={toggleLang}
            accessibilityLabel="Toggle language EN or Urdu"
          >
            <Ionicons name="language" size={22} color="#fff" />
            <Text style={styles.headerActionText}>EN | اردو</Text>
          </ScaleButton>

          <ScaleButton
            style={styles.headerLogoutBtn}
            onPress={handleLogout}
            accessibilityLabel={isUr ? 'لاگ آؤٹ' : 'Log out'}
          >
            <Ionicons name="log-out-outline" size={22} color="#fff" />
            <Text style={styles.headerLogoutText}>{isUr ? 'خروج' : 'Logout'}</Text>
          </ScaleButton>
        </View>
      </View>

      <Animated.View style={{ flex: 1, opacity: tabFade }}>
        {role === 'patient' ? (
          <PatientHomeScreen
            lang={lang}
            section={patientTab}
            loading={progressLoading}
            error={progressError}
            data={progressData}
            onRefresh={loadData}
            onToggleLang={toggleLang}
            onLogout={handleLogout}
          />
        ) : (
          <>
            {physioTab === 'home' && (
              <PhysioHomeScreen
                lang={lang}
                loading={progressLoading}
                error={progressError}
                data={progressData}
                onRefresh={loadData}
                onGoRecord={() => {
                  setPatientSubView('record');
                  switchPhysioTab('patients');
                }}
                onOpenPlan={openPlanById}
              />
            )}

            {physioTab === 'patients' && (
              <View style={{ flex: 1 }}>
                <View style={styles.subSwitcher}>
                  <ScaleButton
                    style={[styles.subPill, patientSubView === 'record' && styles.subPillActive]}
                    onPress={() => setPatientSubView('record')}
                  >
                    <Text style={[styles.subPillText, patientSubView === 'record' && { color: '#fff' }]}>
                      {isUr ? 'نیا پلان' : 'New Plan'}
                    </Text>
                  </ScaleButton>
                  <ScaleButton
                    style={[styles.subPill, patientSubView === 'review' && styles.subPillActive]}
                    onPress={() => setPatientSubView('review')}
                  >
                    <Text style={[styles.subPillText, patientSubView === 'review' && { color: '#fff' }]}>
                      {isUr ? 'جائزہ' : 'AI Review'}
                    </Text>
                  </ScaleButton>
                </View>

                {patientSubView === 'record' ? (
                  <RecordScreen
                    lang={lang}
                    onPlanGenerated={(plan) => {
                      setActivePlan(plan);
                      loadData();
                      setPatientSubView('review');
                    }}
                  />
                ) : (
                  <PlanReviewScreen
                    lang={lang}
                    plan={activePlan}
                    onPlanUpdated={(p) => { setActivePlan(p); loadData(); }}
                    onPlanDeleted={() => { setActivePlan(null); loadData(); switchPhysioTab('home'); }}
                    onGoRecord={() => setPatientSubView('record')}
                  />
                )}
              </View>
            )}

            {physioTab === 'settings' && (
              <ScrollView style={styles.settingsScroll} contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
                <View style={styles.settingsCard}>
                  <View style={styles.brandRow}>
                    <Logo size={48} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.settingsName}>{userName}</Text>
                      <Text style={styles.settingsMeta}>{session?.user?.email}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.settingsCard}>
                  <Text style={styles.settingsTitle}>{isUr ? 'زبان تبدیل کریں' : 'App Language'}</Text>
                  <ScaleButton style={styles.secondaryBtn} onPress={toggleLang}>
                    <Ionicons name="language" size={20} color={COLORS.primary} />
                    <Text style={styles.secondaryText}>EN | اردو</Text>
                  </ScaleButton>
                </View>

                <ScaleButton style={styles.primaryBtn} onPress={handleLogout} accessibilityLabel="Log out">
                  <Ionicons name="log-out-outline" size={20} color="#fff" />
                  <Text style={styles.primaryText}>{isUr ? 'لاگ آؤٹ' : 'Log Out'}</Text>
                </ScaleButton>
              </ScrollView>
            )}
          </>
        )}
      </Animated.View>

      <View style={[styles.floatingTabWrap, { bottom: insets.bottom + 12 }]}>
        <View style={styles.floatingTabBar}>
          {tabs.map(item => {
            const active = activeTabId === item.id;
            return (
              <ScaleButton
                key={item.id}
                style={[styles.tabItem, active && styles.tabItemActive]}
                onPress={() => onTabPress(item.id)}
                accessibilityLabel={item.label}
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
      </View>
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
  splashRoot: { flex: 1, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', gap: 12 },
  splashBrand: { fontSize: 32, fontWeight: '800', color: '#fff', marginTop: 8 },
  splashTagline: { fontSize: 16, color: COLORS.primaryTint },
  heroHeader: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { fontFamily: FONTS.extraBold, fontSize: 20, color: '#fff' },
  subBrand: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.primaryTint },
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  headerActionBtn: {
    minWidth: 44,
    minHeight: 44,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  headerActionText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 12 },
  headerLogoutBtn: {
    minWidth: 44,
    minHeight: 44,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogoutText: { fontFamily: FONTS.semiBold, color: '#fff', fontSize: 10, marginTop: 1 },
  subSwitcher: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.outline,
  },
  subPill: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  subPillActive: { backgroundColor: COLORS.primary },
  subPillText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.muted },
  settingsScroll: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
  settingsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 2,
    shadowColor: '#101A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  settingsName: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.text },
  settingsMeta: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted, marginTop: 2 },
  settingsTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text, marginBottom: 12 },
  primaryBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 28,
  },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  secondaryBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 28,
  },
  secondaryText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 16 },
  floatingTabWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  floatingTabBar: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 32,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 8,
    shadowColor: '#101A3A',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
    borderRadius: 24,
  },
  tabItemActive: { backgroundColor: COLORS.primaryTint },
  tabLabel: { fontFamily: FONTS.semiBold, fontSize: 11, color: COLORS.muted },
});
