import React, { useState } from 'react';
import { Alert, Modal, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { revokeShareLink } from '../services/api';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';

export default function PatientsListScreen({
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
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [revokingToken, setRevokingToken] = useState('');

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
            setRevokingToken(token);
            try {
              await revokeShareLink(token);
              setSelectedPatient(null);
              onRefresh();
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally {
              setRevokingToken('');
            }
          },
        },
      ]
    );
  };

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
        <SkeletonCard height={100} />
        <SkeletonCard height={100} />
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

  const patients = data?.patients || [];

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: bottomPad }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} />}
      >
        {patients.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people-outline" size={38} color={COLORS.primary} />
            </View>
            <Text style={[styles.emptyTitle, isUr && styles.urdu]}>{t(lang, 'noPatients')}</Text>
            <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPatientsSub')}</Text>
            <ScaleButton style={styles.primaryBtn} onPress={onGoRecord}>
              <Ionicons name="add-circle-outline" size={20} color="#fff" />
              <Text style={styles.primaryText}>{isUr ? 'نیا پلان بنائیں' : 'Create New Plan'}</Text>
            </ScaleButton>
          </View>
        ) : (
          patients.map(pt => {
            const isApproved = pt.latest_plan_status === 'approved';
            return (
              <ScaleButton
                key={pt.id}
                style={styles.card}
                onPress={() => setSelectedPatient(pt)}
                scaleTo={0.98}
              >
                <View style={styles.between}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ptName}>{pt.full_name}</Text>
                    <Text style={styles.ptMeta}>
                      {(pt.body_area || 'general').toUpperCase()} · {(pt.plans || []).length} {isUr ? 'پلانز' : 'plans'}
                    </Text>
                    <View style={styles.badgeRow}>
                      <View style={[styles.badge, isApproved ? styles.badgeApproved : styles.badgeDraft]}>
                        <Text style={[styles.badgeText, isApproved ? styles.badgeTextApproved : styles.badgeTextDraft]}>
                          {isApproved ? (isUr ? 'تصدیق شدہ' : 'APPROVED') : (pt.latest_plan_status || 'DRAFT').toUpperCase()}
                        </Text>
                      </View>
                      {pt.active_share_token ? (
                        <View style={styles.badgeApproved}>
                          <Text style={styles.badgeTextApproved}>{isUr ? 'لنک فعال' : 'LINK ACTIVE'}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.pctBadge}>
                    <Text style={styles.pctText}>{pt.today_progress_pct ?? 0}%</Text>
                  </View>
                </View>
              </ScaleButton>
            );
          })
        )}
      </ScrollView>

      <Modal visible={Boolean(selectedPatient)} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom + 20, 28) }]}>
            {selectedPatient && (
              <>
                <View style={styles.between}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalTitle}>{selectedPatient.full_name}</Text>
                    <Text style={styles.ptMeta}>
                      {(selectedPatient.body_area || 'general').toUpperCase()} · {selectedPatient.today_progress_pct ?? 0}% {isUr ? 'آج کی پیشرفت' : 'today'}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedPatient(null)} style={styles.closeBtn}>
                    <Ionicons name="close-circle" size={28} color={COLORS.muted} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 420, marginTop: 12 }} showsVerticalScrollIndicator={false}>
                  {(selectedPatient.plans || []).length === 0 ? (
                    <Text style={styles.ptMeta}>{isUr ? 'کوئی پلان موجود نہیں' : 'No plans yet for this patient.'}</Text>
                  ) : (
                    (selectedPatient.plans || []).map(pl => {
                      const approved = pl.status === 'approved';
                      return (
                        <View key={pl.id} style={styles.planItem}>
                          <View style={styles.between}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.planTitle}>
                                {(pl.body_area || 'general').toUpperCase()} · {pl.exercises_count || 0} {isUr ? 'ورزشیں' : 'exercises'}
                              </Text>
                              <Text style={styles.ptMeta}>
                                {approved ? (isUr ? 'تصدیق شدہ' : 'APPROVED') : 'DRAFT'} · {pl.today_progress_pct ?? 0}% {isUr ? 'مکمل' : 'done'}
                              </Text>
                              <Text style={styles.linkMeta}>
                                {pl.active_share_token
                                  ? (isUr ? 'واٹس ایپ لنک: فعال' : 'Share link: Active')
                                  : (isUr ? 'واٹس ایپ لنک: غیر فعال' : 'Share link: Not shared')}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.planActions}>
                            <ScaleButton
                              style={styles.secondaryBtn}
                              onPress={() => {
                                setSelectedPatient(null);
                                onOpenPlan(pl.id);
                              }}
                            >
                              <Ionicons name="document-text-outline" size={16} color={COLORS.primary} />
                              <Text style={styles.secondaryText}>{isUr ? 'پلان دیکھیں' : 'Open Plan'}</Text>
                            </ScaleButton>

                            {pl.active_share_token ? (
                              <ScaleButton
                                style={styles.revokeBtn}
                                disabled={revokingToken === pl.active_share_token}
                                onPress={() => handleRevoke(pl.active_share_token)}
                              >
                                <Ionicons name="link-outline" size={16} color={COLORS.errorText} />
                                <Text style={styles.revokeText}>{t(lang, 'revokeLink')}</Text>
                              </ScaleButton>
                            ) : null}
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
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
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  badgeApproved: { backgroundColor: COLORS.primaryTint, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  badgeDraft: { backgroundColor: COLORS.surfaceLow },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11 },
  badgeTextApproved: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primary },
  badgeTextDraft: { color: COLORS.muted },
  pctBadge: { backgroundColor: COLORS.primaryTint, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  pctText: { fontFamily: FONTS.extraBold, fontSize: 14, color: COLORS.primary },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.outline,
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
  modalBg: { flex: 1, backgroundColor: 'rgba(16,26,58,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  modalTitle: { fontFamily: FONTS.extraBold, fontSize: 20, color: COLORS.text },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  planItem: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.outline,
  },
  planTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  linkMeta: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.primary, marginTop: 4 },
  planActions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 14,
    minHeight: 42,
    borderRadius: 21,
  },
  secondaryText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.primary },
  revokeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.errorSoft,
    paddingHorizontal: 14,
    minHeight: 42,
    borderRadius: 21,
  },
  revokeText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.errorText },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
});
