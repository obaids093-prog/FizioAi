import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';

export default function PhysioHomeScreen({
  lang,
  loading,
  wakingUp,
  error,
  data,
  onRefresh,
  onGoRecord,
  onOpenPlan,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const bottomPad = Math.max(insets.bottom, 12) + 132;

  if (loading && !data) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: bottomPad }}>
        {wakingUp ? (
          <GlassCard variant="tint" radius={18} style={styles.gap12} contentStyle={styles.wakeCard}>
            <Ionicons name="time-outline" size={20} color={COLORS.primaryContainer} />
            <Text style={styles.wakeText}>
              {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
            </Text>
          </GlassCard>
        ) : null}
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
  const painAlerts = data?.sharp_pain_alerts ?? 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: bottomPad }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} />}
    >
      {wakingUp && loading ? (
        <GlassCard variant="tint" radius={18} style={styles.gap12} contentStyle={styles.wakeCard}>
          <Ionicons name="time-outline" size={20} color={COLORS.primaryContainer} />
          <Text style={styles.wakeText}>
            {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
          </Text>
        </GlassCard>
      ) : null}

      {/* 3 Frosted Glass KPI Stat Cards matching Stitch 4._physio_home */}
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

      {/* Hero Coral Glowing Mic Card matching Stitch 4._physio_home */}
      <GlassCard variant="elevated" radius={28} style={styles.heroMicWrap} contentStyle={styles.heroMicCard}>
        <ScaleButton onPress={onGoRecord} accessibilityLabel={t(lang, 'recordTitle')} style={styles.micOrbOuter}>
          <View style={styles.micOrbGlow}>
            <View style={styles.micOrb}>
              <Ionicons name="mic" size={38} color={COLORS.text} />
            </View>
          </View>
        </ScaleButton>
        <PrimaryButton
          title={t(lang, 'recordTitle')}
          variant="coral"
          icon="mic"
          onPress={onGoRecord}
        />
      </GlassCard>

      <Text style={styles.sectionHeading}>
        {isUr ? 'آخری پلانز' : "Today's & Recent Plans"}
      </Text>

      {recentPlans.length === 0 ? (
        <GlassCard variant="default" radius={28} contentStyle={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="document-text-outline" size={36} color={COLORS.primaryContainer} />
          </View>
          <Text style={[styles.emptyTitle, isUr && styles.urdu]}>{t(lang, 'noPatients')}</Text>
          <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPatientsSub')}</Text>
        </GlassCard>
      ) : (
        recentPlans.map(plan => {
          const isApproved = plan.status === 'approved';
          return (
            <ScaleButton
              key={plan.id}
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
                      {isApproved ? (isUr ? 'تصدیق شدہ' : 'APPROVED') : (isUr ? 'مسودہ' : 'DRAFT')}
                    </Text>
                  </View>
                </View>
              </GlassCard>
            </ScaleButton>
          );
        })
      )}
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
  micOrbOuter: { alignItems: 'center', justifyContent: 'center' },
  micOrbGlow: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(255, 127, 97, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micOrb: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.coral,
    shadowOpacity: 0.42,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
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
  centerCardWrap: { margin: 16 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
});
