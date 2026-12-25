import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, getBodyAreaLabel, getPlanStatusText } from '../theme';
import { t } from '../i18n';
import {
  archivePatient,
  deletePatientForever,
  extendShareLink,
  getPatientDetail,
  resolveCallbackRequest,
  restorePatient,
  revokeShareLink,
} from '../services/api';
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';
import PatientFormModal from '../components/PatientFormModal';
import ErrorBanner from '../components/ErrorBanner';
import PainAdherenceChart from '../components/PainAdherenceChart';
import { formatWhatsAppMessage } from '../utils/whatsapp';

/**
 * Full clinical detail view for a single patient: demographics, 7-day completion chart,
 * plans list, active WhatsApp link controls, archive/restore, and typed-name delete forever.
 */
export default function PatientDetailScreen({
  lang,
  patientId,
  initialPatient = null,
  whatsappTemplate,
  onBack,
  onNewPlanForPatient,
  onOpenPlan,
  onDataChanged,
}) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';

  const [patient, setPatient] = useState(initialPatient?.full_name ? initialPatient : null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');

  const loadDetail = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getPatientDetail(patientId);
      setPatient(res.patient);
    } catch (e) {
      setErrorMsg(e);
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const plans = Array.isArray(patient?.plans) ? patient.plans : [];
  const plansCount = patient?.plans_count ?? plans.length;
  const weekly = Array.isArray(patient?.weekly) ? patient.weekly : [];
  const analytics30d = Array.isArray(patient?.analytics_30d) ? patient.analytics_30d : [];
  const callbacks = Array.isArray(patient?.callbacks) ? patient.callbacks : [];

  const handleResolveCallback = async (callbackId) => {
    setBusyAction(true);
    try {
      await resolveCallbackRequest(callbackId);
      await loadDetail();
      onDataChanged?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not resolve callback.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!patient) return;
    setBusyAction(true);
    try {
      if (patient.archived_at) {
        await restorePatient(patient.id);
      } else {
        await archivePatient(patient.id);
      }
      await loadDetail();
      onDataChanged?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Action failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRevoke = async (planId) => {
    setBusyAction(true);
    try {
      await revokeShareLink(planId);
      await loadDetail();
      onDataChanged?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not revoke share link.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExtend = async (planId) => {
    setBusyAction(true);
    try {
      await extendShareLink(planId, 30);
      await loadDetail();
      onDataChanged?.();
      Alert.alert(t(lang, 'brand'), isUr ? 'لنک کی میعاد 30 دن بڑھا دی گئی۔' : 'Share link extended by 30 days.');
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not extend share link.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleResendWhatsApp = async (shareUrl, precautions) => {
    if (!shareUrl) return;
    const msg = formatWhatsAppMessage(whatsappTemplate, patient?.full_name, shareUrl, precautions);
    const digits = (patient?.phone || '').replaceAll(/\D/g, '');
    const waUrl = digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    try {
      await Linking.openURL(waUrl);
    } catch {
      Alert.alert('WhatsApp', isUr ? 'واٹس ایپ لنک کھولنے میں مسئلہ ہوا۔' : 'Could not open WhatsApp.');
    }
  };

  const handleDeleteForever = async () => {
    if (!patient) return;
    if (confirmName.trim() !== (patient.full_name || '').trim()) {
      Alert.alert(
        t(lang, 'brand'),
        isUr ? 'براہ کرم مریض کا پورا نام بالکل درست لکھیں۔' : 'Please type the exact patient name to confirm.'
      );
      return;
    }
    setBusyAction(true);
    try {
      await deletePatientForever(patient.id);
      setDeleteModalOpen(false);
      onDataChanged?.();
      onBack?.();
    } catch (e) {
      Alert.alert(t(lang, 'brand'), e.message || 'Could not delete patient.');
    } finally {
      setBusyAction(false);
    }
  };

  const latestActivePlan = plans.find((p) => p.share_url && p.active_share_token);

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDetail} tintColor={COLORS.primary} />}
      >
        <View style={[styles.topNavRow, isUr && styles.rowReverse]}>
          <ScaleButton style={styles.backBtn} onPress={onBack}>
            <Ionicons name={isUr ? 'arrow-forward' : 'arrow-back'} size={20} color={COLORS.text} />
            <Text style={styles.backBtnText}>{t(lang, 'back')}</Text>
          </ScaleButton>
          {patient ? (
            <ScaleButton style={styles.editTopBtn} onPress={() => setEditModalOpen(true)}>
              <Ionicons name="create-outline" size={18} color={COLORS.primaryContainer} />
              <Text style={styles.editTopText}>{t(lang, 'editAction')}</Text>
            </ScaleButton>
          ) : null}
        </View>

        <ErrorBanner error={errorMsg} lang={lang} onRetry={loadDetail} />

        {loading && !patient?.full_name ? (
          <View style={{ gap: 12 }}>
            <SkeletonCard height={140} />
            <SkeletonCard height={130} />
            <SkeletonCard height={110} />
          </View>
        ) : null}

        {patient?.full_name ? (
          <>
            <GlassCard variant="elevated" radius={26} contentStyle={styles.infoCard}>
              <View style={[styles.row, isUr && styles.rowReverse]}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{(patient.full_name || 'P').slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, isUr && styles.urduRight]}>{patient.full_name}</Text>
                  <Text style={[styles.metaText, isUr && styles.urduRight]}>
                    {getBodyAreaLabel(patient.body_area, isUr)}
                    {patient.age ? ` • ${patient.age} ${isUr ? 'سال' : 'yrs'}` : ''}
                    {` • ${plansCount} ${plansCount === 1 ? t(lang, 'planCountSingle') : t(lang, 'plansCountLabel')}`}
                  </Text>
                  {patient.phone ? <Text style={styles.phoneText}>{patient.phone}</Text> : null}
                </View>
                {patient.archived_at ? (
                  <View style={styles.archivedPill}>
                    <Text style={styles.archivedPillText}>{t(lang, 'archivedFilter')}</Text>
                  </View>
                ) : null}
              </View>

              {patient.notes ? (
                <View style={styles.notesBox}>
                  <Text style={[styles.notesText, isUr && styles.urduRight]}>{patient.notes}</Text>
                </View>
              ) : null}

              <PrimaryButton
                title={t(lang, 'newPlanForPatient')}
                icon="mic"
                variant="teal"
                onPress={() => onNewPlanForPatient?.(patient)}
                style={{ marginTop: 14 }}
              />
            </GlassCard>

            {/* 7D / 30D Adherence & Pain Analytics Chart */}
            <View style={{ marginBottom: 12 }}>
              <PainAdherenceChart
                weekly={weekly}
                analytics30d={analytics30d}
                adherence7d={patient?.adherence_7d_pct ?? 0}
                adherence30d={patient?.adherence_30d_pct ?? 0}
                painSummary={patient?.pain_summary}
                lang={lang}
              />
            </View>

            {/* Closed-Loop Patient Callbacks Card */}
            {callbacks.length > 0 ? (
              <GlassCard variant="default" radius={24} contentStyle={styles.sectionCard}>
                <Text style={[styles.sectionTitle, isUr && styles.urduRight]}>
                  {t(lang, 'callbacksTitle')}
                </Text>
                {callbacks.map((cb) => {
                  const isResolved = cb.status === 'resolved';
                  const isSharp = cb.pain_level === 'sharp';
                  return (
                    <View key={cb.id} style={styles.cbRow}>
                      <View style={styles.cbTopRow}>
                        <View style={[styles.cbPainBadge, isSharp ? styles.cbPainSharp : styles.cbPainMild]}>
                          <Text style={[styles.cbPainText, isSharp ? styles.cbPainSharpText : styles.cbPainMildText]}>
                            {String(cb.pain_level || 'mild').toUpperCase()}
                          </Text>
                        </View>
                        <Text style={styles.planDate}>{String(cb.created_at || '').slice(0, 10)}</Text>
                      </View>
                      <Text style={styles.cbNote}>{cb.note}</Text>
                      {isResolved ? (
                        <View style={styles.cbResolvedPill}>
                          <Ionicons name="checkmark-circle" size={14} color={COLORS.primaryContainer} />
                          <Text style={styles.cbResolvedText}>{t(lang, 'resolvedBadge')}</Text>
                        </View>
                      ) : (
                        <ScaleButton
                          style={styles.cbResolveBtn}
                          onPress={() => handleResolveCallback(cb.id)}
                          disabled={busyAction}
                        >
                          <Ionicons name="checkmark-done" size={15} color="#FFFFFF" />
                          <Text style={styles.cbResolveBtnText}>{t(lang, 'resolveAction')}</Text>
                        </ScaleButton>
                      )}
                    </View>
                  );
                })}
              </GlassCard>
            ) : null}

            {/* Active Share Link card */}
            <GlassCard variant="default" radius={24} contentStyle={styles.sectionCard}>
              <Text style={[styles.sectionTitle, isUr && styles.urduRight]}>
                {latestActivePlan ? t(lang, 'shareStatusActive') : t(lang, 'shareStatusNone')}
              </Text>
              {latestActivePlan ? (
                <>
                  <Text style={styles.shareUrlText} numberOfLines={1}>
                    {latestActivePlan.share_url}
                  </Text>
                  {latestActivePlan.share_expires_at ? (
                    <Text style={[styles.expiryText, isUr && styles.urduRight]}>
                      {isUr ? 'میعاد:' : 'Expires:'} {String(latestActivePlan.share_expires_at).slice(0, 10)}
                    </Text>
                  ) : null}
                  <View style={styles.linkActionsRow}>
                    <PrimaryButton
                      title={t(lang, 'resendWhatsApp')}
                      icon="logo-whatsapp"
                      variant="teal"
                      onPress={() => handleResendWhatsApp(latestActivePlan.share_url, latestActivePlan.precautions_en)}
                      style={{ flex: 1 }}
                      disabled={busyAction}
                    />
                    <PrimaryButton
                      title={t(lang, 'extendExpiry')}
                      variant="glass"
                      onPress={() => handleExtend(latestActivePlan.id)}
                      style={{ flex: 0.85 }}
                      disabled={busyAction}
                    />
                  </View>
                  <PrimaryButton
                    title={t(lang, 'revokeLink')}
                    variant="danger"
                    onPress={() => handleRevoke(latestActivePlan.id)}
                    style={{ marginTop: 8 }}
                    disabled={busyAction}
                  />
                </>
              ) : (
                <Text style={styles.emptySub}>
                  {isUr ? 'مریض کو بھیجنے کے لیے کسی پلان کی تصدیق اور واٹس ایپ شیئر کریں۔' : 'Approve and share a plan to generate a WhatsApp link for this patient.'}
                </Text>
              )}
            </GlassCard>

            {/* Patient Plans list */}
            <Text style={[styles.listHeader, isUr && styles.urduRight]}>
              {t(lang, 'tabPlans')} ({plansCount})
            </Text>
            {plans.length === 0 ? (
              <GlassCard variant="default" radius={22} contentStyle={styles.emptyCard}>
                <Text style={styles.emptySub}>{t(lang, 'noPlansYet')}</Text>
              </GlassCard>
            ) : (
              plans.map((pl) => (
                <GlassCard key={pl.id} variant="default" radius={22} style={{ marginBottom: 10 }}>
                  <ScaleButton style={[styles.planRow, isUr && styles.rowReverse]} onPress={() => onOpenPlan?.(pl.id)}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.planArea, isUr && styles.urduRight]}>{getBodyAreaLabel(pl.body_area, isUr)}</Text>
                      <Text style={[styles.planDate, isUr && styles.urduRight]}>{String(pl.created_at || '').slice(0, 10)}</Text>
                    </View>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{getPlanStatusText(pl.status, isUr)}</Text>
                    </View>
                    <Ionicons name={isUr ? 'chevron-back' : 'chevron-forward'} size={18} color={COLORS.muted} />
                  </ScaleButton>
                </GlassCard>
              ))
            )}

            {/* Archive & Delete Forever Danger Section */}
            <View style={styles.dangerActions}>
              <PrimaryButton
                title={patient.archived_at ? t(lang, 'restoreAction') : t(lang, 'archiveAction')}
                icon={patient.archived_at ? 'refresh' : 'archive-outline'}
                variant="glass"
                onPress={handleArchiveToggle}
                disabled={busyAction}
              />
              <PrimaryButton
                title={t(lang, 'deleteForever')}
                icon="trash"
                variant="danger"
                onPress={() => {
                  setConfirmName('');
                  setDeleteModalOpen(true);
                }}
                disabled={busyAction}
              />
            </View>
          </>
        ) : null}
      </ScrollView>

      <PatientFormModal
        visible={editModalOpen}
        lang={lang}
        initialPatient={patient}
        onClose={() => setEditModalOpen(false)}
        onSaved={() => {
          loadDetail();
          onDataChanged?.();
        }}
      />

      <Modal visible={deleteModalOpen} transparent animationType="fade" onRequestClose={() => setDeleteModalOpen(false)}>
        <KeyboardAvoidingView
          style={[styles.modalBg, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.confirmCard}>
            <Ionicons name="warning" size={36} color={COLORS.errorText} style={{ alignSelf: 'center', marginBottom: 8 }} />
            <Text style={[styles.confirmTitle, isUr && styles.urdu]}>{t(lang, 'deleteForeverTitle')}</Text>
            <Text style={[styles.confirmWarn, isUr && styles.urdu]}>{t(lang, 'deleteForeverWarning')}</Text>
            <Text style={[styles.confirmPrompt, isUr && styles.urduRight]}>{t(lang, 'typeNameConfirm')}</Text>
            <Text style={styles.exactHint}>{patient?.full_name}</Text>
            <TextInput
              style={styles.confirmInput}
              value={confirmName}
              onChangeText={setConfirmName}
              placeholder={patient?.full_name}
              placeholderTextColor={COLORS.muted}
            />
            <View style={styles.confirmBtnRow}>
              <PrimaryButton
                title={t(lang, 'back')}
                variant="glass"
                onPress={() => setDeleteModalOpen(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={t(lang, 'deleteForever')}
                variant="danger"
                onPress={handleDeleteForever}
                disabled={busyAction || confirmName.trim() !== (patient?.full_name || '').trim()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },
  topNavRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  rowReverse: { flexDirection: 'row-reverse' },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.78)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  backBtnText: { fontFamily: FONTS.bold, fontSize: 13.5, color: COLORS.text },
  editTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  editTopText: { fontFamily: FONTS.bold, fontSize: 13.5, color: COLORS.primaryContainer },
  infoCard: { padding: 18, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.primaryContainer },
  name: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.text },
  metaText: { fontFamily: FONTS.semiBold, fontSize: 13, color: COLORS.muted, marginTop: 2 },
  phoneText: { fontFamily: FONTS.semiBold, fontSize: 13, color: COLORS.primaryContainer, marginTop: 3 },
  archivedPill: { backgroundColor: COLORS.coralSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  archivedPillText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.coralText },
  notesBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255,255,255,0.68)',
  },
  notesText: { fontFamily: FONTS.regular, fontSize: 13.5, color: COLORS.text, lineHeight: 20 },
  sectionCard: { padding: 16, marginBottom: 12 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text, marginBottom: 12 },
  chartRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 110, paddingTop: 10 },
  barCol: { flex: 1, alignItems: 'center', gap: 5 },
  barCount: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primaryContainer },
  barTrack: {
    width: 18,
    height: 62,
    borderRadius: 9,
    backgroundColor: 'rgba(31,143,126,0.14)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: { width: '100%', backgroundColor: COLORS.primary, borderRadius: 9 },
  barLabel: { fontFamily: FONTS.semiBold, fontSize: 11, color: COLORS.muted },
  shareUrlText: { fontFamily: FONTS.semiBold, fontSize: 12.5, color: COLORS.primaryContainer, marginBottom: 4 },
  expiryText: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.muted, marginBottom: 12 },
  linkActionsRow: { flexDirection: 'row', gap: 8 },
  listHeader: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text, marginVertical: 10 },
  emptyCard: { padding: 18, alignItems: 'center' },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13.5, color: COLORS.muted },
  planRow: { flexDirection: 'row', alignItems: 'center', padding: 15, gap: 10 },
  planArea: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  planDate: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.muted, marginTop: 2 },
  badge: { backgroundColor: COLORS.primaryTint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primaryContainer },
  dangerActions: { gap: 10, marginTop: 16 },
  modalBg: { flex: 1, backgroundColor: 'rgba(18,54,58,0.52)', justifyContent: 'center', padding: 20 },
  confirmCard: {
    backgroundColor: COLORS.surfaceLow,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  confirmTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.errorText, textAlign: 'center', marginBottom: 8 },
  confirmWarn: { fontFamily: FONTS.regular, fontSize: 13.5, color: COLORS.text, textAlign: 'center', lineHeight: 20, marginBottom: 12 },
  confirmPrompt: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.muted, marginBottom: 4 },
  exactHint: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.primaryContainer, marginBottom: 8 },
  confirmInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 14,
  },
  confirmBtnRow: { flexDirection: 'row', gap: 10 },
  cbRow: {
    backgroundColor: 'rgba(255,255,255,0.74)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  cbTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cbPainBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  cbPainSharp: { backgroundColor: COLORS.coralSoft },
  cbPainMild: { backgroundColor: '#FEF3C7' },
  cbPainText: { fontFamily: FONTS.bold, fontSize: 10.5 },
  cbPainSharpText: { color: COLORS.coralText },
  cbPainMildText: { color: '#92400E' },
  cbNote: { fontFamily: FONTS.regular, fontSize: 13.5, color: COLORS.text, lineHeight: 19, marginBottom: 8 },
  cbResolvedPill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cbResolvedText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.primaryContainer },
  cbResolveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: COLORS.primaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  cbResolveBtnText: { fontFamily: FONTS.bold, fontSize: 12, color: '#FFFFFF' },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
  urduRight: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl', textAlign: 'right' },
});
