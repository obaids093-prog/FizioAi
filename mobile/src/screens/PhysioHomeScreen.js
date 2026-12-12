import React, { useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { resolveCallbackRequest } from '../services/api';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import { AnimatedEnter } from '../components/AnimatedPrimitives';
import { HeroMicOrb } from '../components/MicWaveVisual';

function getPlanStatusLabel(isApproved, isUr) {
  if (isApproved) return isUr ? 'تصدیق شدہ' : 'APPROVED';
  return isUr ? 'مسودہ' : 'DRAFT';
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

function HomeKpiRow({ data, painAlerts, isUr }) {
  return (
    <AnimatedEnter index={0}>
      <View style={styles.kpiRow}>
        <GlassCard variant="default" radius={22} style={styles.kpiWrap} contentStyle={styles.kpiCard}>
          <Text style={styles.kpiNum}>{data?.total_patients ?? 0}</Text>
          <Text style={styles.kpiLbl}>{isUr ? 'مریض' : 'Patients'}</Text>
        </GlassCard>
        <GlassCard variant="default" radius={22} style={styles.kpiWrap} contentStyle={styles.kpiCard}>
          <Text style={styles.kpiNum}>{data?.total_plans ?? 0}</Text>
          <Text style={styles.kpiLbl}>{isUr ? 'پلانز' : 'Plans'}</Text>
        </GlassCard>
        <GlassCard variant={painAlerts > 0 ? 'warning' : 'default'} radius={22} style={styles.kpiWrap} contentStyle={styles.kpiCard}>
          <Text style={[styles.kpiNum, painAlerts > 0 && { color: COLORS.coralText }]}>
            {painAlerts}
          </Text>
          <Text style={[styles.kpiLbl, painAlerts > 0 && { color: COLORS.coralText }]}>
            {isUr ? 'درد الرٹ' : 'Pain Alerts'}
          </Text>
        </GlassCard>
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
    const statusLabel = getPlanStatusLabel(isApproved, isUr);
    return (
      <AnimatedEnter key={plan.id} index={idx + 2}>
        <ScaleButton
          style={styles.gap12}
          onPress={() => onOpenPlan(plan.id)}
          scaleTo={0.98}
        >
          <GlassCard variant="default" radius={24} contentStyle={styles.planCard}>
            <View style={styles.between}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(plan.patient_name || 'P').slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.ptName}>{plan.patient_name || 'Patient'}</Text>
                <Text style={styles.ptMeta}>
                  {(plan.body_area || 'general').toUpperCase()} · {plan.exercises_count || 0} {isUr ? 'ورزشیں' : 'exercises'}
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

function AlertsInboxSection({ openCallbacks, sharpLogs, busyId, lang, isUr, onOpenPatient, onResolve }) {
  if (openCallbacks.length === 0 && sharpLogs.length === 0) return null;

  const openWhatsApp = (phone, name) => {
    const clean = String(phone || '').replace(/[^\d+]/g, '');
    if (!clean) return;
    const msg = encodeURIComponent(`Assalam-o-Alaikum ${name || ''}, FizioAI clinic following up on your pain/callback note.`);
    Linking.openURL(`https://wa.me/${clean.replace(/^\+/, '')}?text=${msg}`).catch(() => {});
  };

  return (
    <AnimatedEnter index={2}>
      <Text style={[styles.sectionHeading, { color: COLORS.coralText }]}>
        {t(lang, 'painAlertsQueue')}
      </Text>
      {openCallbacks.map((cb) => (
        <GlassCard key={cb.id} variant="warning" radius={22} style={styles.gap12} contentStyle={styles.alertCard}>
          <View style={styles.between}>
            <View style={{ flex: 1 }}>
              <Text style={styles.ptName}>{cb.patient_name || 'Patient'}</Text>
              <Text style={styles.ptMeta}>
                {(cb.body_area || 'general').toUpperCase()} · {String(cb.pain_level || 'mild').toUpperCase()} PAIN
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
          <Text style={styles.alertNote}>{cb.note}</Text>
          <View style={styles.alertActionRow}>
            {cb.patient_phone ? (
              <ScaleButton
                style={styles.alertLinkBtn}
                onPress={() => openWhatsApp(cb.patient_phone, cb.patient_name)}
              >
                <Ionicons name="logo-whatsapp" size={15} color={COLORS.primaryContainer} />
                <Text style={styles.alertLinkText}>WhatsApp</Text>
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
          <GlassCard variant="warning" radius={20} contentStyle={styles.alertLogRow}>
            <Ionicons name="warning" size={18} color={COLORS.coralText} />
            <View style={{ flex: 1 }}>
              <Text style={styles.ptName}>{log.patient_name}</Text>
              <Text style={styles.ptMeta}>
                {String(log.pain_level || 'sharp').toUpperCase()} · {log.completed_date}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.coralText} />
          </GlassCard>
        </ScaleButton>
      ))}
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
  onOpenPlan,
  onOpenPatient,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const bottomPad = Math.max(insets.bottom, 12) + 132;
  const [busyCbId, setBusyCbId] = useState('');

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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: bottomPad }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} />}
    >
      {wakingUp && loading ? <WakeBanner isUr={isUr} /> : null}

      <HomeKpiRow data={data} painAlerts={painAlerts} isUr={isUr} />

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
      />

      <Text style={styles.sectionHeading}>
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
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  kpiWrap: { flex: 1 },
  kpiCard: { padding: 14, alignItems: 'center' },
  kpiNum: { fontFamily: FONTS.extraBold, fontSize: 22, color: COLORS.primaryContainer },
  kpiLbl: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.muted, marginTop: 2 },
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
});
