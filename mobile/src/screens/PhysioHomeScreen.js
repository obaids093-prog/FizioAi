import React, { useRef, useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, getBodyAreaLabel, getPlanStatusText } from '../theme';
import { t } from '../i18n';
import { resolveCallbackRequest } from '../services/api';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import { AnimatedEnter } from '../components/AnimatedPrimitives';
import { HeroMicOrb } from '../components/MicWaveVisual';

function formatExerciseCount(count, isUr) {
  const n = Number(count) || 0;
  if (isUr) return `${n} ورزش`;
  return `${n} ${n === 1 ? 'exercise' : 'exercises'}`;
}

function getPainLabel(level, isUr) {
  const norm = String(level || 'mild').toLowerCase();
  if (!isUr) return `${norm.toUpperCase()} PAIN`;
  if (norm === 'sharp') return 'تیز درد';
  if (norm === 'mild') return 'ہلکا درد';
  return 'کوئی درد نہیں';
}

function WakeBanner({ isUr }) {
  return (
    <GlassCard variant="tint" radius={18} style={styles.gap12} contentStyle={styles.wakeCard}>
      <Ionicons name="time-outline" size={20} color={COLORS.primaryContainer} />
      <Text style={styles.wakeText}>
        {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
      </Text>
    </GlassCard>
  );
}

function computeAvgAdherence(data) {
  const cards = Array.isArray(data?.patient_cards) ? data.patient_cards : [];
  if (cards.length > 0) {
    const sum = cards.reduce((acc, c) => acc + (Number(c.today_progress_pct) || 0), 0);
    return Math.round(sum / cards.length);
  }
  return 0;
}

function HomeKpiRow({
  data,
  painAlerts,
  isUr,
  onPressPatients,
  onPressPlans,
  onPressAdherence,
  onPressAlerts,
}) {
  const avgAdherence = computeAvgAdherence(data);
  return (
    <AnimatedEnter index={0}>
      <View style={styles.bentoGrid}>
        <View style={[styles.bentoRow, isUr && styles.rowReverse]}>
          <ScaleButton
            containerStyle={styles.kpiWrap}
            onPress={onPressPatients}
            accessibilityLabel={isUr ? 'فعال مریض دیکھیں' : 'Open Active Patients'}
          >
            <GlassCard variant="elevated" radius={22} contentStyle={styles.kpiCard}>
              <View style={[styles.kpiTopRow, isUr && styles.rowReverse]}>
                <Text style={[styles.kpiLbl, isUr && styles.urduRight]}>
                  {isUr ? 'فعال مریض' : 'Active Patients'}
                </Text>
                <View style={styles.miniRing} />
              </View>
              <Text style={[styles.kpiNum, isUr && { textAlign: 'right' }]}>{data?.total_patients ?? 0}</Text>
            </GlassCard>
          </ScaleButton>

          <ScaleButton
            containerStyle={styles.kpiWrap}
            onPress={onPressPlans}
            accessibilityLabel={isUr ? 'کل پلانز دیکھیں' : 'Open Total Plans'}
          >
            <GlassCard variant="featured" radius={22} contentStyle={styles.kpiCard}>
              <View style={[styles.kpiTopRow, isUr && styles.rowReverse]}>
                <Text style={[styles.kpiLbl, { color: 'rgba(255,255,255,0.88)' }, isUr && styles.urduRight]}>
                  {isUr ? 'کل پلانز' : 'Total Plans'}
                </Text>
                <View style={styles.miniBarsRow}>
                  <View style={[styles.miniBar, { height: 8, backgroundColor: 'rgba(255,255,255,0.65)' }]} />
                  <View style={[styles.miniBar, { height: 13, backgroundColor: 'rgba(255,255,255,0.85)' }]} />
                  <View style={[styles.miniBar, { height: 17, backgroundColor: '#FFFFFF' }]} />
                </View>
              </View>
              <Text style={[styles.kpiNum, { color: '#FFFFFF' }, isUr && { textAlign: 'right' }]}>
                {data?.total_plans ?? 0}
              </Text>
            </GlassCard>
          </ScaleButton>
        </View>

        <View style={[styles.bentoRow, isUr && styles.rowReverse]}>
          <ScaleButton
            containerStyle={styles.kpiWrap}
            onPress={onPressAdherence}
            accessibilityLabel={isUr ? 'پابندی کا تجزیہ دیکھیں' : 'Open Adherence Analytics'}
          >
            <GlassCard variant="elevated" radius={22} contentStyle={styles.kpiCard}>
              <View style={[styles.kpiTopRow, isUr && styles.rowReverse]}>
                <Text style={[styles.kpiLbl, isUr && styles.urduRight]}>
                  {isUr ? 'اوسط پابندی' : 'Adherence Avg'}
                </Text>
                <View style={styles.miniBarsRow}>
                  <View style={[styles.miniBar, { height: 9, backgroundColor: COLORS.primaryTintStrong }]} />
                  <View style={[styles.miniBar, { height: 15, backgroundColor: COLORS.primary }]} />
                  <View style={[styles.miniBar, { height: 12, backgroundColor: COLORS.primaryContainer }]} />
                </View>
              </View>
              <Text style={[styles.kpiNum, { color: COLORS.primaryContainer }, isUr && { textAlign: 'right' }]}>
                {avgAdherence}%
              </Text>
            </GlassCard>
          </ScaleButton>

          <ScaleButton
            containerStyle={styles.kpiWrap}
            onPress={onPressAlerts}
            accessibilityLabel={isUr ? 'درد اور کال بیک الرٹس دیکھیں' : 'View Pain and Callback Alerts'}
          >
            <GlassCard
              variant={painAlerts > 0 ? 'warning' : 'elevated'}
              radius={22}
              contentStyle={styles.kpiCard}
            >
              <View style={[styles.kpiTopRow, isUr && styles.rowReverse]}>
                <Text style={[styles.kpiLbl, painAlerts > 0 && { color: COLORS.coralText }, isUr && styles.urduRight]}>
                  {isUr ? 'درد اور کال بیک' : 'Pain & Callbacks'}
                </Text>
                <Ionicons
                  name={painAlerts > 0 ? 'alert-circle' : 'checkmark-circle-outline'}
                  size={18}
                  color={painAlerts > 0 ? COLORS.coralText : COLORS.primaryContainer}
                />
              </View>
              <Text style={[styles.kpiNum, painAlerts > 0 && { color: COLORS.coralText }, isUr && { textAlign: 'right' }]}>
                {painAlerts}
              </Text>
            </GlassCard>
          </ScaleButton>
        </View>
      </View>
    </AnimatedEnter>
  );
}

function RecentPlansSection({ recentPlans, lang, isUr, onOpenPlan }) {
  if (recentPlans.length === 0) {
    return (
      <AnimatedEnter index={2}>
        <GlassCard variant="default" radius={28} contentStyle={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="document-text-outline" size={36} color={COLORS.primaryContainer} />
          </View>
          <Text style={[styles.emptyTitle, isUr && styles.urdu]}>{t(lang, 'noPatients')}</Text>
          <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPatientsSub')}</Text>
        </GlassCard>
      </AnimatedEnter>
    );
  }

  return recentPlans.map((plan, idx) => {
    const isApproved = plan.status === 'approved';
    const statusLabel = getPlanStatusText(plan.status, isUr);
    return (
      <AnimatedEnter key={plan.id} index={idx + 2}>
        <ScaleButton
          style={styles.gap12}
          onPress={() => onOpenPlan(plan.id)}
          scaleTo={0.98}
        >
          <GlassCard variant="default" radius={24} contentStyle={styles.planCard}>
            <View style={[styles.between, isUr && styles.rowReverse]}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(plan.patient_name || 'P').slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.ptName, isUr && styles.urduRight]}>{plan.patient_name || 'Patient'}</Text>
                <Text style={[styles.ptMeta, isUr && styles.urduRight]}>
                  {getBodyAreaLabel(plan.body_area, isUr)} · {formatExerciseCount(plan.exercises_count, isUr)}
                </Text>
              </View>
              <View style={[styles.statusBadge, isApproved ? styles.statusApproved : styles.statusDraft]}>
                <Text style={[styles.statusText, isApproved ? styles.statusTextApproved : styles.statusTextDraft]}>
                  {statusLabel}
                </Text>
              </View>
            </View>
          </GlassCard>
        </ScaleButton>
      </AnimatedEnter>
    );
  });
}

function AlertsInboxSection({ openCallbacks, sharpLogs, busyId, lang, isUr, onOpenPatient, onResolve, onLayoutSection }) {
  if (openCallbacks.length === 0 && sharpLogs.length === 0) return null;

  const openWhatsApp = (phone, name) => {
    const clean = String(phone || '').replace(/[^\d+]/g, '');
    if (!clean) return;
    const msg = encodeURIComponent(`Assalam-o-Alaikum ${name || ''}, FizioAI clinic following up on your pain/callback note.`);
    Linking.openURL(`https://wa.me/${clean.replace(/^\+/, '')}?text=${msg}`).catch(() => {});
  };

  return (
    <AnimatedEnter index={2}>
      <View onLayout={onLayoutSection}>
        <Text style={[styles.sectionHeading, { color: COLORS.coralText }, isUr && styles.urduRight]}>
          {t(lang, 'painAlertsQueue')}
        </Text>
      {openCallbacks.map((cb) => (
        <GlassCard key={cb.id} variant="warning" radius={22} style={styles.gap12} contentStyle={styles.alertCard}>
          <View style={[styles.between, isUr && styles.rowReverse]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.ptName, isUr && styles.urduRight]}>{cb.patient_name || 'Patient'}</Text>
              <Text style={[styles.ptMeta, isUr && styles.urduRight]}>
                {getBodyAreaLabel(cb.body_area, isUr)} · {getPainLabel(cb.pain_level, isUr)}
              </Text>
            </View>
            <ScaleButton
              style={styles.smallResolveBtn}
              onPress={() => onResolve(cb.id)}
              disabled={busyId === cb.id}
            >
              <Ionicons name="checkmark" size={14} color="#FFFFFF" />
              <Text style={styles.smallResolveText}>{t(lang, 'resolveAction')}</Text>
            </ScaleButton>
          </View>
          <Text style={[styles.alertNote, isUr && styles.urduRight]}>{cb.note}</Text>
          <View style={[styles.alertActionRow, isUr && styles.rowReverse]}>
            {cb.patient_phone ? (
              <ScaleButton
                style={styles.alertLinkBtn}
                onPress={() => openWhatsApp(cb.patient_phone, cb.patient_name)}
              >
                <Ionicons name="logo-whatsapp" size={15} color={COLORS.primaryContainer} />
                <Text style={styles.alertLinkText}>{isUr ? 'واٹس ایپ' : 'WhatsApp'}</Text>
              </ScaleButton>
            ) : null}
            {onOpenPatient && cb.patient_id ? (
              <ScaleButton
                style={styles.alertLinkBtn}
                onPress={() => onOpenPatient(cb.patient_id)}
              >
                <Ionicons name="analytics-outline" size={15} color={COLORS.primaryContainer} />
                <Text style={styles.alertLinkText}>{isUr ? 'تجزیہ دیکھیں' : 'View Chart'}</Text>
              </ScaleButton>
            ) : null}
          </View>
        </GlassCard>
      ))}
      {sharpLogs.map((log, idx) => (
        <ScaleButton
          key={`${log.patient_id}-${log.completed_date}-${idx}`}
          style={styles.gap12}
          onPress={() => onOpenPatient?.(log.patient_id)}
        >
          <GlassCard variant="warning" radius={20} contentStyle={[styles.alertLogRow, isUr && styles.rowReverse]}>
            <Ionicons name="warning" size={18} color={COLORS.coralText} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.ptName, isUr && styles.urduRight]}>{log.patient_name}</Text>
              <Text style={[styles.ptMeta, isUr && styles.urduRight]}>
                {getPainLabel(log.pain_level || 'sharp', isUr)} · {log.completed_date}
              </Text>
            </View>
            <Ionicons name={isUr ? 'chevron-back' : 'chevron-forward'} size={18} color={COLORS.coralText} />
          </GlassCard>
        </ScaleButton>
      ))}
      </View>
    </AnimatedEnter>
  );
}

export default function PhysioHomeScreen({
  lang,
  loading,
  wakingUp,
  error,
  data,
  onRefresh,
  onGoRecord,
  onGoPatients,
  onGoPlans,
  onOpenPlan,
  onOpenPatient,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const bottomPad = Math.max(insets.bottom, 12) + 132;
  const [busyCbId, setBusyCbId] = useState('');
  const scrollRef = useRef(null);
  const alertsYRef = useRef(0);

  const handleResolveCallback = async (cbId) => {
    setBusyCbId(cbId);
    try {
      await resolveCallbackRequest(cbId);
      onRefresh?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Failed to resolve callback.');
    } finally {
      setBusyCbId('');
    }
  };

  if (loading && !data) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: bottomPad }}>
        {wakingUp ? <WakeBanner isUr={isUr} /> : null}
        <SkeletonCard height={92} />
        <SkeletonCard height={150} />
        <SkeletonCard height={110} />
      </ScrollView>
    );
  }

  if (error && !data) {
    return (
      <View style={styles.centerCardWrap}>
        <ErrorBanner error={error} lang={lang} onRetry={onRefresh} />
      </View>
    );
  }

  const recentPlans = data?.recent_plans || [];
  const openCallbacks = (data?.callbacks || []).filter((c) => c.status === 'open');
  const sharpLogs = (data?.pain_alerts_list || []).filter((item) => item.pain_level === 'sharp').slice(0, 4);
  const painAlerts = (data?.sharp_pain_alerts ?? 0) + (data?.open_callbacks_count ?? openCallbacks.length);
  const firstAnalyticsPatientId =
    data?.patient_cards?.[0]?.id ||
    data?.patients?.[0]?.id ||
    recentPlans?.[0]?.patient_id ||
    null;

  const handlePressAdherence = () => {
    if (firstAnalyticsPatientId && onOpenPatient) {
      onOpenPatient(firstAnalyticsPatientId);
      return;
    }
    onGoPatients?.();
  };

  const handlePressAlerts = () => {
    if (openCallbacks.length > 0 || sharpLogs.length > 0) {
      scrollRef.current?.scrollTo({ y: Math.max(0, alertsYRef.current - 12), animated: true });
      return;
    }
    Alert.alert(
      t(lang, 'painAlertsQueue'),
      isUr
        ? 'اس وقت کسی مریض کا درد یا کال بیک الرٹ موجود نہیں ہے۔'
        : 'All clear — 0 active pain or callback alerts right now.'
    );
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={{ paddingBottom: bottomPad }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} />}
    >
      {wakingUp && loading ? <WakeBanner isUr={isUr} /> : null}

      <HomeKpiRow
        data={data}
        painAlerts={painAlerts}
        isUr={isUr}
        onPressPatients={onGoPatients}
        onPressPlans={onGoPlans}
        onPressAdherence={handlePressAdherence}
        onPressAlerts={handlePressAlerts}
      />

      <AnimatedEnter index={1}>
        <GlassCard variant="elevated" radius={28} style={styles.heroMicWrap} contentStyle={styles.heroMicCard}>
          <HeroMicOrb onPress={onGoRecord} accessibilityLabel={t(lang, 'recordTitle')} />
          <PrimaryButton
            title={t(lang, 'recordTitle')}
            variant="coral"
            icon="mic"
            onPress={onGoRecord}
          />
        </GlassCard>
      </AnimatedEnter>

      <AlertsInboxSection
        openCallbacks={openCallbacks}
        sharpLogs={sharpLogs}
        busyId={busyCbId}
        lang={lang}
        isUr={isUr}
        onOpenPatient={onOpenPatient}
        onResolve={handleResolveCallback}
        onLayoutSection={(e) => { alertsYRef.current = e.nativeEvent.layout.y; }}
      />

      <Text style={[styles.sectionHeading, isUr && styles.urduRight]}>
        {isUr ? 'آخری پلانز' : "Today's & Recent Plans"}
      </Text>

      <RecentPlansSection
        recentPlans={recentPlans}
        lang={lang}
        isUr={isUr}
        onOpenPlan={onOpenPlan}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },
  gap12: { marginBottom: 12 },
  wakeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
  },
  wakeText: { flex: 1, fontFamily: FONTS.semiBold, fontSize: 13, color: COLORS.primaryContainer },
  bentoGrid: { gap: 10, marginBottom: 14 },
  bentoRow: { flexDirection: 'row', gap: 10 },
  rowReverse: { flexDirection: 'row-reverse' },
  kpiWrap: { flex: 1 },
  kpiCard: { padding: 14, justifyContent: 'space-between', minHeight: 92 },
  kpiTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 },
  miniRing: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: COLORS.primaryContainer,
    borderTopColor: COLORS.primaryTintStrong,
  },
  miniBarsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 18 },
  miniBar: { width: 3.5, borderRadius: 2 },
  kpiNum: { fontFamily: FONTS.extraBold, fontSize: 26, color: COLORS.text, marginTop: 8 },
  kpiLbl: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.muted, flex: 1 },
  heroMicWrap: { marginBottom: 18 },
  heroMicCard: { padding: 22, alignItems: 'center', gap: 16 },
  sectionHeading: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.text, marginBottom: 10 },
  planCard: { padding: 16 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.primaryContainer },
  ptName: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text },
  ptMeta: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.muted, marginTop: 3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  statusApproved: { backgroundColor: COLORS.primaryTint },
  statusDraft: { backgroundColor: COLORS.coralSoft },
  statusText: { fontFamily: FONTS.bold, fontSize: 11 },
  statusTextApproved: { color: COLORS.primaryContainer },
  statusTextDraft: { color: COLORS.coralText },
  emptyCard: { padding: 28, alignItems: 'center' },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text, textAlign: 'center' },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6 },
  alertCard: { padding: 14, gap: 8 },
  alertNote: { fontFamily: FONTS.regular, fontSize: 13.5, color: COLORS.text, lineHeight: 19 },
  alertActionRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  alertLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  alertLinkText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.primaryContainer },
  smallResolveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  smallResolveText: { fontFamily: FONTS.bold, fontSize: 11.5, color: '#FFFFFF' },
  alertLogRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13 },
  centerCardWrap: { margin: 16 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  urduRight: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl', textAlign: 'right' },
});
