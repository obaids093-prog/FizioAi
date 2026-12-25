import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, getBodyAreaLabel, getPlanStatusText } from '../theme';
import { t } from '../i18n';
import { archivePatient, listPatients, restorePatient } from '../services/api';
import ProgressRing from '../components/ProgressRing';
import ScaleButton from '../components/ScaleButton';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import SkeletonCard from '../components/SkeletonCard';
import SwipeableRow from '../components/SwipeableRow';
import PatientFormModal from '../components/PatientFormModal';
import ErrorBanner from '../components/ErrorBanner';
import { AnimatedEnter } from '../components/AnimatedPrimitives';

function getEmptySubtitle(filterMode, isUr, lang) {
  if (filterMode === 'archived') {
    return isUr ? 'آرکائیو کیے گئے مریض یہاں نظر آئیں گے۔' : 'Archived patients will appear here.';
  }
  return t(lang, 'noPatientsSub');
}

function PatientsEmptyState({ filterMode, isUr, lang, onAddNew, onGoRecord }) {
  return (
    <GlassCard variant="elevated" radius={28} contentStyle={styles.emptyCard}>
      <View style={styles.emptyIconWrap}>
        <Ionicons name="people-outline" size={34} color={COLORS.primaryContainer} />
      </View>
      <Text style={[styles.emptyTitle, isUr && styles.urdu]}>
        {filterMode === 'archived' ? t(lang, 'noArchivedPatients') : t(lang, 'noPatients')}
      </Text>
      <Text style={[styles.emptySub, isUr && styles.urdu]}>
        {getEmptySubtitle(filterMode, isUr, lang)}
      </Text>
      {filterMode === 'active' ? (
        <View style={{ width: '100%', gap: 10, marginTop: 16 }}>
          <PrimaryButton
            title={t(lang, 'addPatient')}
            icon="person-add"
            variant="teal"
            onPress={onAddNew}
          />
          {onGoRecord ? (
            <PrimaryButton
              title={t(lang, 'tabNewPlan')}
              icon="mic"
              variant="coral"
              onPress={onGoRecord}
            />
          ) : null}
        </View>
      ) : null}
    </GlassCard>
  );
}

function PatientCardRow({ pt, idx, lang, isUr, onEdit, onArchiveOrRestore, onOpenDetail }) {
  const plansCount = pt.plans_count ?? (Array.isArray(pt.plans) ? pt.plans.length : 0);
  const hasPlans = plansCount > 0;
  const isArchived = Boolean(pt.archived_at);
  const planUnit = plansCount === 1 ? t(lang, 'planCountSingle') : t(lang, 'plansCountLabel');

  return (
    <AnimatedEnter index={idx} style={styles.swipeWrap}>
      <SwipeableRow
        onEdit={() => onEdit(pt)}
        onArchiveOrRestore={() => onArchiveOrRestore(pt)}
        editLabel={t(lang, 'editAction')}
        archiveLabel={isArchived ? t(lang, 'restoreAction') : t(lang, 'archiveAction')}
        isArchived={isArchived}
        isRtl={isUr}
      >
        <GlassCard variant="elevated" radius={24}>
          <ScaleButton
            style={[styles.patientCardContent, isUr && styles.rowReverse]}
            onPress={() => onOpenDetail?.(pt)}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(pt.full_name || 'P').slice(0, 2).toUpperCase()}</Text>
            </View>
            <View style={styles.center}>
              <Text style={[styles.patientName, isUr && styles.urduRight]}>{pt.full_name}</Text>
              <Text style={[styles.metaText, isUr && styles.urduRight]}>
                {getBodyAreaLabel(pt.body_area, isUr)} • {plansCount} {planUnit}
              </Text>

              {hasPlans && (pt.latest_plan_status || pt.active_share_token) ? (
                <View style={[styles.badgeRow, isUr && styles.rowReverse]}>
                  {pt.latest_plan_status ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{getPlanStatusText(pt.latest_plan_status, isUr)}</Text>
                    </View>
                  ) : null}
                  {pt.active_share_token ? (
                    <View style={[styles.badge, styles.badgeActive]}>
                      <Text style={[styles.badgeText, { color: COLORS.primaryContainer }]}>
                        {isUr ? t(lang, 'shareStatusActive') : t(lang, 'shareStatusActive').toUpperCase()}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            <ProgressRing pct={pt.today_progress_pct || 0} size={54} strokeWidth={5} />
          </ScaleButton>
        </GlassCard>
      </SwipeableRow>
    </AnimatedEnter>
  );
}

/**
 * Real patient directory with live search, Active/Archived filter, swipe Edit & Archive/Restore,
 * Undo snackbar, and real plan count + status badge computation (never showing badges for 0 plans).
 */
export default function PatientsListScreen({
  lang,
  loading: parentLoading,
  error: parentError,
  data,
  onRefresh,
  onOpenPatientDetail,
  onGoRecord,
  refreshTrigger = 0,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';

  const [filterMode, setFilterMode] = useState('active'); // 'active' | 'archived'
  const [searchQuery, setSearchQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [undoPatient, setUndoPatient] = useState(null);
  const undoTimerRef = useRef(null);

  const loadList = useCallback(async () => {
    setListLoading(true);
    setListError('');
    try {
      const res = await listPatients({
        archivedOnly: filterMode === 'archived',
        includeArchived: filterMode === 'archived',
        query: searchQuery,
      });
      setPatients(res.patients || []);
    } catch (e) {
      setListError(e);
    } finally {
      setListLoading(false);
    }
  }, [filterMode, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadList();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadList, refreshTrigger]);

  useEffect(() => {
    return () => clearTimeout(undoTimerRef.current);
  }, []);

  // Fallback seamlessly to parent progress data if active list hasn't resolved yet
  const fallbackCards = filterMode === 'active' && !searchQuery.trim() ? data?.patient_cards || [] : [];
  const displayed = patients.length > 0 || !listLoading ? patients : fallbackCards;

  const handleArchiveOrRestore = async (pt) => {
    const isArchived = Boolean(pt.archived_at);
    try {
      if (isArchived) {
        await restorePatient(pt.id);
        setUndoPatient(null);
      } else {
        await archivePatient(pt.id);
        setUndoPatient(pt);
        clearTimeout(undoTimerRef.current);
        undoTimerRef.current = setTimeout(() => setUndoPatient(null), 5000);
      }
      await loadList();
      onRefresh?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Action failed.');
    }
  };

  const handleUndoArchive = async () => {
    if (!undoPatient) return;
    clearTimeout(undoTimerRef.current);
    const target = undoPatient;
    setUndoPatient(null);
    try {
      await restorePatient(target.id);
      await loadList();
      onRefresh?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not undo archive.');
    }
  };

  const handleFullRefresh = () => {
    loadList();
    onRefresh?.();
  };

  const activeError = listError || parentError;
  const isBusy = listLoading || (parentLoading && displayed.length === 0);

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isBusy} onRefresh={handleFullRefresh} tintColor={COLORS.primary} />}
      >
        {/* Header Row: Patients Title + Dedicated Add Patient 3D Pill */}
        <View style={[styles.pageHeaderRow, isUr && styles.rowReverse]}>
          <Text style={[styles.pageTitle, isUr && styles.urduRight]}>{t(lang, 'tabPatients')}</Text>
          <ScaleButton
            style={styles.addBtn}
            depth={2}
            onPress={() => {
              setEditingPatient(null);
              setFormOpen(true);
            }}
          >
            <Ionicons name="add" size={16} color={COLORS.onPrimary} />
            <Text style={styles.addBtnText}>{t(lang, 'addPatient')}</Text>
          </ScaleButton>
        </View>

        {/* Full-width Search Pill */}
        <View style={[styles.searchWrap, isUr && styles.rowReverse]}>
          <Ionicons name="search" size={18} color={COLORS.muted} />
          <TextInput
            style={[styles.searchInput, isUr && { textAlign: 'right' }]}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t(lang, 'searchPatients')}
            placeholderTextColor="#7B9598"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.muted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Segmented Active / Archived Switch */}
        <View style={[styles.filterTrack, isUr && styles.rowReverse]}>
          <ScaleButton
            style={[styles.filterSegment, filterMode === 'active' && styles.filterSegmentActive]}
            onPress={() => setFilterMode('active')}
          >
            <Text style={[styles.filterText, filterMode === 'active' && styles.filterTextActive]}>
              {t(lang, 'activeFilter')}
            </Text>
          </ScaleButton>
          <ScaleButton
            style={[styles.filterSegment, filterMode === 'archived' && styles.filterSegmentActive]}
            onPress={() => setFilterMode('archived')}
          >
            <Text style={[styles.filterText, filterMode === 'archived' && styles.filterTextActive]}>
              {t(lang, 'archivedFilter')}
            </Text>
          </ScaleButton>
        </View>

        <ErrorBanner error={activeError} lang={lang} onRetry={handleFullRefresh} />

        {isBusy && displayed.length === 0 ? (
          <View style={{ gap: 12 }}>
            <SkeletonCard height={106} />
            <SkeletonCard height={106} />
            <SkeletonCard height={106} />
          </View>
        ) : null}

        {!isBusy && displayed.length === 0 ? (
          <PatientsEmptyState
            filterMode={filterMode}
            isUr={isUr}
            lang={lang}
            onAddNew={() => {
              setEditingPatient(null);
              setFormOpen(true);
            }}
            onGoRecord={onGoRecord}
          />
        ) : null}

        {displayed.map((pt, idx) => (
          <PatientCardRow
            key={pt.id}
            pt={pt}
            idx={idx}
            lang={lang}
            isUr={isUr}
            onEdit={(item) => {
              setEditingPatient(item);
              setFormOpen(true);
            }}
            onArchiveOrRestore={handleArchiveOrRestore}
            onOpenDetail={onOpenPatientDetail}
          />
        ))}
      </ScrollView>

      {undoPatient ? (
        <View style={[styles.snackbar, { bottom: Math.max(insets.bottom, 12) + 104 }]}>
          <Text style={styles.snackbarText} numberOfLines={1}>
            {t(lang, 'patientArchivedMsg')} ({undoPatient.full_name})
          </Text>
          <TouchableOpacity onPress={handleUndoArchive} style={styles.undoBtn}>
            <Text style={styles.undoBtnText}>{t(lang, 'undo').toUpperCase()}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <PatientFormModal
        visible={formOpen}
        lang={lang}
        initialPatient={editingPatient}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          loadList().catch(() => {});
          onRefresh?.();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },
  rowReverse: { flexDirection: 'row-reverse' },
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
  searchWrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    paddingHorizontal: 16,
    height: 48,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 14, color: COLORS.text },
  filterTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceLow,
    borderRadius: 999,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    marginBottom: 14,
  },
  filterSegment: {
    flex: 1,
    minHeight: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterSegmentActive: {
    backgroundColor: COLORS.primaryContainer,
  },
  addBtn: {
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
  addBtnText: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.onPrimary },
  filterText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.muted },
  filterTextActive: { color: COLORS.onPrimary },
  swipeWrap: { marginBottom: 12 },
  patientCardContent: { flexDirection: 'row', alignItems: 'center', padding: 15, gap: 14 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.primaryContainer },
  center: { flex: 1 },
  patientName: { fontFamily: FONTS.bold, fontSize: 16.5, color: COLORS.text },
  metaText: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.72)' },
  badgeActive: { backgroundColor: COLORS.primaryTint },
  badgeText: { fontFamily: FONTS.bold, fontSize: 10.5, color: COLORS.primaryContainer },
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
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.text },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  snackbar: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: COLORS.text,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 10,
  },
  snackbarText: { flex: 1, fontFamily: FONTS.semiBold, fontSize: 13, color: '#FFFFFF', marginRight: 12 },
  undoBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  undoBtnText: { fontFamily: FONTS.bold, fontSize: 13, color: '#58E6CD' },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  urduRight: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl', textAlign: 'right' },
});
