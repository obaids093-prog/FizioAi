import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import { formatFriendlyError } from '../services/api';
import GlassCard from './GlassCard';
import PrimaryButton from './PrimaryButton';

/**
 * Single unified friendly error banner (with Retry and compact error code) used across all screens.
 */
export default function ErrorBanner({ error, lang = 'en', onRetry, style }) {
  if (!error) return null;
  const isUr = lang === 'ur';
  const { message, code } = formatFriendlyError(error, lang);
  if (!message) return null;

  return (
    <GlassCard variant="warning" radius={22} style={[styles.wrap, style]} contentStyle={styles.card}>
      <View style={[styles.row, isUr && styles.rowReverse]}>
        <Ionicons name="cloud-offline" size={22} color={COLORS.errorText} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.msg, isUr && styles.urduRight]}>{message}</Text>
          {code ? <Text style={styles.codeText}>Code: {code}</Text> : null}
        </View>
      </View>
      {onRetry ? (
        <PrimaryButton
          title={t(lang, 'retry')}
          variant="coral"
          onPress={onRetry}
          style={{ marginTop: 12 }}
        />
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  card: { padding: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rowReverse: { flexDirection: 'row-reverse' },
  msg: { fontFamily: FONTS.semiBold, fontSize: 13.5, color: COLORS.errorText, lineHeight: 20 },
  codeText: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.muted, marginTop: 4 },
  urduRight: { fontFamily: FONTS.urduRegular, writingDirection: 'rtl', textAlign: 'right' },
});
