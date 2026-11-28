import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { recordCompletion } from '../services/api';
import { getSavedReminderTime, scheduleDailyReminder } from '../services/notifications';
import { ExerciseMedia } from '../components/ExerciseIllustration';
import ProgressRing from '../components/ProgressRing';
import ScaleButton from '../components/ScaleButton';
import SkeletonCard from '../components/SkeletonCard';

const REMINDER_PRESETS = [
  { label: '08:00 AM', hour: 8, minute: 0 },
  { label: '12:00 PM', hour: 12, minute: 0 },
  { label: '06:00 PM', hour: 18, minute: 0 },
  { label: '09:00 PM', hour: 21, minute: 0 },
];

export default function PatientHomeScreen({ lang, section = 'today', loading, wakingUp, error, data, userEmail, onRefresh, onToggleLang, onLogout }) {
  const insets = useSafeAreaInsets();
  const isUr = lang === 'ur';

  const [activeEx, setActiveEx] = useState(null);
  const [holdSec, setHoldSec] = useState(5);
  const [repsDone, setRepsDone] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [painLevel, setPainLevel] = useState('none');
  const [savingDone, setSavingDone] = useState(false);
  const [reminder, setReminder] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    getSavedReminderTime().then(setReminder).catch(() => {});
    return () => clearInterval(timerRef.current);
  }, []);

  if (loading && !data) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        {wakingUp ? (
          <View style={styles.wakeCard}>
            <Ionicons name="time-outline" size={20} color={COLORS.primary} />
            <Text style={styles.wakeText}>
              {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
            </Text>
          </View>
        ) : null}
        <SkeletonCard height={110} />
        <SkeletonCard height={100} />
        <SkeletonCard height={100} />
      </ScrollView>
    );
  }

  if (error && !data?.plan) {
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

  const plan = data?.plan;
  if (!plan) {
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIcon}>
          <Ionicons name="calendar-outline" size={38} color={COLORS.primary} />
        </View>
        <Text style={[styles.emptyTitle, isUr && styles.urdu]}>{t(lang, 'noPlanToday')}</Text>
        <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPlanTodaySub')}</Text>
        <ScaleButton style={styles.primaryBtn} onPress={onRefresh}>
          <Text style={styles.primaryText}>{t(lang, 'retry')}</Text>
        </ScaleButton>
      </View>
    );
  }

  const exercises = plan.exercises || [];
  const completedSet = new Set(data?.today_completed_ids || []);
  const pct = exercises.length ? Math.round((completedSet.size / exercises.length) * 100) : 0;

  const openDetail = (ex) => {
    clearInterval(timerRef.current);
    setTimerRunning(false);
    setHoldSec(ex.hold_seconds || 5);
    setRepsDone(0);
    setPainLevel('none');
    setActiveEx(ex);
  };

  const startHoldTimer = () => {
    if (timerRunning || !activeEx) return;
    const target = activeEx.hold_seconds || 5;
    let cur = target;
    setHoldSec(cur);
    setTimerRunning(true);
    timerRef.current = setInterval(() => {
      cur -= 1;
      setHoldSec(Math.max(0, cur));
      if (cur <= 0) {
        clearInterval(timerRef.current);
        setTimerRunning(false);
        setRepsDone(r => Math.min(activeEx.reps || 10, r + 1));
        Speech.speak(isUr ? 'شاباش، آرام کریں' : 'Well done, relax', { language: isUr ? 'ur-PK' : 'en-US' });
        setHoldSec(target);
      }
    }, 1000);
  };

  const markComplete = async (ex, pain = 'none') => {
    setSavingDone(true);
    try {
      await recordCompletion({
        planId: plan.id,
        planExerciseId: ex.id,
        painLevel: pain,
        completed: true,
      });
      setActiveEx(null);
      onRefresh();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSavingDone(false);
    }
  };

  const pickReminder = async (preset) => {
    try {
      const saved = await scheduleDailyReminder(preset.hour, preset.minute, lang);
      setReminder(saved);
      Alert.alert('Reminder Set', `${preset.label}`);
    } catch (e) {
      Alert.alert('Notification', e.message);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} />}
    >
      {section === 'today' && (
        <>
          <View style={styles.warnCard}>
            <Ionicons name="warning" size={18} color={COLORS.error} />
            <Text style={[styles.warnText, isUr && styles.urdu]}>
              {isUr ? plan.precautions_urdu : plan.precautions_english} · {t(lang, 'disclaimer')}
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'todayProgress')}</Text>
                <Text style={styles.subText}>
                  {completedSet.size}/{exercises.length} · 🔥 {data?.streak ?? 0} {t(lang, 'streakLabel')}
                </Text>
              </View>
              <ProgressRing pct={pct} />
            </View>

            <ScaleButton
              style={[styles.primaryBtn, { marginTop: 14 }]}
              onPress={() => Speech.speak(isUr ? plan.urdu_simple : plan.english_simple, { language: isUr ? 'ur-PK' : 'en-US', rate: 0.9 })}
            >
              <Ionicons name="volume-high" size={20} color="#fff" />
              <Text style={styles.primaryText}>{t(lang, 'listenBtn')}</Text>
            </ScaleButton>
          </View>

          {exercises.map(ex => {
            const done = completedSet.has(ex.id);
            return (
              <ScaleButton key={ex.id} style={[styles.card, done && styles.doneCard]} onPress={() => openDetail(ex)} scaleTo={0.98}>
                <View style={styles.between}>
                  <ExerciseMedia exercise={ex} bodyArea={plan.body_area} size={66} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.timeTag}>{ex.time_of_day}</Text>
                    <Text style={[styles.exTitle, isUr && styles.urdu]}>{isUr ? ex.title_ur : ex.title}</Text>
                    <Text style={styles.subText}>{ex.sets} × {ex.reps} · {ex.hold_seconds}s</Text>
                  </View>
                  <Ionicons name={done ? 'checkmark-circle' : 'chevron-forward-circle-outline'} size={28} color={done ? COLORS.primary : COLORS.muted} />
                </View>
              </ScaleButton>
            );
          })}
        </>
      )}

      {section === 'progress' && (
        <>
          <View style={styles.card}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'weeklyProgress')}</Text>
                <Text style={styles.subText}>
                  🔥 {data?.streak ?? 0} {t(lang, 'streakLabel')} · {completedSet.size}/{exercises.length}
                </Text>
              </View>
              <ProgressRing pct={pct} />
            </View>
            {Array.isArray(data?.weekly) && data.weekly.length > 0 && (
              <View style={styles.weekRow}>
                {data.weekly.map(w => {
                  const h = w.total > 0 ? Math.max(8, Math.round((w.count / w.total) * 52)) : 8;
                  return (
                    <View key={w.date} style={styles.weekCol}>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { height: h }]} />
                      </View>
                      <Text style={styles.weekLbl}>{w.label}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </>
      )}

      {section === 'profile' && (
        <>
          {userEmail ? (
            <View style={styles.card}>
              <Text style={styles.title}>{isUr ? 'اکاؤنٹ' : 'Account'}</Text>
              <Text style={styles.subText}>{userEmail}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'reminderTitle')}</Text>
            <View style={styles.presetRow}>
              {REMINDER_PRESETS.map(p => {
                const active = reminder?.hour === p.hour && reminder?.minute === p.minute;
                return (
                  <ScaleButton key={p.label} style={[styles.chip, active && styles.chipActive]} onPress={() => pickReminder(p)}>
                    <Text style={[styles.chipText, active && { color: '#fff' }]}>{p.label}</Text>
                  </ScaleButton>
                );
              })}
            </View>
          </View>

          {onToggleLang && (
            <ScaleButton style={[styles.secondaryBtn, { marginBottom: 12 }]} onPress={onToggleLang}>
              <Ionicons name="language" size={20} color={COLORS.primary} />
              <Text style={styles.secondaryText}>EN | اردو</Text>
            </ScaleButton>
          )}
          {onLogout && (
            <ScaleButton style={styles.primaryBtn} onPress={onLogout}>
              <Ionicons name="log-out-outline" size={20} color="#fff" />
              <Text style={styles.primaryText}>{isUr ? 'لاگ آؤٹ' : 'Log Out'}</Text>
            </ScaleButton>
          )}
        </>
      )}

      <Modal visible={Boolean(activeEx)} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom + 14, 24) }]}>
            {activeEx && (
              <>
                <View style={styles.between}>
                  <Text style={[styles.title, { flex: 1 }, isUr && styles.urdu]}>
                    {isUr ? activeEx.title_ur : activeEx.title}
                  </Text>
                  <TouchableOpacity onPress={() => { clearInterval(timerRef.current); setActiveEx(null); }}>
                    <Ionicons name="close-circle" size={28} color={COLORS.muted} />
                  </TouchableOpacity>
                </View>

                <View style={{ alignItems: 'center', marginVertical: 10 }}>
                  <ExerciseMedia exercise={activeEx} bodyArea={plan.body_area} size={110} />
                </View>

                <Text style={[styles.stepText, isUr && styles.urdu]}>
                  {isUr ? activeEx.steps_ur : activeEx.steps_en}
                </Text>

                <View style={styles.warnCard}>
                  <Ionicons name="warning" size={16} color={COLORS.error} />
                  <Text style={[styles.warnText, isUr && styles.urdu]}>
                    {isUr ? activeEx.pain_warning_ur : activeEx.pain_warning_en}
                  </Text>
                </View>

                <View style={styles.timerBox}>
                  <Text style={styles.clock}>{String(holdSec).padStart(2, '0')}s · {repsDone}/{activeEx.reps} reps</Text>
                  <View style={styles.btnRow}>
                    <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={startHoldTimer}>
                      <Ionicons name="timer" size={18} color={COLORS.primary} />
                      <Text style={styles.softText}>{timerRunning ? '...' : 'Hold Timer'}</Text>
                    </ScaleButton>
                    <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={() => setRepsDone(r => r + 1)}>
                      <Ionicons name="add-circle" size={18} color={COLORS.primary} />
                      <Text style={styles.softText}>+1 Rep</Text>
                    </ScaleButton>
                  </View>
                </View>

                <View style={styles.painRow}>
                  {[
                    { id: 'none', lbl: '😊 None' },
                    { id: 'mild', lbl: '😐 Mild' },
                    { id: 'sharp', lbl: '⚠️ Sharp' },
                  ].map(p => (
                    <ScaleButton
                      key={p.id}
                      style={[styles.chip, painLevel === p.id && styles.chipActive]}
                      onPress={() => {
                        setPainLevel(p.id);
                        if (p.id === 'sharp') {
                          Alert.alert('Stop Exercise', isUr ? 'تیز درد کی صورت میں فوراً ورزش روک دیں۔' : 'Stop immediately and inform your physiotherapist.');
                        }
                      }}
                    >
                      <Text style={[styles.chipText, painLevel === p.id && { color: '#fff' }]}>{p.lbl}</Text>
                    </ScaleButton>
                  ))}
                </View>

                <ScaleButton style={[styles.primaryBtn, { marginTop: 12 }]} onPress={() => markComplete(activeEx, painLevel)} disabled={savingDone}>
                  <Ionicons name="checkmark-done" size={20} color="#fff" />
                  <Text style={styles.primaryText}>{savingDone ? '...' : t(lang, 'markDone')}</Text>
                </ScaleButton>
              </>
            )}
          </View>
        </View>
      </Modal>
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
  doneCard: { borderColor: COLORS.primary, borderWidth: 1.5 },
  warnCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorSoft, padding: 12, borderRadius: 14, marginBottom: 12 },
  warnText: { flex: 1, color: COLORS.errorText, fontFamily: FONTS.semiBold, fontSize: 13 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  title: { fontFamily: FONTS.extraBold, fontSize: 18, color: COLORS.text },
  exTitle: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text },
  timeTag: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primary },
  subText: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted, marginTop: 2 },
  primaryBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 28,
    paddingHorizontal: 18,
  },
  primaryText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 16 },
  secondaryBtn: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 28,
    paddingHorizontal: 18,
  },
  secondaryText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 16 },
  softBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: 23,
  },
  softText: { fontFamily: FONTS.bold, color: COLORS.primary, fontSize: 13 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 14 },
  weekCol: { alignItems: 'center', gap: 6 },
  barTrack: { width: 22, height: 56, borderRadius: 8, backgroundColor: COLORS.primaryTint, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: 22, backgroundColor: COLORS.primary, borderRadius: 8 },
  weekLbl: { fontFamily: FONTS.semiBold, fontSize: 11, color: COLORS.muted },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: COLORS.primaryTint },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.text },
  emptyCard: { margin: 16, backgroundColor: COLORS.card, borderRadius: 24, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: COLORS.outline },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text, textAlign: 'center' },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6, marginBottom: 18 },
  centerCard: { margin: 16, backgroundColor: COLORS.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: COLORS.outline },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.errorSoft, padding: 14, borderRadius: 14, marginBottom: 14 },
  errText: { flex: 1, fontFamily: FONTS.semiBold, color: COLORS.errorText, fontSize: 13 },
  modalBg: { flex: 1, backgroundColor: 'rgba(16,26,58,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  stepText: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.text, lineHeight: 24, marginBottom: 10 },
  timerBox: { backgroundColor: COLORS.card, borderRadius: 18, padding: 14, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COLORS.outline },
  clock: { fontFamily: FONTS.extraBold, fontSize: 24, color: COLORS.primary },
  btnRow: { flexDirection: 'row', gap: 10, width: '100%' },
  painRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
});
