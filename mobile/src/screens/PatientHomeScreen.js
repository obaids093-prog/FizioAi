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
import GlassCard from '../components/GlassCard';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import { AnimatedEnter } from '../components/AnimatedPrimitives';

const REMINDER_PRESETS = [
  { label: '08:00 AM', hour: 8, minute: 0 },
  { label: '12:00 PM', hour: 12, minute: 0 },
  { label: '06:00 PM', hour: 18, minute: 0 },
  { label: '09:00 PM', hour: 21, minute: 0 },
];

const PAIN_OPTIONS = [
  { id: 'none', lbl: '😊 None' },
  { id: 'mild', lbl: '😐 Mild' },
  { id: 'sharp', lbl: '⚠️ Sharp' },
];

function PatientTodaySection({ lang, plan, exercises, completedSet, pct, streak, onOpenDetail }) {
  const isUr = lang === 'ur';
  return (
    <>
      <AnimatedEnter index={0}>
        <GlassCard variant="warning" radius={20} style={styles.gap12} contentStyle={styles.warnCard}>
          <Ionicons name="warning" size={18} color={COLORS.errorText} />
          <Text style={[styles.warnText, isUr && styles.urdu]}>
            {isUr ? plan.precautions_urdu : plan.precautions_english} · {t(lang, 'disclaimer')}
          </Text>
        </GlassCard>
      </AnimatedEnter>

      <AnimatedEnter index={1}>
        <GlassCard variant="elevated" radius={28} style={styles.gap12} contentStyle={styles.card}>
          <View style={styles.between}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'todayProgress')}</Text>
              <Text style={styles.subText}>
                {completedSet.size}/{exercises.length} · 🔥 {streak} {t(lang, 'streakLabel')}
              </Text>
            </View>
            <ProgressRing pct={pct} color={COLORS.primary} trackColor={COLORS.primaryTint} />
          </View>

          <PrimaryButton
            title={t(lang, 'listenBtn')}
            icon="volume-high"
            variant="teal"
            style={{ marginTop: 14 }}
            onPress={() => Speech.speak(isUr ? plan.urdu_simple : plan.english_simple, { language: isUr ? 'ur-PK' : 'en-US', rate: 0.9 })}
          />
        </GlassCard>
      </AnimatedEnter>

      {exercises.map((ex, idx) => {
        const done = completedSet.has(ex.id);
        return (
          <AnimatedEnter key={ex.id} index={idx + 2}>
            <ScaleButton style={styles.gap12} onPress={() => onOpenDetail(ex)} scaleTo={0.98}>
              <GlassCard
                variant={done ? 'tint' : 'default'}
                radius={24}
                style={done && styles.doneBorder}
                contentStyle={styles.card}
              >
                <View style={styles.between}>
                  <ExerciseMedia exercise={ex} bodyArea={plan.body_area} size={66} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.timeTag}>{ex.time_of_day}</Text>
                    <Text style={[styles.exTitle, isUr && styles.urdu]}>{isUr ? ex.title_ur : ex.title}</Text>
                    <Text style={styles.subText}>{ex.sets} × {ex.reps} · {ex.hold_seconds}s</Text>
                  </View>
                  <Ionicons
                    name={done ? 'checkmark-circle' : 'chevron-forward-circle-outline'}
                    size={28}
                    color={done ? COLORS.primaryContainer : COLORS.muted}
                  />
                </View>
              </GlassCard>
            </ScaleButton>
          </AnimatedEnter>
        );
      })}
    </>
  );
}

function PatientProgressSection({ lang, streak, doneCount, totalCount, pct, weekly }) {
  const isUr = lang === 'ur';
  return (
    <GlassCard variant="elevated" radius={28} style={styles.gap12} contentStyle={styles.card}>
      <View style={styles.between}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'weeklyProgress')}</Text>
          <Text style={styles.subText}>
            🔥 {streak} {t(lang, 'streakLabel')} · {doneCount}/{totalCount}
          </Text>
        </View>
        <ProgressRing pct={pct} color={COLORS.primary} trackColor={COLORS.primaryTint} />
      </View>
      {Array.isArray(weekly) && weekly.length > 0 && (
        <View style={styles.weekRow}>
          {weekly.map((w) => {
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
    </GlassCard>
  );
}

function PatientProfileSection({ lang, userEmail, reminder, onPickReminder, onToggleLang, onLogout }) {
  const isUr = lang === 'ur';
  return (
    <>
      {userEmail ? (
        <GlassCard variant="default" radius={24} style={styles.gap12} contentStyle={styles.card}>
          <Text style={styles.title}>{isUr ? 'اکاؤنٹ' : 'Account'}</Text>
          <Text style={styles.subText}>{userEmail}</Text>
        </GlassCard>
      ) : null}

      <GlassCard variant="default" radius={24} style={styles.gap12} contentStyle={styles.card}>
        <Text style={[styles.title, isUr && styles.urdu]}>{t(lang, 'reminderTitle')}</Text>
        <View style={styles.presetRow}>
          {REMINDER_PRESETS.map((p) => {
            const active = reminder?.hour === p.hour && reminder?.minute === p.minute;
            return (
              <ScaleButton key={p.label} style={[styles.chip, active && styles.chipActive]} onPress={() => onPickReminder(p)}>
                <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{p.label}</Text>
              </ScaleButton>
            );
          })}
        </View>
      </GlassCard>

      {onToggleLang && (
        <PrimaryButton
          title="EN | اردو"
          icon="language"
          variant="glass"
          style={styles.gap12}
          onPress={onToggleLang}
        />
      )}
      {onLogout && (
        <PrimaryButton
          title={isUr ? 'لاگ آؤٹ' : 'Log Out'}
          icon="log-out-outline"
          variant="danger"
          onPress={onLogout}
        />
      )}
    </>
  );
}

function ExerciseDetailModal({
  lang,
  activeEx,
  bodyArea,
  holdSec,
  repsDone,
  timerRunning,
  painLevel,
  savingDone,
  bottomInset,
  onClose,
  onStartTimer,
  onIncrementRep,
  onSelectPain,
  onMarkDone,
}) {
  const isUr = lang === 'ur';
  return (
    <Modal visible={Boolean(activeEx)} animationType="slide" transparent>
      <View style={styles.modalBg}>
        <View style={[styles.modalCard, { paddingBottom: Math.max(bottomInset + 14, 24) }]}>
          {activeEx && (
            <>
              <View style={styles.between}>
                <Text style={[styles.title, { flex: 1 }, isUr && styles.urdu]}>
                  {isUr ? activeEx.title_ur : activeEx.title}
                </Text>
                <TouchableOpacity onPress={onClose}>
                  <Ionicons name="close-circle" size={28} color={COLORS.muted} />
                </TouchableOpacity>
              </View>

              <View style={{ alignItems: 'center', marginVertical: 10 }}>
                <ExerciseMedia exercise={activeEx} bodyArea={bodyArea} size={110} />
              </View>

              <Text style={[styles.stepText, isUr && styles.urdu]}>
                {isUr ? activeEx.steps_ur : activeEx.steps_en}
              </Text>

              <View style={styles.warnModalBox}>
                <Ionicons name="warning" size={16} color={COLORS.errorText} />
                <Text style={[styles.warnText, isUr && styles.urdu]}>
                  {isUr ? activeEx.pain_warning_ur : activeEx.pain_warning_en}
                </Text>
              </View>

              <View style={styles.timerBox}>
                <Text style={styles.clock}>{String(holdSec).padStart(2, '0')}s · {repsDone}/{activeEx.reps} reps</Text>
                <View style={styles.holdTrack}>
                  <View
                    style={[
                      styles.holdFill,
                      {
                        width: `${Math.max(
                          0,
                          Math.min(100, (holdSec / Math.max(activeEx.hold_seconds || 5, 1)) * 100)
                        )}%`,
                        backgroundColor: timerRunning ? COLORS.coral : COLORS.primary,
                      },
                    ]}
                  />
                </View>
                <View style={styles.btnRow}>
                  <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={onStartTimer}>
                    <Ionicons name="timer" size={18} color={COLORS.primaryContainer} />
                    <Text style={styles.softText}>{timerRunning ? '...' : 'Hold Timer'}</Text>
                  </ScaleButton>
                  <ScaleButton style={[styles.softBtn, { flex: 1, justifyContent: 'center' }]} onPress={onIncrementRep}>
                    <Ionicons name="add-circle" size={18} color={COLORS.primaryContainer} />
                    <Text style={styles.softText}>+1 Rep</Text>
                  </ScaleButton>
                </View>
              </View>

              <View style={styles.painRow}>
                {PAIN_OPTIONS.map((p) => (
                  <ScaleButton
                    key={p.id}
                    style={[styles.chip, painLevel === p.id && styles.chipActive]}
                    onPress={() => onSelectPain(p.id)}
                  >
                    <Text style={[styles.chipText, painLevel === p.id && { color: '#FFFFFF' }]}>{p.lbl}</Text>
                  </ScaleButton>
                ))}
              </View>

              <PrimaryButton
                title={savingDone ? '...' : t(lang, 'markDone')}
                icon="checkmark-done"
                variant="teal"
                style={{ marginTop: 14 }}
                onPress={onMarkDone}
                disabled={savingDone}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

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
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }}>
        {wakingUp ? (
          <GlassCard variant="tint" radius={18} style={styles.gap12} contentStyle={styles.wakeCard}>
            <Ionicons name="time-outline" size={20} color={COLORS.primaryContainer} />
            <Text style={styles.wakeText}>
              {isUr ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں...' : 'Server is waking up, please wait up to a minute...'}
            </Text>
          </GlassCard>
        ) : null}
        <SkeletonCard height={110} />
        <SkeletonCard height={100} />
        <SkeletonCard height={100} />
      </ScrollView>
    );
  }

  if (error && !data?.plan) {
    return (
      <View style={styles.centerCardWrap}>
        <ErrorBanner error={error} lang={lang} onRetry={onRefresh} />
      </View>
    );
  }

  const plan = data?.plan;
  if (!plan) {
    return (
      <GlassCard variant="default" style={styles.centerCardWrap} contentStyle={styles.emptyCard}>
        <View style={styles.emptyIcon}>
          <Ionicons name="calendar-outline" size={38} color={COLORS.primaryContainer} />
        </View>
        <Text style={[styles.emptyTitle, isUr && styles.urdu]}>{t(lang, 'noPlanToday')}</Text>
        <Text style={[styles.emptySub, isUr && styles.urdu]}>{t(lang, 'noPlanTodaySub')}</Text>
        <PrimaryButton title={t(lang, 'retry')} onPress={onRefresh} variant="teal" />
      </GlassCard>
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
        setRepsDone((r) => Math.min(activeEx.reps || 10, r + 1));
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

  const handleSelectPain = (id) => {
    setPainLevel(id);
    if (id === 'sharp') {
      Alert.alert('Stop Exercise', isUr ? 'تیز درد کی صورت میں فوراً ورزش روک دیں۔' : 'Stop immediately and inform your physiotherapist.');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 132 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} />}
    >
      {section === 'today' && (
        <PatientTodaySection
          lang={lang}
          plan={plan}
          exercises={exercises}
          completedSet={completedSet}
          pct={pct}
          streak={data?.streak ?? 0}
          onOpenDetail={openDetail}
        />
      )}

      {section === 'progress' && (
        <PatientProgressSection
          lang={lang}
          streak={data?.streak ?? 0}
          doneCount={completedSet.size}
          totalCount={exercises.length}
          pct={pct}
          weekly={data?.weekly}
        />
      )}

      {section === 'profile' && (
        <PatientProfileSection
          lang={lang}
          userEmail={userEmail}
          reminder={reminder}
          onPickReminder={pickReminder}
          onToggleLang={onToggleLang}
          onLogout={onLogout}
        />
      )}

      <ExerciseDetailModal
        lang={lang}
        activeEx={activeEx}
        bodyArea={plan.body_area}
        holdSec={holdSec}
        repsDone={repsDone}
        timerRunning={timerRunning}
        painLevel={painLevel}
        savingDone={savingDone}
        bottomInset={insets.bottom}
        onClose={() => { clearInterval(timerRef.current); setActiveEx(null); }}
        onStartTimer={startHoldTimer}
        onIncrementRep={() => setRepsDone((r) => r + 1)}
        onSelectPain={handleSelectPain}
        onMarkDone={() => markComplete(activeEx, painLevel)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },
  gap12: { marginBottom: 12 },
  wakeCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  wakeText: { flex: 1, fontFamily: FONTS.semiBold, fontSize: 13, color: COLORS.primaryContainer },
  card: { padding: 16 },
  doneBorder: { borderColor: COLORS.primary, borderWidth: 1.5 },
  warnCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  warnModalBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorSoft, padding: 12, borderRadius: 14, marginBottom: 12 },
  warnText: { flex: 1, color: COLORS.errorText, fontFamily: FONTS.semiBold, fontSize: 13 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  title: { fontFamily: FONTS.extraBold, fontSize: 18, color: COLORS.text },
  exTitle: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text },
  timeTag: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.primaryContainer },
  subText: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted, marginTop: 2 },
  softBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: 23,
  },
  softText: { fontFamily: FONTS.bold, color: COLORS.primaryContainer, fontSize: 13 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 14 },
  weekCol: { alignItems: 'center', gap: 6 },
  barTrack: { width: 22, height: 56, borderRadius: 8, backgroundColor: COLORS.primaryTint, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: 22, backgroundColor: COLORS.primary, borderRadius: 8 },
  weekLbl: { fontFamily: FONTS.semiBold, fontSize: 11, color: COLORS.muted },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: COLORS.primaryTint },
  chipActive: { backgroundColor: COLORS.primaryContainer },
  chipText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.text },
  emptyCard: { padding: 28, alignItems: 'center' },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text, textAlign: 'center' },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6, marginBottom: 18 },
  centerCardWrap: { margin: 16 },
  modalBg: { flex: 1, backgroundColor: 'rgba(18, 54, 58, 0.42)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surfaceLow, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, borderTopWidth: 1, borderColor: '#FFFFFF' },
  stepText: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.text, lineHeight: 24, marginBottom: 10 },
  timerBox: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COLORS.primaryTintStrong },
  holdTrack: { width: '100%', height: 7, borderRadius: 4, backgroundColor: COLORS.primaryTint, overflow: 'hidden' },
  holdFill: { height: '100%', borderRadius: 4 },
  clock: { fontFamily: FONTS.extraBold, fontSize: 24, color: COLORS.primaryContainer },
  btnRow: { flexDirection: 'row', gap: 10, width: '100%' },
  painRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  urdu: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl' },
});
