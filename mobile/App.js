import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Sora_400Regular, Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from '@expo-google-fonts/sora';
import { NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from './src/theme';
import { t } from './src/i18n';
import { getSession, signOut } from './src/services/supabaseAuth';
import { fetchProfile, fetchProgress, getCachedProgress, getPlan, wakeServer } from './src/services/api';
import Logo from './src/components/Logo';
import ScaleButton from './src/components/ScaleButton';
import GradientBackground from './src/components/GradientBackground';
import GlassCard from './src/components/GlassCard';
import GlassTabBar from './src/components/GlassTabBar';
import SplashView from './src/components/SplashView';
import OnboardingView from './src/components/OnboardingView';
import AuthScreen from './src/screens/AuthScreen';
import PhysioHomeScreen from './src/screens/PhysioHomeScreen';
import PatientsListScreen from './src/screens/PatientsListScreen';
import PatientDetailScreen from './src/screens/PatientDetailScreen';
import RecordScreen from './src/screens/RecordScreen';
import PlansListScreen from './src/screens/PlansListScreen';
import PlanReviewScreen from './src/screens/PlanReviewScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import PatientHomeScreen from './src/screens/PatientHomeScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});

const LANG_KEY = 'fizioai_lang';
const ONBOARD_KEY = 'fizioai_onboarded_v2';

function getSplashStatus(fontsLoaded, sessionChecked, lang = 'en') {
  const isUr = lang === 'ur';
  if (!fontsLoaded) return isUr ? 'فونٹس لوڈ ہو رہے ہیں...' : 'Loading typography...';
  if (!sessionChecked) return isUr ? 'سیشن بحال ہو رہا ہے...' : 'Restoring session...';
  return isUr ? 'آپ کا کلینک تیار ہو رہا ہے' : 'Preparing your workspace';
}

function computeSplashProgress(fontsLoaded, sessionChecked, serverChecked) {
  return (fontsLoaded ? 0.34 : 0) + (sessionChecked ? 0.33 : 0) + (serverChecked ? 0.33 : 0);
}

function AppHeader({ topInset, isUr, subtitle, userName, avatarUrl, onToggleLang }) {
  return (
    <View
      style={[
        styles.topHeader,
        { paddingTop: Math.max(topInset, Platform.OS === 'web' ? 12 : 8) + 8 },
        isUr && styles.rowReverse,
      ]}
    >
      <View style={[styles.brandRow, isUr && styles.rowReverse]}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.headerAvatar} />
        ) : (
          <Logo size={42} />
        )}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.subBrand, isUr && { textAlign: 'right' }]}>
            {subtitle}
          </Text>
          <Text numberOfLines={1} style={[styles.brand, isUr && { textAlign: 'right' }]}>{userName}</Text>
        </View>
      </View>

      <ScaleButton
        onPress={onToggleLang}
        containerStyle={styles.langToggleBtn}
        accessibilityLabel="Toggle language EN or Urdu"
      >
        <GlassCard variant="pill" radius={22} contentStyle={styles.headerActionBtn}>
          <View style={[styles.langChip, !isUr && styles.langChipActive]}>
            <Text style={[styles.langEn, !isUr && styles.langChipTextActive]}>EN</Text>
          </View>
          <View style={[styles.langChip, isUr && styles.langChipActive]}>
            <Text style={[styles.langUr, isUr && styles.langChipTextActive]}>اردو</Text>
          </View>
        </GlassCard>
      </ScaleButton>
    </View>
  );
}

function useAppBootstrap() {
  const [fontsLoaded] = useFonts({
    Sora_400Regular,
    Sora_600SemiBold,
    Sora_700Bold,
    Sora_800ExtraBold,
    NotoNastaliqUrdu_400Regular,
    NotoNastaliqUrdu_700Bold,
  });
  const [sessionChecked, setSessionChecked] = useState(false);
  const [serverChecked, setServerChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [session, setSession] = useState(null);
  const [lang, setLang] = useState('en');

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      try {
        const [savedLang, onboarded, sess] = await Promise.all([
          AsyncStorage.getItem(LANG_KEY),
          AsyncStorage.getItem(ONBOARD_KEY),
          getSession(),
        ]);
        if (!active) return;
        if (savedLang === 'ur' || savedLang === 'en') setLang(savedLang);
        if (!onboarded) setShowOnboarding(true);
        if (sess) setSession(sess);
      } finally {
        if (active) setSessionChecked(true);
      }

      const awake = await wakeServer(3500);
      if (!awake) wakeServer().catch(() => {});
      if (active) setServerChecked(true);
    };

    bootstrap().catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (fontsLoaded && sessionChecked) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, sessionChecked]);

  return {
    fontsLoaded,
    sessionChecked,
    serverChecked,
    showOnboarding,
    setShowOnboarding,
    session,
    setSession,
    lang,
    setLang,
  };
}

function getRoleSubtitle(role, isUr, clinicName) {
  if (role === 'physio') {
    if (clinicName) return clinicName;
    return isUr ? 'فزیوتھراپسٹ پورٹل' : 'Physiotherapist';
  }
  return isUr ? 'مریض ہوم کیئر' : 'Patient Home Care';
}

function buildTabs(role, lang, isUr) {
  if (role === 'patient') {
    return [
      { id: 'today', icon: 'calendar', label: isUr ? 'آج' : 'Today' },
      { id: 'progress', icon: 'stats-chart', label: isUr ? 'پیش رفت' : 'Progress' },
      { id: 'profile', icon: 'person', label: isUr ? 'پروفائل' : 'Profile' },
    ];
  }
  return [
    { id: 'home', icon: 'home', label: t(lang, 'tabHome') },
    { id: 'patients', icon: 'people', label: t(lang, 'tabPatients') },
    { id: 'new_plan', icon: 'mic', label: t(lang, 'tabNewPlan'), center: true },
    { id: 'plans', icon: 'document-text', label: t(lang, 'tabPlans') },
    { id: 'profile', icon: 'person', label: t(lang, 'tabProfile') },
  ];
}

function PhysioWorkspace({
  lang,
  physioTab,
  reviewingPlan,
  reviewReturnTab,
  selectedPatient,
  preselectedPatient,
  session,
  profileData,
  progressData,
  progressLoading,
  wakingUp,
  progressError,
  refreshTrigger,
  setReviewingPlan,
  setReviewReturnTab,
  setSelectedPatient,
  setPreselectedPatient,
  setProfileData,
  switchPhysioTab,
  openPatientDetail,
  loadData,
  openPlanById,
  handleLogout,
  resetSessionState,
}) {
  if (reviewingPlan) {
    return (
      <PlanReviewScreen
        lang={lang}
        plan={reviewingPlan}
        whatsappTemplate={profileData?.whatsapp_template}
        onBack={() => setReviewingPlan(null)}
        onPlanUpdated={(p) => {
          setReviewingPlan(p);
          loadData();
        }}
        onPlanDeleted={() => {
          setReviewingPlan(null);
          loadData();
          switchPhysioTab(reviewReturnTab || 'plans');
        }}
        onGoRecord={() => {
          setReviewingPlan(null);
          switchPhysioTab('new_plan');
        }}
      />
    );
  }

  if (physioTab === 'home') {
    return (
      <PhysioHomeScreen
        lang={lang}
        loading={progressLoading}
        wakingUp={wakingUp}
        error={progressError}
        data={progressData}
        onRefresh={loadData}
        onGoRecord={() => switchPhysioTab('new_plan')}
        onGoPatients={() => switchPhysioTab('patients')}
        onGoPlans={() => switchPhysioTab('plans')}
        onOpenPlan={(planId) => openPlanById(planId, 'home')}
        onOpenPatient={openPatientDetail}
      />
    );
  }

  if (physioTab === 'patients') {
    if (selectedPatient) {
      return (
        <PatientDetailScreen
          lang={lang}
          patientId={selectedPatient.id}
          initialPatient={selectedPatient}
          whatsappTemplate={profileData?.whatsapp_template}
          onBack={() => setSelectedPatient(null)}
          onNewPlanForPatient={(pt) => {
            setPreselectedPatient(pt);
            setSelectedPatient(null);
            switchPhysioTab('new_plan');
          }}
          onOpenPlan={(planId) => openPlanById(planId, 'patients')}
          onDataChanged={loadData}
        />
      );
    }
    return (
      <PatientsListScreen
        lang={lang}
        loading={progressLoading}
        error={progressError}
        data={progressData}
        refreshTrigger={refreshTrigger}
        onRefresh={loadData}
        onGoRecord={() => switchPhysioTab('new_plan')}
        onOpenPatientDetail={(pt) => setSelectedPatient(pt)}
      />
    );
  }

  if (physioTab === 'new_plan') {
    return (
      <RecordScreen
        lang={lang}
        defaultPlanLang={profileData?.default_language}
        preselectedPatient={preselectedPatient}
        onPatientsChanged={loadData}
        onPlanGenerated={(plan) => {
          setPreselectedPatient(null);
          setReviewReturnTab('plans');
          setReviewingPlan(plan);
          loadData();
        }}
      />
    );
  }

  if (physioTab === 'plans') {
    return (
      <PlansListScreen
        lang={lang}
        refreshTrigger={refreshTrigger}
        onEditPlan={(planId) => openPlanById(planId, 'plans')}
        onGoRecord={() => switchPhysioTab('new_plan')}
        onDataChanged={loadData}
      />
    );
  }

  return (
    <ProfileScreen
      lang={lang}
      session={session}
      onProfileUpdated={setProfileData}
      onLogout={handleLogout}
      onAccountDeleted={async () => {
        await signOut();
        resetSessionState();
      }}
    />
  );
}

function MainApp() {
  const insets = useSafeAreaInsets();
  const {
    fontsLoaded,
    sessionChecked,
    serverChecked,
    showOnboarding,
    setShowOnboarding,
    session,
    setSession,
    lang,
    setLang,
  } = useAppBootstrap();

  const [physioTab, setPhysioTab] = useState('home');
  const [patientTab, setPatientTab] = useState('today');

  const [selectedPatient, setSelectedPatient] = useState(null);
  const [preselectedPatient, setPreselectedPatient] = useState(null);
  const [reviewingPlan, setReviewingPlan] = useState(null);
  const [reviewReturnTab, setReviewReturnTab] = useState('plans');

  const [progressData, setProgressData] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [progressLoading, setProgressLoading] = useState(false);
  const [wakingUp, setWakingUp] = useState(false);
  const [progressError, setProgressError] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const tabFade = useRef(new Animated.Value(1)).current;
  const tabShift = useRef(new Animated.Value(0)).current;
  const wakeTimerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(wakeTimerRef.current);
  }, []);

  const role = session?.user?.user_metadata?.role || progressData?.role || 'physio';

  const loadData = useCallback(async () => {
    if (!session) return;
    setProgressLoading(true);
    setWakingUp(false);
    setProgressError('');
    clearTimeout(wakeTimerRef.current);
    wakeTimerRef.current = setTimeout(() => setWakingUp(true), 8000);
    try {
      const [prog, profRes] = await Promise.all([
        fetchProgress(),
        role === 'physio' ? fetchProfile().catch(() => null) : Promise.resolve(null),
      ]);
      setProgressData(prog);
      if (profRes?.profile) {
        setProfileData(profRes.profile);
      }
    } catch (err) {
      if (err?.status === 401) {
        await signOut().catch(() => {});
        resetSessionState();
        return;
      }
      const cached = await getCachedProgress();
      if (cached) {
        setProgressData(cached);
      } else {
        setProgressError(err);
      }
    } finally {
      clearTimeout(wakeTimerRef.current);
      setWakingUp(false);
      setProgressLoading(false);
      setRefreshTrigger((n) => n + 1);
    }
  }, [session, role]);

  useEffect(() => {
    if (session) {
      loadData().catch(() => {});
    }
  }, [session, loadData]);

  const toggleLang = async () => {
    const next = lang === 'en' ? 'ur' : 'en';
    setLang(next);
    await AsyncStorage.setItem(LANG_KEY, next);
  };

  const finishOnboarding = async () => {
    await AsyncStorage.setItem(ONBOARD_KEY, '1');
    setShowOnboarding(false);
  };

  const resetSessionState = () => {
    setSession(null);
    setProgressData(null);
    setProfileData(null);
    setSelectedPatient(null);
    setPreselectedPatient(null);
    setReviewingPlan(null);
    setPhysioTab('home');
    setPatientTab('today');
  };

  const handleLogout = async () => {
    await signOut();
    resetSessionState();
  };

  const animateTab = () => {
    tabFade.setValue(0.5);
    tabShift.setValue(10);
    Animated.parallel([
      Animated.timing(tabFade, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.spring(tabShift, { toValue: 0, speed: 24, bounciness: 5, useNativeDriver: true }),
    ]).start();
  };

  const switchPhysioTab = (next) => {
    animateTab();
    setReviewingPlan(null);
    if (next !== 'patients') setSelectedPatient(null);
    if (next !== 'new_plan') setPreselectedPatient(null);
    setPhysioTab(next);
  };

  const openPatientDetail = (patientObjOrId) => {
    const id = typeof patientObjOrId === 'string' ? patientObjOrId : patientObjOrId?.id;
    if (!id) return;
    const cached =
      (progressData?.patients || []).find((p) => p.id === id) ||
      (progressData?.archived_patients || []).find((p) => p.id === id);
    const ptObj = typeof patientObjOrId === 'object' && patientObjOrId?.full_name
      ? patientObjOrId
      : (cached || { id });
    animateTab();
    setReviewingPlan(null);
    setPreselectedPatient(null);
    setSelectedPatient(ptObj);
    setPhysioTab('patients');
  };

  const switchPatientTab = (next) => {
    if (next === patientTab) return;
    animateTab();
    setPatientTab(next);
  };

  const openPlanById = async (planId, returnTab = physioTab) => {
    try {
      const res = await getPlan(planId);
      setReviewReturnTab(returnTab);
      setReviewingPlan(res.plan);
    } catch (err) {
      setProgressError(err);
    }
  };

  if (!fontsLoaded || !sessionChecked || !serverChecked) {
    return (
      <SplashView
        fontsLoaded={fontsLoaded}
        progress={computeSplashProgress(fontsLoaded, sessionChecked, serverChecked)}
        statusText={getSplashStatus(fontsLoaded, sessionChecked, lang)}
      />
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
  const tabs = buildTabs(role, lang, isUr);
  const activeTabId = role === 'patient' ? patientTab : physioTab;
  const onTabPress = role === 'patient' ? switchPatientTab : switchPhysioTab;
  const userName = profileData?.full_name || session?.user?.user_metadata?.full_name || session?.user?.email || 'FizioAI';
  const subtitle = getRoleSubtitle(role, isUr, profileData?.clinic_name);

  return (
    <GradientBackground>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bgMint} />

      <View style={styles.appFrame}>
        <AppHeader
          topInset={insets.top}
          isUr={isUr}
          subtitle={subtitle}
          userName={userName}
          avatarUrl={profileData?.avatar_url}
          onToggleLang={toggleLang}
        />

        <Animated.View style={{ flex: 1, opacity: tabFade, transform: [{ translateY: tabShift }] }}>
          {role === 'patient' ? (
            <PatientHomeScreen
              lang={lang}
              section={patientTab}
              loading={progressLoading}
              wakingUp={wakingUp}
              error={progressError}
              data={progressData}
              userEmail={session?.user?.email}
              onRefresh={loadData}
              onToggleLang={toggleLang}
              onLogout={handleLogout}
            />
          ) : (
            <PhysioWorkspace
              lang={lang}
              physioTab={physioTab}
              reviewingPlan={reviewingPlan}
              reviewReturnTab={reviewReturnTab}
              selectedPatient={selectedPatient}
              preselectedPatient={preselectedPatient}
              session={session}
              profileData={profileData}
              progressData={progressData}
              progressLoading={progressLoading}
              wakingUp={wakingUp}
              progressError={progressError}
              refreshTrigger={refreshTrigger}
              setReviewingPlan={setReviewingPlan}
              setReviewReturnTab={setReviewReturnTab}
              setSelectedPatient={setSelectedPatient}
              setPreselectedPatient={setPreselectedPatient}
              setProfileData={setProfileData}
              switchPhysioTab={switchPhysioTab}
              openPatientDetail={openPatientDetail}
              loadData={loadData}
              openPlanById={openPlanById}
              handleLogout={handleLogout}
              resetSessionState={resetSessionState}
            />
          )}
        </Animated.View>
      </View>

      <GlassTabBar
        tabs={tabs}
        activeTabId={activeTabId}
        onTabPress={onTabPress}
        bottomInset={insets.bottom}
        isRtl={isUr}
      />
    </GradientBackground>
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
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  topHeader: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  brand: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    color: COLORS.text,
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  subBrand: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.muted,
  },
  headerActionBtn: {
    minHeight: 36,
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
  },
  langToggleBtn: {
    flexShrink: 0,
    alignSelf: 'center',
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
  langEn: {
    fontFamily: FONTS.bold,
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 16,
  },
  langUr: {
    fontWeight: '700',
    color: COLORS.primaryContainer,
    fontSize: 12.5,
    lineHeight: 17,
  },
  langChipTextActive: {
    color: '#FFFFFF',
  },
});
