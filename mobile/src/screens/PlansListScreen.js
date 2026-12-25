import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, getBodyAreaLabel, getPlanStatusText } from '../theme';
import { t } from '../i18n';
import {
  archivePlan,
  deletePlan,
  duplicatePlan,
  extendShareLink,
  listPatients,
  listPlans,
  restorePlan,
  revokeShareLink,
} from '../services/api';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';
import ErrorBanner from '../components/ErrorBanner';
import { AnimatedEnter } from '../components/AnimatedPrimitives';

const FILTER_OPTIONS = [
  { id: 'all', key: 'allFilter' },
  { id: 'draft', key: 'draftFilter' },
  { id: 'approved', key: 'approvedFilter' },
  { id: 'shared', key: 'sharedFilter' },
  { id: 'archived', key: 'archivedFilter' },
];

/**
 * Full Plans management tab: filter chips (All, Draft, Approved, Shared, Archived)
 * and real actions: Edit, Duplicate to another patient, Delete, Revoke link, Extend link expiry.
 */
export default function PlansListScreen({
  lang,
  onEditPlan,
  onGoRecord,
  onDataChanged,
  refreshTrigger = 0,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';

  const [filter, setFilter] = useState('all');
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyId, setBusyId] = useState('');

  const [dupPlan, setDupPlan] = useState(null);
  const [patients, setPatients] = useState([]);
  const [patientsLoading, setPatientsLoading] = useState(false);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await listPlans({ status: filter === 'all' ? '' : filter, includeArchived: true });
      setPlans(res.plans || []);
    } catch (e) {
      setErrorMsg(e);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans, refreshTrigger]);

  const openDuplicateModal = async (plan) => {
    setDupPlan(plan);
    setPatientsLoading(true);
    try {
      const res = await listPatients({ archivedOnly: false });
      setPatients(res.patients || []);
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not load patients.');
    } finally {
      setPatientsLoading(false);
    }
  };

  const handleDuplicate = async (targetPatientId) => {
    if (!dupPlan) return;
    setBusyId(dupPlan.id);
    try {
      await duplicatePlan(dupPlan.id, targetPatientId);
      setDupPlan(null);
      await loadPlans();
      onDataChanged?.();
      Alert.alert(t(lang, 'brand'), isUr ? 'پلان کی نقل بن گئی۔' : 'Plan duplicated as Draft.');
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not duplicate plan.');
    } finally {
      setBusyId('');
    }
  };

  const handleRevoke = async (planId) => {
    setBusyId(planId);
    try {
      await revokeShareLink(planId);
      await loadPlans();
      onDataChanged?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not revoke link.');
    } finally {
      setBusyId('');
    }
  };

  const handleExtend = async (planId) => {
    setBusyId(planId);
    try {
      await extendShareLink(planId, 30);
      await loadPlans();
      onDataChanged?.();
      Alert.alert(t(lang, 'brand'), isUr ? 'شیئر لنک 30 دن کے لیے بڑھا دیا گیا۔' : 'Share link extended by 30 days.');
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not extend link.');
    } finally {
      setBusyId('');
    }
  };

  const handleArchiveToggle = async (pl) => {
    setBusyId(pl.id);
    try {
      if (pl.archived_at) {
        await restorePlan(pl.id);
      } else {
        await archivePlan(pl.id);
      }
      await loadPlans();
      onDataChanged?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Action failed.');
    } finally {
      setBusyId('');
    }
  };

  const confirmDelete = (pl) => {
    Alert.alert(
      t(lang, 'deletePlan'),
      isUr ? 'کیا آپ واقعی یہ پلان ہمیشہ کے لیے حذف کرنا چاہتے ہیں؟' : 'Delete this plan permanently?',
      [
        { text: t(lang, 'back'), style: 'cancel' },
        {
          text: t(lang, 'deletePlan'),
          style: 'destructive',
          onPress: async () => {
            setBusyId(pl.id);
            try {
              await deletePlan(pl.id);
              await loadPlans();
              onDataChanged?.();
            } catch (e) {
              Alert.alert(t(lang, 'brand'), e.message || 'Delete failed.');
            } finally {
              setBusyId('');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadPlans} tintColor={COLORS.primary} />}
      >
        {/* Header Row: Plans Title + New Plan 3D Pill */}
        <View style={[styles.pageHeaderRow, isUr && styles.rowReverse]}>
          <Text style={[styles.pageTitle, isUr && styles.urduRight]}>{t(lang, 'tabPlans')}</Text>
          {onGoRecord ? (
            <ScaleButton style={styles.newPlanPill} depth={2} onPress={onGoRecord}>
              <Ionicons name="add" size={16} color={COLORS.onPrimary} />
              <Text style={styles.newPlanPillText}>{t(lang, 'tabNewPlan')}</Text>
            </ScaleButton>
          ) : null}
        </View>

        {/* Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          <View style={[styles.chipRow, isUr && styles.rowReverse]}>
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              return (
                <ScaleButton
                  key={opt.id}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setFilter(opt.id)}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {t(lang, opt.key)}
                  </Text>
                </ScaleButton>
              );
            })}
          </View>
        </ScrollView>

        <ErrorBanner error={errorMsg} lang={lang} onRetry={loadPlans} />

        {loading && plans.length === 0 ? (
          <View style={{ gap: 12 }}>
            <SkeletonCard height={128} />
            <SkeletonCard height={128} />
            <SkeletonCard height={128} />
          </View>
        ) : null}

        {!loading && plans.length === 0 ? (
          <GlassCard variant="elevated" radius={28} contentStyle={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="document-text-outline" size={34} color={COLORS.primaryContainer} />
            </View>
            <Text style={[styles.emptyTitle, isUr && styles.urdu]}>
              {filter === 'all' ? t(lang, 'noPlansYet') : t(lang, 'noMatchingPlans')}
            </Text>
            <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPlansSub')}</Text>
            {filter === 'all' && onGoRecord ? (
              <PrimaryButton
                title={t(lang, 'tabNewPlan')}
                icon="mic"
                variant="teal"
                onPress={onGoRecord}
                style={{ marginTop: 16, width: '100%' }}
              />
            ) : null}
          </GlassCard>
        ) : null}

        {plans.map((pl, idx) => {
          const isBusy = busyId === pl.id;
          const isArchived = Boolean(pl.archived_at);
          const hasActiveLink = Boolean(pl.active_share_token);

          return (
            <AnimatedEnter key={pl.id} index={idx}>
              <GlassCard variant="elevated" radius={24} style={styles.planCardWrap} contentStyle={styles.planCard}>
              <View style={[styles.between, isUr && styles.rowReverse]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.patientTitle, isUr && styles.urduRight]}>{pl.patient_name || 'Patient'}</Text>
                  <Text style={[styles.metaText, isUr && styles.urduRight]}>
                    {getBodyAreaLabel(pl.body_area, isUr)} • {String(pl.created_at || '').slice(0, 10)}
                  </Text>
                </View>
                <View style={[styles.badgeRow, isUr && styles.rowReverse]}>
                  <View style={[styles.badge, pl.status === 'approved' ? styles.badgeTeal : styles.badgeCoral]}>
                    <Text style={[styles.badgeText, pl.status === 'approved' ? styles.badgeTextTeal : styles.badgeTextCoral]}>
                      {getPlanStatusText(pl.status, isUr, isArchived)}
                    </Text>
                  </View>
                  {hasActiveLink ? (
                    <View style={[styles.badge, styles.badgeTeal]}>
                      <Text style={[styles.badgeText, styles.badgeTextTeal]}>
                        {isUr ? t(lang, 'shareStatusActive') : t(lang, 'shareStatusActive').toUpperCase()}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {pl.share_expires_at && hasActiveLink ? (
                <Text style={[styles.expiryText, isUr && styles.urduRight]}>
                  {isUr ? 'میعاد:' : 'Expires:'} {String(pl.share_expires_at).slice(0, 10)}
                </Text>
              ) : null}

              <View style={[styles.actionsWrap, isUr && styles.rowReverse]}>
                <ScaleButton style={styles.actionPill} onPress={() => onEditPlan?.(pl.id)} disabled={isBusy}>
                  <Ionicons name="create-outline" size={15} color={COLORS.primaryContainer} />
                  <Text style={styles.actionPillText}>{t(lang, 'editAction')}</Text>
                </ScaleButton>

                <ScaleButton style={styles.actionPill} onPress={() => openDuplicateModal(pl)} disabled={isBusy}>
                  <Ionicons name="copy-outline" size={15} color={COLORS.primaryContainer} />
                  <Text style={styles.actionPillText}>{t(lang, 'duplicateAction')}</Text>
                </ScaleButton>

                {!isArchived && pl.status === 'approved' ? (
                  <ScaleButton style={styles.actionPill} onPress={() => handleExtend(pl.id)} disabled={isBusy}>
                    <Ionicons name="time-outline" size={15} color={COLORS.primaryContainer} />
                    <Text style={styles.actionPillText}>{t(lang, 'extendExpiry')}</Text>
                  </ScaleButton>
                ) : null}

                {hasActiveLink ? (
                  <ScaleButton style={styles.actionPillWarn} onPress={() => handleRevoke(pl.id)} disabled={isBusy}>
                    <Ionicons name="close-circle-outline" size={15} color={COLORS.coralText} />
                    <Text style={styles.actionPillWarnText}>{t(lang, 'revokeLink')}</Text>
                  </ScaleButton>
                ) : null}

                <ScaleButton style={styles.actionPill} onPress={() => handleArchiveToggle(pl)} disabled={isBusy}>
                  <Ionicons name={isArchived ? 'refresh' : 'archive-outline'} size={15} color={COLORS.muted} />
                  <Text style={[styles.actionPillText, { color: COLORS.muted }]}>
                    {isArchived ? t(lang, 'restoreAction') : t(lang, 'archiveAction')}
                  </Text>
                </ScaleButton>

                <ScaleButton style={styles.actionPillDanger} onPress={() => confirmDelete(pl)} disabled={isBusy}>
                  <Ionicons name="trash-outline" size={15} color={COLORS.errorText} />
                </ScaleButton>
              </View>
              </GlassCard>
            </AnimatedEnter>
          );
        })}
      </ScrollView>

      {/* Duplicate to Another Patient Modal */}
      <Modal visible={Boolean(dupPlan)} transparent animationType="slide" onRequestClose={() => setDupPlan(null)}>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
            <View style={[styles.between, isUr && styles.rowReverse, { marginBottom: 12 }]}>
              <Text style={[styles.modalTitle, isUr && styles.urdu]}>{t(lang, 'duplicateToPatient')}</Text>
              <TouchableOpacity onPress={() => setDupPlan(null)}>
                <Ionicons name="close-circle" size={28} color={COLORS.muted} />
              </TouchableOpacity>
            </View>
            {patientsLoading ? (
              <ActivityIndicator color={COLORS.primaryContainer} style={{ marginVertical: 20 }} />
            ) : (
              <ScrollView style={{ maxHeight: 340 }}>
                {patients.map((pt) => (
                  <ScaleButton
                    key={pt.id}
                    style={styles.pickRow}
                    onPress={() => handleDuplicate(pt.id)}
                  >
                    <View style={styles.pickAvatar}>
                      <Text style={styles.pickAvatarText}>{(pt.full_name || 'P').slice(0, 2).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pickName, isUr && styles.urduRight]}>{pt.full_name}</Text>
                      <Text style={[styles.metaText, isUr && styles.urduRight]}>{getBodyAreaLabel(pt.body_area, isUr)}</Text>
                    </View>
                    <Ionicons name="copy-outline" size={18} color={COLORS.primaryContainer} />
                  </ScaleButton>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },
  pageHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  pageTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 24,
    color: COLORS.text,
  },
  newPlanPill: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: COLORS.primaryContainer,
    borderBottomWidth: 3,
    borderBottomColor: COLORS.primaryDepth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  newPlanPillText: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.onPrimary },
  chipRow: { flexDirection: 'row', gap: 8 },
  rowReverse: { flexDirection: 'row-reverse' },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
  },
  filterChipActive: { backgroundColor: COLORS.primaryContainer, borderColor: COLORS.primaryContainer },
  filterText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
  filterTextActive: { color: COLORS.onPrimary },
  planCardWrap: { marginBottom: 12 },
  planCard: { padding: 16 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  patientTitle: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.text },
  metaText: { fontFamily: FONTS.regular, fontSize: 12.5, color: COLORS.muted, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  badgeTeal: { backgroundColor: COLORS.primaryTint },
  badgeCoral: { backgroundColor: COLORS.coralSoft },
  badgeText: { fontFamily: FONTS.bold, fontSize: 10.5 },
  badgeTextTeal: { color: COLORS.primaryContainer },
  badgeTextCoral: { color: COLORS.coralText },
  expiryText: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.primaryContainer, marginTop: 6 },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  actionPillText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.primaryContainer },
  actionPillWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.coralSoft,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  actionPillWarnText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.coralText },
  actionPillDanger: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.errorSoft,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  emptyCard: { alignItems: 'center', padding: 28 },
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6 },
  modalBg: { flex: 1, backgroundColor: 'rgba(18,54,58,0.45)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: COLORS.surfaceLow,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#FFFFFF',
  },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  pickAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickAvatarText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.primaryContainer },
  pickName: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  urduRight: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl', textAlign: 'right' },
});
