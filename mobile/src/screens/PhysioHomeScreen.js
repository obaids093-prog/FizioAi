import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';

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
  const bottomPad = insets.bottom + 120;

  if (loading && !data) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: bottomPad }}>
        {wakingUp ? (
          <View style={styles.wakeCard}>
            <Ionicons name="time-outline" size={20} color={COLORS.primary} />
            <Text style={styles.wakeText}>
              {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
            </Text>
          </View>
        ) : null}
        <SkeletonCard height={92} />
        <SkeletonCard height={120} />
        <SkeletonCard height={120} />
      </ScrollView>
    );
  }

  if (error && !data) {
    return (
      <View style={styles.centerCard}>
        <View style={styles.errBox}>
          <Ionicons name="cloud-offline" size={22} color={COLORS.error} />
          <Text style={styles.errText}>{error}</Text>
        </View>
        <ScaleButton style={styles.primaryBtn} onPress={onRefresh}>
          <Text style={styles.primaryText}>{t(lang, 'retry')}</Text>
        </ScaleButton>
      </View>
    );
  }

  const recentPlans = data?.recent_plans || [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: bottomPad }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} />}
    >
      {wakingUp && loading ? (
        <View style={styles.wakeCard}>
          <Ionicons name="time-outline" size={20} color={COLORS.primary} />
          <Text style={styles.wakeText}>
            {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
          </Text>
        </View>
      ) : null}

      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiNum}>{data?.total_patients ?? 0}</Text>
          <Text style={styles.kpiLbl}>{isUr ? 'مریض' : 'Patients'}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiNum}>{data?.total_plans ?? 0}</Text>
          <Text style={styles.kpiLbl}>{isUr ? 'پلانز' : 'Plans'}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={[styles.kpiNum, (data?.sharp_pain_alerts ?? 0) > 0 && { color: COLORS.error }]}>
            {data?.sharp_pain_alerts ?? 0}
          </Text>
          <Text style={styles.kpiLbl}>{isUr ? 'درد الرٹ' : 'Pain Alerts'}</Text>
        </View>
      </View>

      <ScaleButton style={[styles.primaryBtn, { marginBottom: 16 }]} onPress={onGoRecord}>
        <Ionicons name="mic" size={20} color="#fff" />
        <Text style={styles.primaryText}>{t(lang, 'recordTitle')}</Text>
      </ScaleButton>

      <Text style={styles.sectionHeading}>
        {isUr ? 'آخری 5 پلانز' : 'Recent Plans'}
      </Text>

      {recentPlans.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="document-text-outline" size={36} color={COLORS.primary} />
          </View>
          <Text style={[styles.emptyTitle, isUr && styles.urdu]}>{t(lang, 'noPatients')}</Text>
          <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPatientsSub')}</Text>
        </View>
      ) : (
        recentPlans.map(plan => {
          const isApproved = plan.status === 'approved';
          return (
            <ScaleButton
              key={plan.id}
              style={styles.card}
              onPress={() => onOpenPlan(plan.id)}
              scaleTo={0.98}
            >
              <View style={styles.between}>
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
            </ScaleButton>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
  wakeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primaryTint,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  wakeText: { flex: 1, fontFamily: FONTS.semiBold, fontSize: 13, color: COLORS.primary },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 2,
    shadowColor: '#101A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  kpiNum: { fontFamily: FONTS.extraBold, fontSize: 22, color: COLORS.primary },
  kpiLbl: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.muted, marginTop: 2 },
  sectionHeading: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text, marginBottom: 10 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 2,
    shadowColor: '#101A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  ptName: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text },
  ptMeta: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.muted, marginTop: 3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  statusApproved: { backgroundColor: COLORS.primaryTint },
  statusDraft: { backgroundColor: COLORS.surfaceLow },
  statusText: { fontFamily: FONTS.bold, fontSize: 11 },
  statusTextApproved: { color: COLORS.primary },
  statusTextDraft: { color: COLORS.muted },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.outline,
  },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text, textAlign: 'center' },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6 },
  centerCard: { margin: 16, backgroundColor: COLORS.card, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: COLORS.outline },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.errorSoft, padding: 14, borderRadius: 14, marginBottom: 14 },
  errText: { flex: 1, fontFamily: FONTS.semiBold, color: COLORS.errorText, fontSize: 13 },
  primaryBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 28,
    paddingHorizontal: 20,
  },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
});
