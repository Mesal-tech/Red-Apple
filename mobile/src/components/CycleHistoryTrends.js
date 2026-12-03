import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_TYPICAL_CYCLE = 21;
const MAX_TYPICAL_CYCLE = 35;

function CycleSkeletonBlock({ isDarkMode, style }) {
  const opacity = useRef(new Animated.Value(0.42)).current;
  useEffect(() => {
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.8, duration: 760, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.42, duration: 760, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);
  return <Animated.View style={[{ height: 10, borderRadius: 6, backgroundColor: isDarkMode ? '#414141' : '#E2E4E7', opacity }, style]} />;
}

function CycleTrendChartSkeleton({ theme, isDarkMode }) {
  const [plotWidth, setPlotWidth] = useState(0);
  const height = 150;
  const minValue = 15;
  const maxValue = 115;
  const ticks = [115, 95, 75, 55, 35, 15];
  const values = [82, 43, 66, 52];
  const yFor = (value) => height - ((value - minValue) / (maxValue - minValue)) * height;
  const xFor = (index) => 12 + index * ((plotWidth - 24) / (values.length - 1));
  const path = plotWidth > 24 ? values.map((value, index) => `${index ? 'L' : 'M'} ${xFor(index)} ${yFor(value)}`).join(' ') : '';
  const chartLine = isDarkMode ? '#575757' : '#C7CBD0';

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        <View style={{ width: 27, height, justifyContent: 'space-between', paddingVertical: 1 }}>
          {ticks.map((tick) => <Text key={tick} style={{ color: theme.textMuted, fontSize: 9, lineHeight: 12, textAlign: 'right' }}>{tick}</Text>)}
        </View>
        <View onLayout={(event) => setPlotWidth(event.nativeEvent.layout.width)} style={{ flex: 1, height }}>
          {plotWidth > 0 && (
            <Svg width={plotWidth} height={height}>
              <Rect x="0" y={yFor(35)} width={plotWidth} height={yFor(21) - yFor(35)} fill={isDarkMode ? '#8FA99A' : '#AEBDB3'} opacity={0.14} />
              {ticks.map((tick) => <Line key={tick} x1="0" y1={yFor(tick)} x2={plotWidth} y2={yFor(tick)} stroke={theme.divider} strokeWidth="1" opacity="0.7" />)}
              {path ? <Path d={path} fill="none" stroke={chartLine} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /> : null}
              {values.map((value, index) => <Circle key={index} cx={xFor(index)} cy={yFor(value)} r="4.5" fill={chartLine} />)}
            </Svg>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginLeft: 27 }}>
        {values.map((_, index) => <CycleSkeletonBlock key={index} isDarkMode={isDarkMode} style={{ width: 34, height: 6 }} />)}
      </View>
      <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: 86, height: 6, alignSelf: 'center', marginTop: 10 }} />
    </>
  );
}

function parseDate(value) {
  if (!value) return null;
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayDiff(first, second) {
  return Math.round((second.getTime() - first.getTime()) / DAY_MS);
}

function formatDate(date) {
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric' });
}

function getCycleStarts(logs, lastPeriodDate) {
  const periodDates = new Set();
  (logs || []).forEach((entry) => {
    const isPeriodDay = entry?.isPeriodDay === true
      || (entry?.isPeriodDay == null && entry?.flowIntensity && String(entry.flowIntensity).toLowerCase() !== 'none')
      || (entry?.flow && !['none', 'no', 'false'].includes(String(entry.flow).toLowerCase()));
    if (!isPeriodDay) return;
    const date = parseDate(entry.date || entry.startDate || entry.logged_at || entry.created_at);
    if (date) periodDates.add(dateKey(date));
  });
  const knownLastPeriod = parseDate(lastPeriodDate);
  if (knownLastPeriod) periodDates.add(dateKey(knownLastPeriod));

  const days = [...periodDates].map(parseDate).filter(Boolean).sort((a, b) => a - b);
  const starts = [];
  let runStart = null;
  let previous = null;
  let runLength = 0;
  days.forEach((day) => {
    if (!previous || dayDiff(previous, day) > 1) {
      if (runStart) starts.push({ date: runStart, periodDays: runLength });
      runStart = day;
      runLength = 1;
    } else {
      runLength += 1;
    }
    previous = day;
  });
  if (runStart) starts.push({ date: runStart, periodDays: runLength });
  return starts;
}

function CycleDotTimeline({ cycle, expectedCycleLength, periodDuration, theme, isDarkMode }) {
  const totalDays = Math.max(cycle.length, 1);
  const dotCount = Math.min(totalDays, 28);
  const periodDays = cycle.periodDays || periodDuration || 5;
  const estimatedCycleLength = cycle.isCurrent ? expectedCycleLength : cycle.length;
  const estimatedOvulationDay = Math.max(estimatedCycleLength - 14, 1);
  const fertileStartDay = Math.max(estimatedOvulationDay - 5, 1);
  const fertileEndDay = estimatedOvulationDay + 1;
  const periodColor = isDarkMode ? '#FF8794' : '#BE4055';
  const fertileColor = isDarkMode ? '#74CECA' : '#408D88';

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 10 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: dotCount }, (_, index) => {
        const day = dotCount === totalDays ? index + 1 : Math.round(index * (totalDays - 1) / (dotCount - 1)) + 1;
        const color = day <= periodDays
          ? periodColor
          : day >= fertileStartDay && day <= fertileEndDay
            ? fertileColor
            : (isDarkMode ? 'rgba(255,255,255,0.2)' : 'rgba(45,35,39,0.14)');
        return <View key={index} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />;
      })}
      {totalDays > dotCount ? <Text style={{ color: theme.textMuted, fontSize: 9, marginLeft: 1 }}>+{totalDays - dotCount}</Text> : null}
    </View>
  );
}

function SectionCard({ title, action, children, theme, isDarkMode, tone }) {
  const backgroundColor = isDarkMode ? '#1B1B1B' : tone === 'history' ? '#EED9FF' : theme.card;
  return (
    <View style={{ width: '100%', maxWidth: 700, alignSelf: 'center', marginBottom: 12, paddingTop: 18, borderRadius: 30, borderWidth: isDarkMode ? 0 : 1, borderColor: theme.cardBorder, backgroundColor, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 14 }}>
        <Text style={{ color: theme.textPrimary, fontSize: 19, fontWeight: '700' }}>{title}</Text>
        {action}
      </View>
      <View style={{ paddingHorizontal: 18, paddingBottom: 18 }}>{children}</View>
    </View>
  );
}

export default function CycleHistoryTrends({
  logs = [], lastPeriodDate, currentCycleDay, cycleLength = 28, periodDuration = 5, theme, isDarkMode, onSeeAll, loading = false,
}) {
  const [chartWidth, setChartWidth] = useState(0);
  const { cycles, completeCycles } = useMemo(() => {
    const starts = getCycleStarts(logs, lastPeriodDate);
    const complete = starts.slice(0, -1).map((start, index) => ({
      start: start.date,
      periodDays: start.periodDays,
      length: dayDiff(start.date, starts[index + 1].date),
    })).filter((cycle) => cycle.length > 0 && cycle.length <= 120);

    const latest = starts[starts.length - 1];
    const current = latest ? [{
      start: latest.date,
      periodDays: latest.periodDays,
      length: Math.max(Number(currentCycleDay) || dayDiff(latest.date, new Date()) + 1, 1),
      isCurrent: true,
    }] : [];
    return {
      cycles: [...current, ...complete.slice(-3).reverse()],
      completeCycles: complete.slice(-6),
    };
  }, [logs, lastPeriodDate, currentCycleDay]);

  const trend = useMemo(() => {
    if (completeCycles.length < 2) return null;
    const recent = completeCycles.slice(-2);
    const allTypical = recent.every((cycle) => cycle.length >= MIN_TYPICAL_CYCLE && cycle.length <= MAX_TYPICAL_CYCLE);
    const allLong = recent.every((cycle) => cycle.length > MAX_TYPICAL_CYCLE);
    const allShort = recent.every((cycle) => cycle.length < MIN_TYPICAL_CYCLE);
    const description = allTypical
      ? `Your last ${recent.length} complete cycles were both within the typical ${MIN_TYPICAL_CYCLE}–${MAX_TYPICAL_CYCLE}-day range. See the chart below for your cycle trend.`
      : allLong
        ? `Your last ${recent.length} complete cycles were both long. See the chart below for your cycle trend.`
        : allShort
          ? `Your last ${recent.length} complete cycles were both short. See the chart below for your cycle trend.`
          : `Your last ${recent.length} complete cycles varied in length. See the chart below for your cycle trend.`;
    return { recent, description };
  }, [completeCycles]);

  const graph = useMemo(() => {
    const values = completeCycles.slice(-6);
    if (chartWidth < 20) return null;
    const minValue = Math.min(15, ...values.map((item) => item.length));
    const maxValue = Math.max(115, ...values.map((item) => item.length));
    const height = 156;
    const padX = 12;
    const yFor = (value) => height - ((value - minValue) / (maxValue - minValue)) * height;
    const xFor = (index) => values.length <= 1
      ? chartWidth / 2
      : padX + index * ((chartWidth - padX * 2) / (values.length - 1));
    const path = values.map((item, index) => `${index ? 'L' : 'M'} ${xFor(index)} ${yFor(item.length)}`).join(' ');
    const bandTop = yFor(MAX_TYPICAL_CYCLE);
    const bandBottom = yFor(MIN_TYPICAL_CYCLE);
    return { values, height, yFor, xFor, path, bandTop, bandBottom, minValue, maxValue };
  }, [completeCycles, chartWidth]);

  const trendAccent = isDarkMode ? '#A9D9B8' : '#386B53';
  const guide = theme.divider;

  if (loading) {
    const surface = isDarkMode ? '#1B1B1B' : theme.card;
    const cardStyle = { width: '100%', maxWidth: 700, alignSelf: 'center', marginBottom: 12, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 17, borderRadius: 30, borderWidth: isDarkMode ? 0 : 1, borderColor: theme.cardBorder, backgroundColor: surface, overflow: 'hidden' };
    return (
      <View style={{ width: '100%', alignItems: 'center' }} accessibilityLabel="Loading cycle history and trends">
        <View style={[cardStyle, { backgroundColor: isDarkMode ? '#1B1B1B' : '#EED9FF' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: 142, height: 18 }} />
            <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: 62, height: 26, borderRadius: 14 }} />
          </View>
          {[0, 1, 2].map((row) => (
            <View key={`history-skeleton-${row}`} style={{ paddingVertical: 12, borderTopWidth: row ? 1 : 0, borderTopColor: theme.divider }}>
              <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: row === 0 ? 164 : 88, height: 13 }} />
              <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: row === 0 ? 104 : 126, height: 9, marginTop: 8 }} />
              <View style={{ flexDirection: 'row', gap: 5, marginTop: 12, overflow: 'hidden' }}>
                {Array.from({ length: row === 0 ? 7 : 22 }, (_, dot) => <View key={dot} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: isDarkMode ? '#414141' : '#E2E4E7' }} />)}
              </View>
            </View>
          ))}
        </View>
        <View style={cardStyle}>
          <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: 124, height: 18, marginBottom: 19 }} />
          <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: '93%', height: 12, marginBottom: 9 }} />
          <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: '72%', height: 12, marginBottom: 17 }} />
          <CycleTrendChartSkeleton theme={theme} isDarkMode={isDarkMode} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 13 }}>
            <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: 12, height: 8, borderRadius: 2 }} />
            <CycleSkeletonBlock isDarkMode={isDarkMode} style={{ width: 145, height: 7 }} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      <SectionCard
        title="Cycle history"
        tone="history"
        theme={theme}
        isDarkMode={isDarkMode}
        action={(
          <TouchableOpacity onPress={onSeeAll} accessibilityRole="button" accessibilityLabel="See all cycle history" style={{ minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 11, borderRadius: 20, backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)' }}>
            <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '700' }}>See all</Text>
            <Ionicons name="chevron-forward" size={14} color={theme.textPrimary} />
          </TouchableOpacity>
        )}
      >
        {cycles.length ? (
          <>
            {cycles[0]?.isCurrent && (() => {
              const current = cycles[0];
              const expectedLength = Number(cycleLength) || 28;
              return (
                <>
                  <TouchableOpacity onPress={onSeeAll} accessibilityRole="button" accessibilityLabel="Open current cycle" activeOpacity={0.85} style={{ paddingVertical: 9 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View>
                        <Text style={{ color: theme.textPrimary, fontSize: 15, fontWeight: '700' }}>Current cycle · {current.length} days</Text>
                        <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 4 }}>Started {formatDate(current.start)}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
                    </View>
                    <CycleDotTimeline cycle={current} expectedCycleLength={expectedLength} periodDuration={periodDuration} theme={theme} isDarkMode={isDarkMode} />
                  </TouchableOpacity>
                  {cycles.some((cycle) => !cycle.isCurrent) ? <View style={{ height: 1, backgroundColor: theme.divider, marginTop: 5 }} /> : null}
                </>
              );
            })()}
            {cycles.filter((cycle) => !cycle.isCurrent).slice(0, 2).map((cycle) => {
              const end = new Date(cycle.start.getFullYear(), cycle.start.getMonth(), cycle.start.getDate() + cycle.length - 1);
              return (
                <TouchableOpacity key={`${dateKey(cycle.start)}-${cycle.length}`} onPress={onSeeAll} activeOpacity={0.82} accessibilityRole="button" accessibilityLabel={`${cycle.length}-day cycle, ${formatDate(cycle.start)} to ${formatDate(end)}`} style={{ paddingVertical: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: theme.textPrimary, fontSize: 14, fontWeight: '700' }}>{cycle.length} days</Text>
                      <Text style={{ color: theme.textSecondary, fontSize: 11, marginTop: 2 }}>{formatDate(cycle.start)} – {formatDate(end)}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
                  </View>
                  <CycleDotTimeline cycle={cycle} expectedCycleLength={cycleLength} periodDuration={periodDuration} theme={theme} isDarkMode={isDarkMode} />
                </TouchableOpacity>
              );
            })}
          </>
        ) : (
          <View style={{ minHeight: 76, justifyContent: 'center', paddingVertical: 12 }}>
            <Text style={{ color: theme.textPrimary, fontSize: 14, lineHeight: 20, fontWeight: '600' }}>Your cycle history starts with your next period log.</Text>
            <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 5 }}>Your entries will appear here over time.</Text>
          </View>
        )}
      </SectionCard>

      <SectionCard title="Cycle trends" theme={theme} isDarkMode={isDarkMode}>
          <View>
            <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 19 }}>
              {trend?.description || (completeCycles.length === 1 ? 'One complete cycle logged. Your next period will add another point to your trend.' : 'Your pattern is just getting started. Log your next period to reveal your cycle trend.')}
            </Text>
          </View>
          <View onLayout={(event) => setChartWidth(Math.max(0, event.nativeEvent.layout.width - 50))} style={{ marginTop: 12 }}>
              {graph ? <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '700' }}>Cycle length</Text>
                  <Text style={{ color: theme.textMuted, fontSize: 10 }}>21–35 day range</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
                  <View style={{ width: 26, height: graph.height, justifyContent: 'space-between', paddingVertical: 1 }}>
                    {[115, 95, 75, 55, 35, 15].map((tick) => <Text key={tick} style={{ color: theme.textMuted, fontSize: 9, lineHeight: 12, textAlign: 'right' }}>{tick}</Text>)}
                  </View>
                  <View style={{ flex: 1, height: graph.height }}>
                    <Svg width={chartWidth} height={graph.height}>
                      <Rect x="0" y={graph.bandTop} width={chartWidth} height={Math.max(1, graph.bandBottom - graph.bandTop)} fill={trendAccent} opacity={isDarkMode ? 0.18 : 0.14} />
                      {[15, 35, 55, 75, 95, 115].map((tick) => <Line key={tick} x1="0" y1={graph.yFor(tick)} x2={chartWidth} y2={graph.yFor(tick)} stroke={guide} strokeWidth="1" opacity="0.65" />)}
                      {graph.values.length > 1 ? <Path d={graph.path} fill="none" stroke={trendAccent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> : null}
                      {graph.values.map((item, index) => (
                        <React.Fragment key={`${dateKey(item.start)}-${index}`}>
                          <SvgText x={graph.xFor(index)} y={graph.yFor(item.length) - 10} fill={theme.textPrimary} fontSize="10" fontWeight="700" textAnchor="middle">{item.length}</SvgText>
                          <Circle cx={graph.xFor(index)} cy={graph.yFor(item.length)} r="5" fill={trendAccent} stroke={isDarkMode ? '#1B2922' : '#EDF5EE'} strokeWidth="2.5" />
                        </React.Fragment>
                      ))}
                    </Svg>
                  </View>
                </View>
                {graph.values.length ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 7, marginLeft: 26 }}>
                {graph.values.map((item, index) => (
                  <Text key={`${dateKey(item.start)}-label-${index}`} style={{ color: theme.textMuted, fontSize: 10 }}>{formatDate(item.start)}</Text>
                ))}
                </View> : null}
                <Text style={{ color: theme.textMuted, fontSize: 9, textAlign: 'center', marginTop: 4 }}>{graph.values.length ? 'Cycle start date' : 'Your cycle trend will appear here as you log periods'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 9 }}>
                  <View style={{ width: 12, height: 8, borderRadius: 2, backgroundColor: trendAccent, opacity: 0.45 }} />
                  <Text style={{ color: theme.textMuted, fontSize: 10 }}>Typical range ({MIN_TYPICAL_CYCLE}–{MAX_TYPICAL_CYCLE} days)</Text>
                </View>
              </> : <View style={{ height: 156, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: 0, right: 0, top: 156 - ((MAX_TYPICAL_CYCLE - 15) / (115 - 15)) * 156, height: ((MAX_TYPICAL_CYCLE - MIN_TYPICAL_CYCLE) / (115 - 15)) * 156, borderRadius: 8, backgroundColor: isDarkMode ? 'rgba(169,217,184,0.14)' : 'rgba(56,107,83,0.1)' }} />
                <Text style={{ color: theme.textMuted, fontSize: 12, textAlign: 'center' }}>Log another period to see your cycle length trend.</Text>
              </View>}
          </View>
      </SectionCard>
    </View>
  );
}
