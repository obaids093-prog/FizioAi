import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { revokeShareLink } from '../services/api';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';

export default function PhysioHomeScreen({
  lang,
  loading,
  error,
  data,
  onRefresh,
  onGoRecord,
  onOpenPlan,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';
  const bottomPad = insets.bottom + 110;

  const handleRevoke = (token) => {
    Alert.alert(
      t(lang, 'revokeLink'),
      isUr ? 'کیا آپ واقعی اس مریض کا شیئر لنک بند کرنا چاہتے ہیں؟' : 'Revoke this WhatsApp link so it can no longer be opened?',
      [
        { text: isUr ? 'نہیں' : 'Cancel', style: 'cancel' },
        {
          text: isUr ? 'ہاں، بند کریں' : 'Revoke',
          style: 'destructive',
          onPress: async () => {
            try {
              await revokeShareLink(token);
              onRefresh();
            } catch (e) {
              Alert.alert('Error', e.message);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: bottomPad }}>
        <SkeletonCard height={92} />
        <SkeletonCard height={120} />
        <SkeletonCard height={120} />
      </ScrollView>
    );
  }

  if (error) {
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

  const patients = data?.patients || [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: bottomPad }} showsVerticalScrollIndicator={false}>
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

      {patients.length > 0 && (
        <ScaleButton style={[styles.primaryBtn, { marginBottom: 14 }]} onPress={onGoRecord}>
          <Ionicons name="mic" size={20} color="#fff" />
          <Text style={styles.primaryText}>{t(lang, 'recordTitle')}</Text>
        </ScaleButton>
      )}

      {patients.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="people-outline" size={38} color={COLORS.primary} />
          </View>
          <Text style={[styles.emptyTitle, isUr && styles.urdu]}>{t(lang, 'noPatients')}</Text>
          <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPatientsSub')}</Text>
          <ScaleButton style={styles.primaryBtn} onPress={onGoRecord}>
            <Ionicons name="mic" size={20} color="#fff" />
            <Text style={styles.primaryText}>{t(lang, 'recordTitle')}</Text>
          </ScaleButton>
        </View>
      ) : (
        patients.map(pt => (
          <View key={pt.id} style={styles.card}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={styles.ptName}>{pt.full_name}</Text>
                <Text style={styles.ptMeta}>
                  {pt.body_area.toUpperCase()} · {pt.latest_plan_status || 'no plan'}
                </Text>
              </View>
              <View style={styles.pctBadge}>
                <Text style={styles.pctText}>{pt.today_progress_pct}%</Text>
              </View>
            </View>

            <View style={styles.btnRow}>
              {pt.latest_plan_id && (
                <ScaleButton style={styles.secondaryBtn} onPress={() => onOpenPlan(pt.latest_plan_id)}>
                  <Ionicons name="document-text-outline" size={18} color={COLORS.primary} />
                  <Text style={styles.secondaryText}>{isUr ? 'پلان دیکھیں' : 'Open Plan'}</Text>
                </ScaleButton>
              )}
              {pt.active_share_token && (
                <ScaleButton style={styles.revokeBtn} onPress={() => handleRevoke(pt.active_share_token)}>
                  <Ionicons name="link-outline" size={18} color={COLORS.errorText} />
                  <Text style={styles.revokeText}>{t(lang, 'revokeLink')}</Text>
                </ScaleButton>
              )}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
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
  ptName: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.text },
  ptMeta: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.muted, marginTop: 2 },
  pctBadge: { backgroundColor: COLORS.primaryTint, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  pctText: { fontFamily: FONTS.extraBold, fontSize: 14, color: COLORS.primary },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 16,
    minHeight: 46,
    borderRadius: 23,
  },
  secondaryText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.primary },
  revokeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.errorSoft,
    paddingHorizontal: 16,
    minHeight: 46,
    borderRadius: 23,
  },
  revokeText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.errorText },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.outline,
    elevation: 2,
    shadowColor: '#101A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text, textAlign: 'center' },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6, marginBottom: 18 },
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
