import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { COLORS, FONTS } from '../theme';
import { t } from '../i18n';
import GlassCard from './GlassCard';
import ScaleButton from './ScaleButton';

const PAIN_COLORS = {
  none: COLORS.primary,
  mild: '#F59E0B',
  sharp: COLORS.coral,
};

function getPainDotColor(level) {
  return PAIN_COLORS[level] || null;
}

/**
 * Interactive 7D / 30D SVG Adherence Bar + Recovery Trend Line + Color Pain Dots Chart.
 */
export default function PainAdherenceChart({
  weekly = [],
  analytics30d = [],
  adherence7d = 0,
  adherence30d = 0,
  painSummary = { none: 0, mild: 0, sharp: 0 },
  lang = 'en',
}) {
  const [range, setRange] = useState('7d'); // '7d' | '30d'
  const isUr = lang === 'ur';

  const safeWeekly = Array.isArray(weekly) ? weekly : [];
  const safe30d = Array.isArray(analytics30d) ? analytics30d : [];
  const safePain = painSummary || { none: 0, mild: 0, sharp: 0 };

  const sourceSeries =
    range === '30d' && safe30d.length > 0
      ? safe30d
      : (safeWeekly.length > 0 ? safeWeekly : safe30d.slice(-7));

  const avgPct = Number.isFinite(Number(range === '30d' ? adherence30d : adherence7d))
    ? Number(range === '30d' ? adherence30d : adherence7d)
    : 0;

  const chartW = 320;
  const chartH = 112;
  const padX = 12;
  const topY = 14;
  const baseY = 98;
  const plotH = baseY - topY;
  const count = Math.max(sourceSeries.length, 1);
  const slotW = (chartW - padX * 2) / count;
  const barW = range === '30d' ? Math.max(4, Math.min(8, slotW * 0.62)) : Math.max(14, Math.min(24, slotW * 0.56));

  const points = sourceSeries.map((item, idx) => {
    const pct = item.adherence_pct ?? (item.total > 0 ? Math.min(100, Math.round((item.count / item.total) * 100)) : 0);
    const cx = padX + idx * slotW + slotW / 2;
    const h = pct > 0 ? Math.max(6, (pct / 100) * plotH) : 3;
    const cy = baseY - (pct / 100) * plotH;
    return { item, idx, pct, cx, h, cy };
  });

  const polylinePts = points.map((p) => `${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(' ');

  return (
    <GlassCard variant="elevated" radius={24} contentStyle={styles.card}>
      <View style={[styles.headerRow, isUr && styles.rowReverse]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isUr && styles.urduRight]}>{t(lang, 'analyticsTitle')}</Text>
          <Text style={[styles.subText, isUr && styles.urduRight]}>
            {t(lang, 'adherenceAvg')}: <Text style={styles.pctHighlight}>{avgPct}%</Text>
          </Text>
        </View>

        <View style={styles.switchTrack}>
          <ScaleButton
            style={[styles.switchChip, range === '7d' && styles.switchChipActive]}
            onPress={() => setRange('7d')}
          >
            <Text style={[styles.switchText, range === '7d' && styles.switchTextActive]}>
              {t(lang, 'range7d')}
            </Text>
          </ScaleButton>
          <ScaleButton
            style={[styles.switchChip, range === '30d' && styles.switchChipActive]}
            onPress={() => setRange('30d')}
          >
            <Text style={[styles.switchText, range === '30d' && styles.switchTextActive]}>
              {t(lang, 'range30d')}
            </Text>
          </ScaleButton>
        </View>
      </View>

      {points.length === 0 ? (
        <Text style={styles.emptyChart}>{t(lang, 'noPlansYet')}</Text>
      ) : (
        <View style={styles.svgBox}>
          <Svg width="100%" height={126} viewBox={`0 0 ${chartW} ${chartH + 14}`}>
            <Line x1={padX} y1={topY} x2={chartW - padX} y2={topY} stroke="rgba(31,143,126,0.14)" strokeDasharray="3 3" strokeWidth="1" />
            <Line x1={padX} y1={topY + plotH / 2} x2={chartW - padX} y2={topY + plotH / 2} stroke="rgba(31,143,126,0.14)" strokeDasharray="3 3" strokeWidth="1" />
            <Line x1={padX} y1={baseY} x2={chartW - padX} y2={baseY} stroke="rgba(18,54,58,0.18)" strokeWidth="1" />

            {points.map((p) => (
              <Rect
                key={`b-${p.item.date}`}
                x={p.cx - barW / 2}
                y={baseY - p.h}
                width={barW}
                height={p.h}
                rx={barW / 2}
                fill={p.pct > 0 ? 'rgba(31, 143, 126, 0.28)' : 'rgba(189, 232, 220, 0.45)'}
              />
            ))}

            {points.length > 1 ? (
              <Polyline
                points={polylinePts}
                fill="none"
                stroke={COLORS.primaryContainer}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {points.map((p) => {
              const painDot = getPainDotColor(p.item.pain_level);
              if (!painDot && p.pct === 0) return null;
              return (
                <Circle
                  key={`d-${p.item.date}`}
                  cx={p.cx}
                  cy={p.cy}
                  r={range === '30d' ? 3.2 : 4.5}
                  fill={painDot || COLORS.primary}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              );
            })}
          </Svg>

          {range === '7d' ? (
            <View style={styles.labelsRow}>
              {points.map((p) => (
                <Text key={`lbl-${p.item.date}`} style={styles.axisLbl}>
                  {p.item.label}
                </Text>
              ))}
            </View>
          ) : (
            <View style={styles.labelsRow}>
              <Text style={styles.axisLbl}>{points[0]?.item.label}</Text>
              <Text style={styles.axisLbl}>{points[Math.floor(points.length / 2)]?.item.label}</Text>
              <Text style={styles.axisLbl}>{points[points.length - 1]?.item.label}</Text>
            </View>
          )}
        </View>
      )}

      {/* Color-coded 30-day pain distribution chips */}
      <View style={[styles.legendRow, isUr && styles.rowReverse]}>
        <View style={[styles.legendChip, { backgroundColor: COLORS.primaryTint }]}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
          <Text style={[styles.legendText, { color: COLORS.primaryContainer }]}>
            {isUr ? 'کوئی درد نہیں' : 'None'}: {safePain.none ?? 0}
          </Text>
        </View>
        <View style={[styles.legendChip, { backgroundColor: '#FEF3C7' }]}>
          <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
          <Text style={[styles.legendText, { color: '#92400E' }]}>
            {isUr ? 'ہلکا درد' : 'Mild'}: {safePain.mild ?? 0}
          </Text>
        </View>
        <View style={[styles.legendChip, { backgroundColor: COLORS.coralSoft }]}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.coral }]} />
          <Text style={[styles.legendText, { color: COLORS.coralText }]}>
            {isUr ? 'تیز درد' : 'Sharp'}: {safePain.sharp ?? 0}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rowReverse: { flexDirection: 'row-reverse' },
  title: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  subText: { fontFamily: FONTS.semiBold, fontSize: 12.5, color: COLORS.muted, marginTop: 2 },
  pctHighlight: { fontFamily: FONTS.extraBold, color: COLORS.primaryContainer },
  urduRight: { fontFamily: FONTS.urduBold, textAlign: 'right', lineHeight: 28 },
  switchTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.primaryTint,
    borderRadius: 16,
    padding: 3,
    gap: 2,
  },
  switchChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 13,
  },
  switchChipActive: {
    backgroundColor: COLORS.primaryContainer,
  },
  switchText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.primaryContainer },
  switchTextActive: { color: '#FFFFFF' },
  svgBox: { marginTop: 10 },
  labelsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, marginTop: 2 },
  axisLbl: { fontFamily: FONTS.semiBold, fontSize: 10.5, color: COLORS.muted },
  emptyChart: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted, textAlign: 'center', marginVertical: 16 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontFamily: FONTS.bold, fontSize: 11.5 },
});
