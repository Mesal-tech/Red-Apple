import React, { useState, useEffect, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Text,
  View,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Image,
  Alert,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getDailyCheckInDatesSafe, getHealthProfileSafe } from '../utils/storage';
import cycleService, { computeLocalFertilityPrediction } from '../services/cycleService';
import streakService from '../services/streakService';
import StreakModal from '../components/StreakModal';
import aiService from '../services/aiService';
import DailyCheckInFlow from '../components/DailyCheckInFlow';
import CycleParticleBlob from '../components/CycleParticleBlob';
import CycleHistoryTrends from '../components/CycleHistoryTrends';

function SummarySkeleton({ theme, isDarkMode, style }) {
  const opacity = useRef(new Animated.Value(0.42)).current;
  useEffect(() => {
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.82, duration: 750, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.42, duration: 750, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);
  return <Animated.View style={[{ height: 10, borderRadius: 6, backgroundColor: isDarkMode ? '#555555' : '#D9DDE2', opacity }, style]} />;
}

function OvulationCountdownValue({ value, theme, isDarkMode }) {
  const reveal = useRef(new Animated.Value(value ? 1 : 0)).current;
  const [showSkeleton, setShowSkeleton] = useState(!value);

  useEffect(() => {
    if (value) {
      Animated.timing(reveal, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setShowSkeleton(false);
      });
    } else {
      setShowSkeleton(true);
      reveal.setValue(0);
    }
  }, [value, reveal]);

  return (
    <View style={{ width: '100%', height: 52, marginTop: 3, alignItems: 'center', justifyContent: 'center' }}>
      {showSkeleton && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          }}
        >
          <SummarySkeleton
            theme={theme}
            isDarkMode={isDarkMode}
            style={{ width: 156, height: 42, borderRadius: 12 }}
          />
        </Animated.View>
      )}
      {value ? (
        <Animated.Text
          style={{
            color: theme.textPrimary,
            fontSize: 42,
            lineHeight: 52,
            fontWeight: '800',
            textAlign: 'center',
            opacity: reveal,
          }}
        >
          {value}
        </Animated.Text>
      ) : null}
    </View>
  );
}

function DoctorRedSummaryPost({ summary, status, theme, isDarkMode, onTalk, onRetry }) {
  const summarySections = String(summary || '').split(/\n\s*\n/).filter(Boolean).map((block, index) => {
    const cleanBlock = block.replace(/\*\*/g, '').trim();
    const match = cleanBlock.match(/^(Snapshot|Insight|Gentle tips)\s*:\s*([\s\S]*)$/i);
    return match
      ? { key: `${match[1]}-${index}`, title: match[1], body: match[2] }
      : { key: `text-${index}`, body: cleanBlock };
  });
  return (
    <View style={{ width: '100%', maxWidth: 700, alignSelf: 'center', flexDirection: 'row', paddingHorizontal: 4, marginTop: 8, marginBottom: 36 }}>
      <Image
        source={require('../../assets/dr_red_ai_icon.png')}
        accessibilityElementsHidden
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: isDarkMode ? '#252525' : '#ECEDEF', marginRight: 10 }}
        resizeMode="cover"
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
          <Text style={{ color: theme.textPrimary, fontSize: 14, fontWeight: '700' }}>Dr. Red</Text>
          <Ionicons name="checkmark-circle" size={12} color={theme.textMuted} style={{ marginLeft: 4 }} />
          <Text style={{ color: theme.textMuted, fontSize: 9, marginLeft: 7, letterSpacing: 1 }}>PERSONAL NOTE</Text>
        </View>
        {status === 'loading' ? (
          <View style={{ marginTop: 13, gap: 12 }}>
            <View style={{ gap: 7 }}>
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: 42, height: 7, marginBottom: 2 }} />
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: '94%', height: 9 }} />
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: '68%', height: 9 }} />
            </View>
            <View style={{ gap: 7 }}>
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: 46, height: 7, marginBottom: 2 }} />
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: '89%', height: 9 }} />
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: '61%', height: 9 }} />
            </View>
            <View style={{ gap: 7 }}>
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: 58, height: 7, marginBottom: 2 }} />
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: '92%', height: 9 }} />
              <SummarySkeleton theme={theme} isDarkMode={isDarkMode} style={{ width: '74%', height: 9 }} />
            </View>
          </View>
        ) : status === 'error' ? (
          <View style={{ marginTop: 7 }}>
            <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 19 }}>Dr. Red’s summary is unavailable right now.</Text>
            <TouchableOpacity onPress={onRetry} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 8 }}>
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={{ marginTop: 8, gap: 8 }}>
              {summarySections.map((section) => (
                <View key={section.key}>
                  {!!section.title && <Text style={{ color: theme.textMuted, fontSize: 9, lineHeight: 13, fontWeight: '700', letterSpacing: 1.1, marginBottom: 2 }}>{section.title.toUpperCase()}</Text>}
                  <Text style={{ color: theme.textPrimary, fontSize: 13, lineHeight: 19 }}>{section.body}</Text>
                </View>
              ))}
            </View>
            <View style={{ marginTop: 13 }}>
              <TouchableOpacity onPress={onTalk} accessibilityRole="button" accessibilityLabel="Talk with Dr. Red" activeOpacity={0.82} style={{ width: '100%', minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999, backgroundColor: isDarkMode ? '#F1F1F1' : colors.primary }}>
                <Text style={{ color: isDarkMode ? '#171717' : '#FFFFFF', fontSize: 14, fontWeight: '800' }}>Talk with Dr. Red</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

/**
 * Top Header matching the aesthetic reference:
 * Streak badge, cycle calendar button, and profile avatar.
 */
function AestheticTopHeader({
  onOpenProfile,
  onOpenCalendar,
  onOpenStreak,
  streakCount = 1,
  avatarUrl = null,
}) {
  const { isDarkMode, theme } = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 4, paddingBottom: 12 }}>
      <TouchableOpacity
        activeOpacity={0.8}
        style={{ height: 42, paddingHorizontal: 12, borderRadius: 22, backgroundColor: isDarkMode ? '#2B2B2B' : '#FFFFFF', borderWidth: 1, borderColor: isDarkMode ? '#363636' : 'rgba(229, 231, 235, 0.6)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
        onPress={onOpenStreak}
        accessibilityRole="button"
        accessibilityLabel={`Current streak: ${streakCount} days`}
      >
        <Ionicons name="flame" size={16} color={colors.primary} />
        <Text style={{ fontSize: 12, fontWeight: '900', color: theme.textPrimary, marginLeft: 6 }}>{streakCount}</Text>
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <TouchableOpacity onPress={onOpenCalendar} accessibilityRole="button" accessibilityLabel="Open cycle calendar" style={{ width: 34, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="calendar-outline" size={19} color={theme.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onOpenProfile} accessibilityRole="button" accessibilityLabel="Open profile" style={{ width: 38, height: 38, borderRadius: 22, backgroundColor: isDarkMode ? '#F2F2F2' : '#111111', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ) : (
            <Ionicons name="person" size={20} color={isDarkMode ? '#111111' : '#FFFFFF'} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function HomeScreen({
  navigation,
}) {
  const { user } = useAuth();
  const { isDarkMode, theme } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showDailyCheckIn, setShowDailyCheckIn] = useState(false);
  const [hasCheckedInToday, setHasCheckedInToday] = useState(false);
  const [isDailyCheckInStatusLoading, setIsDailyCheckInStatusLoading] = useState(true);
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [cycleSnapshot, setCycleSnapshot] = useState(null);
  const [aiHealthSummary, setAiHealthSummary] = useState('');
  const [aiHealthSummaryStatus, setAiHealthSummaryStatus] = useState('idle');
  const [aiHealthSummaryRetry, setAiHealthSummaryRetry] = useState(0);
  const requestedHealthSummaryKey = useRef('');
  const refreshCycleSnapshotRef = useRef(null);
  const hasLoadedCycleRef = useRef(false);
  const lastCycleFetchAtRef = useRef(0);
  const lastCyclePredictionInputKeyRef = useRef(null);
  const [selectedCycleDate, setSelectedCycleDate] = useState(() => new Date());
  const [isCycleLoading, setIsCycleLoading] = useState(true);
  const [isCyclePredictionUpdating, setIsCyclePredictionUpdating] = useState(false);
  const showCycleLoadingState = isCycleLoading || isCyclePredictionUpdating;
  const cycleSwipeResponder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 20 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) < 40) return;
      const dayOffset = gesture.dx < 0 ? 1 : -1;
      setSelectedCycleDate((current) => new Date(current.getFullYear(), current.getMonth(), current.getDate() + dayOffset));
    },
  })).current;

  // Streak state
  const [streakCount, setStreakCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const loadCycleSnapshot = async ({ showLoader = !hasLoadedCycleRef.current, force = false } = {}) => {
      if (!force && hasLoadedCycleRef.current && Date.now() - lastCycleFetchAtRef.current < 60000) {
        return;
      }
      if (!cancelled && showLoader) setIsCycleLoading(true);
      try {
        const [storedProfile, history, dailyCheckInDates] = await Promise.all([
          getHealthProfileSafe(),
          cycleService.getCycleHistory(),
          getDailyCheckInDatesSafe(),
        ]);
        const statusDate = new Date();
        const localToday = `${statusDate.getFullYear()}-${String(statusDate.getMonth() + 1).padStart(2, '0')}-${String(statusDate.getDate()).padStart(2, '0')}`;
        const checkedInToday = dailyCheckInDates.includes(localToday) || (history?.logs || []).some((entry) => {
          const entryDate = String(entry?.date || entry?.logged_at || entry?.created_at || '').slice(0, 10);
          return entryDate === localToday && (entry?.isDailyCheckIn === true || String(entry?.notes || '').includes('[DAILY_CHECK_IN]'));
        });
        if (!cancelled) {
          setHasCheckedInToday(checkedInToday);
          setIsDailyCheckInStatusLoading(false);
        }
        const fallbackProfile = {
          cycleLength: Number(storedProfile?.cycleLength || user?.health_profile?.cycleLength || 28),
          periodDuration: Number(storedProfile?.periodDuration || user?.health_profile?.periodDuration || 5),
          lastPeriodDate: storedProfile?.lastPeriodDate || user?.health_profile?.lastPeriodDate || null,
        };
        const profile = cycleService.getPersonalizedCycleProfile(history?.logs || [], fallbackProfile);
        if (!profile?.lastPeriodDate) {
          hasLoadedCycleRef.current = true;
          lastCycleFetchAtRef.current = Date.now();
          lastCyclePredictionInputKeyRef.current = null;
          if (!cancelled) {
            setCycleSnapshot(null);
            setIsCyclePredictionUpdating(false);
            setIsCycleLoading(false);
          }
          return;
        }
        const periodDateKeys = (history?.logs || [])
          .filter((entry) => entry?.isPeriodDay || (entry?.flow && !['none', 'no', 'false'].includes(String(entry.flow).toLowerCase())))
          .map((entry) => String(entry.date || entry.startDate || '').slice(0, 10))
          .filter(Boolean);
        const predictionInputKey = JSON.stringify({
          lastPeriodDate: profile.lastPeriodDate,
          cycleLength: profile.cycleLength,
          periodDuration: profile.periodDuration,
          periodDateKeys,
        });
        const shouldShowPredictionLoader = predictionInputKey !== lastCyclePredictionInputKeyRef.current;
        if (!cancelled) setIsCyclePredictionUpdating(shouldShowPredictionLoader);
        let prediction = computeLocalFertilityPrediction(
          profile.lastPeriodDate,
          profile.periodDuration,
          profile.cycleLength
        );
        if (typeof cycleService?.getFertilityPrediction === 'function') {
          try {
            prediction = await cycleService.getFertilityPrediction({
              cycleLength: profile.cycleLength,
              periodDuration: profile.periodDuration,
              lastPeriodDate: profile.lastPeriodDate,
            }) || prediction;
          } catch (_) { }
        }
        if (!cancelled) {
          hasLoadedCycleRef.current = true;
          lastCycleFetchAtRef.current = Date.now();
          lastCyclePredictionInputKeyRef.current = predictionInputKey;
          setCycleSnapshot({
            ...prediction,
            periodDateKeys,
            cycleLogs: history?.logs || [],
            lastPeriodDate: profile.lastPeriodDate,
            cycleLength: profile.cycleLength,
            periodDuration: profile.periodDuration,
          });
          setIsCyclePredictionUpdating(false);
          setIsCycleLoading(false);
        }
      } catch (_) {
        if (!cancelled) {
          setIsDailyCheckInStatusLoading(false);
          setCycleSnapshot(null);
          setIsCyclePredictionUpdating(false);
          setIsCycleLoading(false);
        }
      }
    };
    refreshCycleSnapshotRef.current = loadCycleSnapshot;
    loadCycleSnapshot({ showLoader: true, force: true });
    const unsubscribe = navigation?.addListener?.('focus', () => {
      loadCycleSnapshot({ showLoader: false, force: true });
    });
    return () => {
      cancelled = true;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.id, navigation]);

  useEffect(() => {
    if (!cycleSnapshot || isCycleLoading) return;

    const allLogs = (cycleSnapshot.cycleLogs || [])
      .slice()
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
      .slice(-60);
    const recentLogs = allLogs.slice(-30)
      .map((entry) => ({
        date: String(entry.date || entry.logged_at || '').slice(0, 10),
        feeling: entry.feeling || undefined,
        symptoms: Array.isArray(entry.symptoms) ? entry.symptoms.slice(0, 8) : [],
        isPeriodDay: entry.isPeriodDay === true,
        flowIntensity: entry.isPeriodDay ? entry.flowIntensity : undefined,
      }));
    const periodDateKeys = [...new Set([
      ...(cycleSnapshot.periodDateKeys || []),
      ...allLogs.filter((entry) => entry.isPeriodDay === true).map((entry) => String(entry.date || '').slice(0, 10)),
    ])].filter(Boolean).sort();
    const cycleStarts = periodDateKeys.filter((date, index) => {
      if (index === 0) return true;
      const currentDate = Date.parse(`${date}T00:00:00Z`);
      const previousDate = Date.parse(`${periodDateKeys[index - 1]}T00:00:00Z`);
      return Math.round((currentDate - previousDate) / 86400000) > 1;
    });
    const completedCycleLengths = cycleStarts.slice(1).map((date, index) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${cycleStarts[index]}T00:00:00Z`)) / 86400000)).filter((days) => days > 0 && days <= 120).slice(-6);
    const symptomCounts = new Map();
    allLogs.forEach((entry) => (Array.isArray(entry.symptoms) ? entry.symptoms : []).forEach((symptom) => {
      const label = String(symptom).replace(/\s*\(intensity\s+\d+\/10\)/i, '').trim();
      if (label) symptomCounts.set(label, (symptomCounts.get(label) || 0) + 1);
    }));
    const recurringSymptoms = [...symptomCounts.entries()].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([symptom, entries]) => ({ symptom, entries }));
    const healthContext = {
      cycle: {
        currentCycleDay: cycleSnapshot.currentCycleDay || null,
        currentPhase: cycleSnapshot.currentPhase || null,
        cycleLength: cycleSnapshot.cycleLength || null,
        periodDuration: cycleSnapshot.periodDuration || null,
        lastPeriodDate: cycleSnapshot.lastPeriodDate || null,
        nextPeriodStartDate: cycleSnapshot.nextPeriodStartDate || null,
        estimatedOvulationDate: cycleSnapshot.estimatedOvulationDate || null,
        chanceOfGettingPregnant: cycleSnapshot.chanceOfGettingPregnant || null,
      },
      completedCycleLengthsDays: completedCycleLengths,
      recurringLoggedSymptoms: recurringSymptoms,
      recentCycleAndCheckInLogs: recentLogs,
    };
    const requestKey = JSON.stringify({ version: 2, userId: user?.id || user?.user_id, healthContext });
    if (requestedHealthSummaryKey.current === requestKey) return;
    requestedHealthSummaryKey.current = requestKey;
    setAiHealthSummary('');
    setAiHealthSummaryStatus('loading');

    aiService.chatWithAgent(
      'Write a calm, personalized Dr. Red health note for a minimalist home feed. Keep it between 60 and 90 words. Use only facts supported by the health context. Format as exactly three short sections separated by a blank line, with these exact labels: “Cycle:”, “Pattern:”, and “Try today:”. Cycle: one concise sentence with the current cycle timing and any relevant logged symptoms. Pattern: one concise, data-supported insight; if history is limited, say that in one short sentence. Try today: exactly two practical, low-risk tips as brief bullet points on separate lines. If no symptom is logged, do not imply the user has one; offer broadly useful tips without calling them personalized. Do not diagnose, infer pregnancy, invent data, or present predictions as certainties. Use a warm, steady, non-alarmist tone. Return only the post text, with no greeting or extra headings.',
      [],
      healthContext
    ).then((result) => {
      if (requestedHealthSummaryKey.current !== requestKey) return;
      const reply = String(result?.reply || '').trim();
      if (!reply) throw new Error('The AI returned an empty summary.');
      setAiHealthSummary(reply);
      setAiHealthSummaryStatus('ready');
    }).catch(() => {
      if (requestedHealthSummaryKey.current !== requestKey) return;
      setAiHealthSummaryStatus('error');
    });
  }, [cycleSnapshot, isCycleLoading, user?.id, user?.user_id, aiHealthSummaryRetry]);

  useEffect(() => {
    if (typeof streakService?.getStreakData === 'function') {
      streakService
        .getStreakData()
        .then((data) => {
          if (data?.appStreak != null) {
            setStreakCount(data.appStreak);
          }
        })
        .catch(() => { });
    }
  }, [isRefreshing]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshCycleSnapshotRef.current?.({ showLoader: false, force: true });
    } catch (e) {
      console.warn('Error refreshing HomeScreen:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const today = new Date();
  const selectedCycleSnapshot = cycleSnapshot?.lastPeriodDate
    ? computeLocalFertilityPrediction(cycleSnapshot.lastPeriodDate, cycleSnapshot.periodDuration, cycleSnapshot.cycleLength, selectedCycleDate)
    : cycleSnapshot;
  const weekStart = new Date(selectedCycleDate.getFullYear(), selectedCycleDate.getMonth(), selectedCycleDate.getDate() - selectedCycleDate.getDay());
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index);
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return { date, dateKey, isToday: date.toDateString() === today.toDateString(), isSelected: date.toDateString() === selectedCycleDate.toDateString() };
  });
  const ovulationDateParts = selectedCycleSnapshot?.estimatedOvulationDate?.split('T')?.[0]?.split('-').map(Number);
  const ovulationDate = ovulationDateParts?.length === 3
    ? new Date(ovulationDateParts[0], ovulationDateParts[1] - 1, ovulationDateParts[2])
    : null;
  const selectedDayAtMidnight = new Date(selectedCycleDate.getFullYear(), selectedCycleDate.getMonth(), selectedCycleDate.getDate());
  const ovulationDaysAway = ovulationDate
    ? Math.round((ovulationDate.getTime() - selectedDayAtMidnight.getTime()) / (24 * 60 * 60 * 1000))
    : null;
  const ovulationCountdown = ovulationDaysAway == null
    ? null
    : ovulationDaysAway === 0
      ? 'Today'
      : ovulationDaysAway > 0
        ? `${ovulationDaysAway} ${ovulationDaysAway === 1 ? 'day' : 'days'}`
        : 'Estimate passed';
  const ovulationTitle = ovulationDaysAway != null && ovulationDaysAway < 0 ? 'Ovulation estimate' : 'Ovulation in';
  const chanceLabel = selectedCycleSnapshot?.chanceOfGettingPregnant === 'Peak'
    ? 'Peak chance of getting pregnant'
    : selectedCycleSnapshot?.chanceOfGettingPregnant === 'High'
      ? 'Higher chances of getting pregnant'
      : 'Low chances of getting pregnant';

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.background }}
      edges={['top', 'left', 'right']}
    >
      <StatusBar barStyle={theme.statusBar} backgroundColor="transparent" translucent={true} />

      <AestheticTopHeader
        onOpenProfile={() => navigation?.navigate('Profile')}
        onOpenCalendar={() => navigation?.navigate('CycleCalendar')}
        onOpenStreak={() => setShowStreakModal(true)}
        streakCount={streakCount}
        avatarUrl={user?.avatar_url || user?.health_profile?.avatarUrl || user?.photo_url || user?.profile_image_url || user?.profile_picture_url || user?.profile_picture || null}
      />

      <ScrollView
        className="flex-1 px-5"
        contentContainerStyle={{ width: '100%', alignItems: 'stretch', paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.textPrimary}
            colors={[theme.textPrimary]}
            progressBackgroundColor={theme.card}
          />
        }
      >
        <View {...cycleSwipeResponder.panHandlers} accessibilityHint="Swipe left or right to change the selected cycle date" style={{ width: '100%', maxWidth: 700, alignSelf: 'center', marginTop: 14, marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, marginTop: 2 }}>
            {weekDates.map(({ date, dateKey, isToday, isSelected }) => {
              const hasPeriodLog = cycleSnapshot?.periodDateKeys?.includes(dateKey);
              return (
                <View key={dateKey} style={{ minWidth: 36, alignItems: 'center', gap: 5 }}>
                  <Text style={{ color: isSelected ? theme.textPrimary : theme.textMuted, fontSize: 10, fontWeight: isSelected ? '800' : '500', letterSpacing: 0.3 }}>
                    {isToday ? 'TODAY' : date.toLocaleDateString('en', { weekday: 'short' }).slice(0, 1).toUpperCase()}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedCycleDate(date)} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel={`${isToday ? 'Today, ' : ''}${date.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}`} accessibilityState={{ selected: isSelected }} style={{ width: 36, height: 36, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: isSelected ? theme.textPrimary : 'transparent' }}>
                    <Text style={{ color: isSelected ? theme.background : theme.textPrimary, fontSize: 14, fontWeight: isSelected ? '800' : '500' }}>{date.getDate()}</Text>
                  </TouchableOpacity>
                  {hasPeriodLog ? <Ionicons name="water" size={10} color={colors.primary} /> : <View style={{ height: 10 }} />}
                </View>
              );
            })}
          </View>

          <View style={{ alignItems: 'center', marginTop: 34, paddingHorizontal: 12 }}>
            <Text style={{ color: theme.textPrimary, fontSize: 17, fontWeight: '600', textAlign: 'center' }}>
              {showCycleLoadingState ? 'Cycle forecast' : selectedCycleSnapshot ? ovulationTitle : 'Your cycle'}
            </Text>
            {showCycleLoadingState ? (
              <View style={{ alignItems: 'center', marginTop: 3 }}>
                <CycleParticleBlob color={isDarkMode ? '#E5E5E5' : colors.primary} />
                <Text
                  pointerEvents="none"
                  style={{ marginTop: 7, color: theme.textSecondary, fontSize: 13, lineHeight: 18, textAlign: 'center' }}
                >
                  Loading your cycle details…
                </Text>
              </View>
            ) : selectedCycleSnapshot ? (
              <OvulationCountdownValue
                value={ovulationCountdown}
                theme={theme}
                isDarkMode={isDarkMode}
              />
            ) : (
              <View style={{ height: 52, marginTop: 3 }} />
            )}
            {!showCycleLoadingState && selectedCycleSnapshot ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 25, height: 20, gap: 5 }}>
                  <Text style={{ color: theme.textPrimary, fontSize: 15, lineHeight: 20, textAlign: 'center' }}>{chanceLabel}</Text>
                  <Ionicons name="information-circle-outline" size={17} color={theme.textMuted} />
                </View>
                <Text style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 16, height: 16, textAlign: 'center', marginTop: 8 }}>
                  Cycle day {selectedCycleSnapshot.currentCycleDay || '—'} · {(selectedCycleSnapshot.currentPhase || 'cycle').replace(/^./, (letter) => letter.toUpperCase())}
                </Text>
              </>
            ) : !showCycleLoadingState ? (
              <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 12 }}>
                Log your last period to see a personalized estimate.
              </Text>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 30 }}>
            {[
              { label: 'Log period', icon: 'water-outline', onPress: () => navigation?.navigate('CycleCalendar'), brand: true },
              { label: 'Symptoms', icon: 'add', onPress: () => navigation?.navigate('CycleCalendar') },
              { label: 'Details', icon: 'person-outline', onPress: () => navigation?.navigate('Profile') },
            ].map((action) => (
              <TouchableOpacity key={action.label} onPress={action.onPress} accessibilityRole="button" accessibilityLabel={action.label} style={{ alignItems: 'center', minWidth: 84 }}>
                <View style={{ width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: action.brand ? colors.primary : theme.card, borderWidth: action.brand ? 0 : 1, borderColor: theme.cardBorder }}>
                  <Ionicons name={action.icon} size={24} color={action.brand ? '#FFFFFF' : theme.textPrimary} />
                </View>
                <Text style={{ color: theme.textPrimary, fontSize: 13, marginTop: 8 }}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {(isCycleLoading || cycleSnapshot) && (
          <DoctorRedSummaryPost
            summary={aiHealthSummary}
            status={isCycleLoading ? 'loading' : aiHealthSummaryStatus}
            theme={theme}
            isDarkMode={isDarkMode}
            onRetry={() => {
              requestedHealthSummaryKey.current = '';
              setAiHealthSummaryRetry((value) => value + 1);
            }}
            onTalk={() => navigation?.navigate('AICompanion', {
              startVoice: true,
              timestamp: Date.now(),
            })}
          />
        )}
        {!hasCheckedInToday && !isDailyCheckInStatusLoading && <>
          <View style={{ width: '100%', alignSelf: 'center', maxWidth: 700, minHeight: 430, alignItems: 'center', justifyContent: 'center', paddingVertical: 38, paddingHorizontal: 16, marginBottom: 12, backgroundColor: isDarkMode ? '#1B1B1B' : theme.card, borderRadius: 30, borderWidth: isDarkMode ? 0 : 1, borderColor: theme.cardBorder }}>
            <Image source={require('../../assets/daily_checkin_illustration.png')} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: Math.min(windowWidth * 0.48, 210), height: Math.min(windowWidth * 0.48, 210), marginBottom: 12 }} />
            <Text style={{ color: theme.textPrimary, fontSize: 29, lineHeight: 38, fontWeight: '400', textAlign: 'center', letterSpacing: -0.5 }}>{greeting}</Text>
            <TouchableOpacity onPress={() => setShowDailyCheckIn(true)} accessibilityRole="button" accessibilityLabel="Begin your daily check-in" activeOpacity={0.86} style={{ minHeight: 54, minWidth: 236, paddingHorizontal: 28, borderRadius: 30, backgroundColor: isDarkMode ? '#F5F5F5' : colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 76 }}>
              <Text style={{ color: isDarkMode ? '#171717' : '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Begin Your Check-In</Text>
            </TouchableOpacity>
          </View>
        </>}
        {(isCycleLoading || cycleSnapshot) && (
          <CycleHistoryTrends
            loading={isCycleLoading}
            logs={cycleSnapshot?.cycleLogs || []}
            lastPeriodDate={cycleSnapshot?.lastPeriodDate}
            currentCycleDay={cycleSnapshot?.currentCycleDay}
            cycleLength={cycleSnapshot?.cycleLength}
            periodDuration={cycleSnapshot?.periodDuration}
            theme={theme}
            isDarkMode={isDarkMode}
            onSeeAll={() => navigation?.navigate('CycleCalendar')}
          />
        )}
      </ScrollView>

      {/* Reusable Streak Breakdown & Education Modal */}
      <StreakModal
        visible={showStreakModal}
        onClose={() => setShowStreakModal(false)}
        initialStreakData={{ appStreak: streakCount }}
      />



      <DailyCheckInFlow
        visible={showDailyCheckIn}
        onClose={() => setShowDailyCheckIn(false)}
        onComplete={(data) => {
          setHasCheckedInToday(true);
          setStreakCount(data?.appStreak || 1);
          refreshCycleSnapshotRef.current?.({ showLoader: false, force: true });
        }}
      />

    </SafeAreaView>
  );
}
