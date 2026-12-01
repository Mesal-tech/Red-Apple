import React, { useState, useEffect, useRef } from 'react';
import {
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
import Svg, { Path, Circle, Polygon, Rect } from 'react-native-svg';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { getHealthProfileSafe } from '../utils/storage';
import cycleService, { computeLocalFertilityPrediction } from '../services/cycleService';
import streakService from '../services/streakService';
import partnerService from '../services/partnerService';
import AppBottomSheet from '../components/AppBottomSheet';
import StreakModal from '../components/StreakModal';
import PartnerSyncModal from '../components/PartnerSyncModal';
import EducationArticleModals from '../components/EducationArticleModals';
import { getUserBookings } from '../services/telemedicineService';
import notificationService from '../services/notificationService';
import DailyCheckInFlow from '../components/DailyCheckInFlow';

/**
 * Curated Clinical Articles for Cycle & Period Insights
 */
const CYCLE_ARTICLES_DATA = [
  {
    id: 'art_perimenopause',
    title: 'Perimenopause periods',
    category: 'CYCLE SHIFTS',
    readTime: '6 min read',
    author: 'Clinical Review Board • Hormone Health',
    summary: 'How shifting hormone levels affect cycle length, flow patterns, and period timing during perimenopause.',
    bullets: [
      'Understand new cycle shifts and estrogen fluctuations.',
      'Rethink period products for variable flow (menstrual cups, heavy pads).',
      'Know when to consult an OB-GYN for unexpected bleeding.',
    ],
    fullContent: `Perimenopause is the natural transitional phase leading up to menopause. During this time, estrogen and progesterone levels fluctuate unpredictably, leading to noticeable changes in your menstrual rhythm.\n\nKey Cycle Shifts:\n1. Irregular Cycle Length: Your period may arrive weeks early or significantly late.\n2. Flow Variations: Periods can range from very light spotting to unusually heavy flow.\n3. Skipped Cycles: Anovulatory cycles (cycles where no egg is released) become frequent.\n\nWhen to Seek Specialist Care:\n- Bleeding that lasts more than 7 consecutive days.\n- Needing to change pads or tampons every hour for multiple hours.\n- Spotting after intercourse or between regular periods.`,
    thumbnail: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'art_late_period',
    title: 'What counts as a late period?',
    category: 'PERIOD CLARITY',
    readTime: '7 min read',
    author: 'Dr. Mesal Okubor • Senior OB-GYN',
    bgColor: '#EDE6F5',
    borderColor: '#DDD6FE',
    summary: 'Clinical definitions of late vs delayed periods and the top physical and emotional causes.',
    bullets: [
      'A period is clinically late when it is 5 or more days past expected start.',
      'Cycles between 21 and 35 days are considered medically normal.',
      'Acute stress, rapid travel across time zones, and illness can delay ovulation.',
    ],
    fullContent: `In clinical gynecology, a menstrual cycle typically ranges from 21 to 35 days.\n\nA period is considered "late" if it has not started within 5 days of your projected date. If 6 weeks or more elapse without bleeding, it is medically classified as a missed period (amenorrhea).\n\nPrimary Triggers for Period Delay:\n1. Delayed Ovulation: If ovulation occurred later than usual due to illness or acute stress, your luteal phase shifts accordingly.\n2. Hormonal Fluctuations: Thyroid irregularities, PCOS, or hyperprolactinemia can interrupt ovulation.\n3. Pregnancy: A home urine hCG test is recommended if you are sexually active and your period is 5+ days late.\n4. Significant Weight or Exercise Shifts: Sudden intense athletic training or severe caloric restriction can suppress hypothalamic signals.`,
    thumbnail: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'art_cramps_no_period',
    title: 'Cramps but no period? This could ...',
    category: 'SYMPTOM ANALYSIS',
    readTime: '5 min read',
    author: 'Obstetrics & Gynecology Editorial Team',
    bgColor: '#EDE6F5',
    borderColor: '#DDD6FE',
    summary: 'Why pelvic cramping occurs even when bleeding has not yet arrived.',
    bullets: [
      'Prostaglandin surges can trigger uterine contractions 24–48 hours before bleeding starts.',
      'Implantation cramping can occur 6–12 days post-conception.',
      'Gastrointestinal shifts like trapped gas or IBS often mimic period cramps.',
    ],
    fullContent: `Experiencing lower abdominal cramping without bleeding is very common and usually points to one of several physiological events:\n\n1. Upcoming Menstruation: Uterine muscle contractions are stimulated by local prostaglandins up to 48 hours before the first flow appears.\n2. Anovulatory Cycle: If ovulation did not occur, estrogen builds the uterine lining without progesterone stabilization, causing cramp-like sensations.\n3. Early Pregnancy Implantation: Mild uterine cramping often occurs as the fertilized blastocyst implants into the endometrium.\n4. Ovulation Pain (Mittelschmerz): Sharp or dull pelvic twinges mid-cycle when the ovarian follicle ruptures.\n5. Pelvic or Digestive Causes: Constipation, bowel spasms, or ovarian cysts can refer pain to the lower pelvic area.`,
    thumbnail: 'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'art_remedies',
    title: '5 late period "remedies" to know',
    category: 'WELLNESS & NUTRITION',
    readTime: '11 min read',
    author: 'Maya Lin • Holistic Women\'s Health',
    bgColor: '#EDE6F5',
    borderColor: '#DDD6FE',
    summary: 'Evidence-based holistic methods to support hormonal balance and encourage natural cycle regulation.',
    bullets: [
      'Warm baths and gentle heat therapy relax pelvic muscles and reduce cortisol.',
      'Herbal infusions like ginger and chamomile soothe uterine tension.',
      'Nutritional balance with vitamin C, magnesium, and hydration stabilizes hormones.',
    ],
    fullContent: `While no miracle herb instantly induces menstruation, supporting your nervous and endocrine system helps restore regular rhythm:\n\n1. Cortisol Reduction: High cortisol directly suppresses GnRH and luteinizing hormone. Gentle restorative yoga, breathwork, and deep sleep help signal safety to your ovaries.\n2. Warm Compresses & Heat: Applying a warm heating pad to the lower abdomen encourages healthy pelvic blood circulation.\n3. Magnesium & Electrolytes: Magnesium glycinate reduces smooth muscle spasms and supports nervous system balance.\n4. Hydration & Anti-Inflammatory Nutrition: Dark leafy greens, warm ginger teas, and citrus foods support liver clearance of metabolized estrogen.`,
    thumbnail: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'art_stress_cycles',
    title: 'How stress delays ovulation & cycle',
    category: 'HORMONAL HEALTH',
    readTime: '4 min read',
    author: 'Reproductive Endocrinology Advisory',
    bgColor: '#EDE6F5',
    borderColor: '#DDD6FE',
    summary: 'The hypothalamic-pituitary-ovarian axis and how cortisol temporarily halts ovulation.',
    bullets: [
      'Cortisol inhibits GnRH release from the hypothalamus.',
      'Ovulation pauses until the sympathetic nervous system settles.',
      'Restorative sleep and electrolyte hydration accelerate hormonal reset.',
    ],
    fullContent: `The reproductive system is tightly linked to your body’s stress response via the Hypothalamic-Pituitary-Adrenal (HPA) axis.\n\nWhen you undergo severe emotional, mental, or physical strain (such as intense sickness, jetlag, or major life changes), your adrenal glands produce elevated cortisol and adrenaline. The brain perceives stress as an unsafe environment for pregnancy, signaling the ovaries to delay or suspend follicular maturation.\n\nOnce the stressful event passes, the hypothalamus resumes pulsing GnRH, and ovulation proceeds normally.`,
    thumbnail: 'https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=800&q=80',
  },
];

function NotificationEmptyIllustration({ theme, isDarkMode }) {
  return (
    <View style={{ width: 176, height: 142, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ position: 'absolute', width: 128, height: 128, borderRadius: 64, backgroundColor: isDarkMode ? '#271B21' : '#FFF0F1', top: 5 }} />
      <View style={{ position: 'absolute', width: 110, height: 78, borderRadius: 18, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.cardBorder, left: 20, top: 34, padding: 12, justifyContent: 'flex-end' }}>
        <View style={{ width: 56, height: 5, borderRadius: 4, backgroundColor: isDarkMode ? '#444444' : '#E4E7EC', marginBottom: 7 }} />
        <View style={{ width: 78, height: 5, borderRadius: 4, backgroundColor: isDarkMode ? '#383838' : '#EEF0F3' }} />
      </View>
      <View style={{ width: 58, height: 58, borderRadius: 20, backgroundColor: isDarkMode ? '#3B2024' : '#FFE2E3', borderWidth: 4, borderColor: theme.modalBg, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }], marginTop: 4 }}>
        <Ionicons name="notifications-outline" size={29} color={colors.primary} />
      </View>
      <View style={{ position: 'absolute', right: 12, top: 18, width: 30, height: 30, borderRadius: 15, backgroundColor: isDarkMode ? '#202020' : '#FFFFFF', borderWidth: 1, borderColor: theme.cardBorder, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="checkmark" size={16} color={colors.primary} />
      </View>
      <View style={{ position: 'absolute', left: 17, bottom: 20, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} />
    </View>
  );
}

function HomeContentRail({ wide, children, style }) {
  const { width } = useWindowDimensions();
  return (
    <View style={[{
      width: '100%',
      flexDirection: wide ? 'row' : 'column',
      flexWrap: wide && width < 1200 ? 'wrap' : 'nowrap',
      alignItems: 'stretch',
      gap: wide ? 14 : 0,
    }, style]}>
      {children}
    </View>
  );
}

/**
 * Top Header matching the aesthetic reference:
 * Circular profile avatar, user name & age, streak badge and Bell button with unread count.
 */
function AestheticTopHeader({
  onOpenProfile,
  onOpenNotifications,
  onOpenCalendar,
  onOpenStreak,
  streakCount = 1,
  unreadNotificationsCount = 0,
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
        <TouchableOpacity onPress={onOpenNotifications} accessibilityRole="button" accessibilityLabel={`Notifications${unreadNotificationsCount ? `, ${unreadNotificationsCount} unread` : ''}`} style={{ width: 34, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications-outline" size={19} color={theme.textPrimary} />
          {unreadNotificationsCount > 0 && <View style={{ position: 'absolute', top: 5, right: 5, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }} />}
        </TouchableOpacity>
        <TouchableOpacity onPress={onOpenProfile} accessibilityRole="button" accessibilityLabel="Open profile" style={{ width: 42, height: 42, borderRadius: 22, backgroundColor: isDarkMode ? '#F2F2F2' : '#111111', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="person" size={20} color={isDarkMode ? '#111111' : '#FFFFFF'} />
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
  let showToastSuccess = null;
  try {
    const toast = useToast();
    showToastSuccess = toast?.showSuccess;
  } catch (e) { }

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showDailyCheckIn, setShowDailyCheckIn] = useState(false);
  const [hasCheckedInToday, setHasCheckedInToday] = useState(false);
  const [isDailyCheckInStatusLoading, setIsDailyCheckInStatusLoading] = useState(true);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [showPartnerModal, setShowPartnerModal] = useState(false);
  const [partnerStatus, setPartnerStatus] = useState(null);
  const [isPartnerCardDismissed, setIsPartnerCardDismissed] = useState(false);
  const [cycleSnapshot, setCycleSnapshot] = useState(null);
  const [selectedCycleDate, setSelectedCycleDate] = useState(() => new Date());
  const [isCycleLoading, setIsCycleLoading] = useState(true);
  const cycleSwipeResponder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 20 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) < 40) return;
      const dayOffset = gesture.dx < 0 ? 1 : -1;
      setSelectedCycleDate((current) => new Date(current.getFullYear(), current.getMonth(), current.getDate() + dayOffset));
    },
  })).current;
  const isWideHome = windowWidth >= 820;
  const homeCardWidth = isWideHome
    ? (windowWidth >= 1200 ? '31.5%' : '48%')
    : '100%';
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [notificationsList, setNotificationsList] = useState([]);

  // Educational insights state (matching Learn page pattern)
  const [selectedEduArticle, setSelectedEduArticle] = useState(null);
  const [isFullReadingMode, setIsFullReadingMode] = useState(false);

  const handleOpenEduArticle = (item) => {
    setSelectedEduArticle({
      title: item.title,
      category: item.category,
      readTime: item.readTime,
      author: item.author || 'Clinical Review Board • Women\'s Health',
      summary: item.summary,
      bulletPoints: item.bullets || [],
      fullText: item.fullContent || item.summary,
      thumbnail: item.thumbnail,
    });
    setIsFullReadingMode(false);
  };

  // Streak state
  const [streakCount, setStreakCount] = useState(0);

  // Partner Sync state
  const reloadPartnerStatus = async () => {
    try {
      const status = await partnerService.getPartnerStatus();
      if (status) {
        setPartnerStatus(status);
      }
    } catch (e) { }
  };

  useEffect(() => {
    reloadPartnerStatus();
  }, [user?.id, isRefreshing]);

  useEffect(() => {
    let cancelled = false;
    const loadCycleSnapshot = async () => {
      if (!cancelled) setIsCycleLoading(true);
      try {
        const [storedProfile, history] = await Promise.all([
          getHealthProfileSafe(),
          cycleService.getCycleHistory(),
        ]);
        const statusDate = new Date();
        const localToday = `${statusDate.getFullYear()}-${String(statusDate.getMonth() + 1).padStart(2, '0')}-${String(statusDate.getDate()).padStart(2, '0')}`;
        const checkedInToday = (history?.logs || []).some((entry) => {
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
          if (!cancelled) {
            setCycleSnapshot(null);
            setIsCycleLoading(false);
          }
          return;
        }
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
        const periodDateKeys = (history?.logs || [])
          .filter((entry) => entry?.isPeriodDay || (entry?.flow && !['none', 'no', 'false'].includes(String(entry.flow).toLowerCase())))
          .map((entry) => String(entry.date || entry.startDate || '').slice(0, 10))
          .filter(Boolean);
        if (!cancelled) {
          setCycleSnapshot({
            ...prediction,
            periodDateKeys,
            lastPeriodDate: profile.lastPeriodDate,
            cycleLength: profile.cycleLength,
            periodDuration: profile.periodDuration,
          });
          setIsCycleLoading(false);
        }
      } catch (_) {
        if (!cancelled) {
          setIsDailyCheckInStatusLoading(false);
          setCycleSnapshot(null);
          setIsCycleLoading(false);
        }
      }
    };
    loadCycleSnapshot();
    const unsubscribe = navigation?.addListener?.('focus', loadCycleSnapshot);
    return () => {
      cancelled = true;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.id, navigation]);

  const handleDismissPartnerCard = async () => {
    setIsPartnerCardDismissed(true);
    await partnerService.dismissPartnerCard(true);
    showToastSuccess && showToastSuccess('Partner card hidden');
  };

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

  const reloadNotifications = async () => {
    try {
      if (typeof notificationService?.getInAppNotifications === 'function') {
        const items = await notificationService.getInAppNotifications();
        if (Array.isArray(items)) {
          setNotificationsList(items);
          const unread = items.filter((n) => !n.isRead).length;
          setUnreadNotificationsCount(unread);
        }
      }
    } catch (e) {
      console.warn('[HomeScreen] Reload notifications error:', e);
    }
  };

  useEffect(() => {
    reloadNotifications();
    let unsub;
    if (typeof notificationService?.subscribe === 'function') {
      unsub = notificationService.subscribe((items) => {
        if (Array.isArray(items)) {
          setNotificationsList(items);
          setUnreadNotificationsCount(items.filter((n) => !n.isRead).length);
        } else {
          reloadNotifications();
        }
      });
    }
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await reloadNotifications();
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

      {/* Top Header */}
      <AestheticTopHeader
        onOpenProfile={() => navigation?.navigate('Profile')}
        onOpenNotifications={() => setShowNotificationsModal(true)}
        onOpenCalendar={() => navigation?.navigate('CycleCalendar')}
        onOpenStreak={() => setShowStreakModal(true)}
        streakCount={streakCount}
        unreadNotificationsCount={unreadNotificationsCount}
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
                {selectedCycleSnapshot ? ovulationTitle : isCycleLoading ? 'Cycle forecast' : 'Your cycle'}
              </Text>
              <Text style={{ color: theme.textPrimary, fontSize: selectedCycleSnapshot ? 42 : 28, lineHeight: selectedCycleSnapshot ? 52 : 36, fontWeight: '800', textAlign: 'center', marginTop: 3 }}>
                {selectedCycleSnapshot ? (ovulationCountdown || '—') : isCycleLoading ? 'Updating…' : 'Add your details'}
              </Text>
              {selectedCycleSnapshot ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 25, gap: 5 }}>
                    <Text style={{ color: theme.textPrimary, fontSize: 15, textAlign: 'center' }}>{chanceLabel}</Text>
                    <Ionicons name="information-circle-outline" size={17} color={theme.textMuted} />
                  </View>
                  <Text style={{ color: theme.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 }}>
                    Cycle day {selectedCycleSnapshot.currentCycleDay || '—'} · {(selectedCycleSnapshot.currentPhase || 'cycle').replace(/^./, (letter) => letter.toUpperCase())}
                  </Text>
                </>
              ) : (
                <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 12 }}>
                  {isCycleLoading ? 'Loading your cycle details…' : 'Log your last period to see a personalized estimate.'}
                </Text>
              )}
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
          {!hasCheckedInToday && !isDailyCheckInStatusLoading && <>
          <View style={{ width: '100%', alignSelf: 'center', maxWidth: 700, minHeight: 430, alignItems: 'center', justifyContent: 'center', paddingVertical: 38, paddingHorizontal: 16, marginBottom: 10, backgroundColor: isDarkMode ? '#1B1B1B' : theme.card, borderRadius: 30, borderWidth: isDarkMode ? 0 : 1, borderColor: theme.cardBorder }}>
            <Image source={require('../../assets/daily_checkin_illustration.png')} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: Math.min(windowWidth * 0.48, 210), height: Math.min(windowWidth * 0.48, 210), marginBottom: 12 }} />
            <Text style={{ color: theme.textPrimary, fontSize: 29, lineHeight: 38, fontWeight: '400', textAlign: 'center', letterSpacing: -0.5 }}>{greeting}</Text>
            <TouchableOpacity onPress={() => setShowDailyCheckIn(true)} accessibilityRole="button" accessibilityLabel="Begin your daily check-in" activeOpacity={0.86} style={{ minHeight: 54, minWidth: 236, paddingHorizontal: 28, borderRadius: 30, backgroundColor: isDarkMode ? '#F5F5F5' : colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 76 }}>
              <Text style={{ color: isDarkMode ? '#171717' : '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Begin Your Check-In</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => setShowDailyCheckIn(true)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Personalize daily check-in" style={{ minHeight: 48, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 14 }}>
              <Ionicons name="options-outline" size={19} color={colors.primary} />
              <Text style={{ color: theme.textSecondary, fontSize: 14, fontWeight: '600' }}>Personalize Daily Check-In</Text>
          </TouchableOpacity>
          </>}
          <HomeContentRail wide={isWideHome}>
          {/* CARD 2: PARTNER RHYTHM & MOMENTS SYNC */}
          {!isPartnerCardDismissed && (
            <View
              style={{
                width: isWideHome ? homeCardWidth : '100%',
                backgroundColor: isDarkMode ? '#241B1E' : '#FDF0F5',
                borderRadius: 32,
                padding: 20,
                marginBottom: 14,
                borderWidth: 1,
                borderColor: isDarkMode ? '#3D252C' : 'rgba(251, 113, 133, 0.25)',
                position: 'relative',
                overflow: 'hidden',
                shadowColor: '#F43F5E',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: isDarkMode ? 0.2 : 0.06,
                shadowRadius: 8,
                elevation: 2,
              }}
            >
              {/* Soft floating background heart watermark */}
              <View
                style={{
                  position: 'absolute',
                  top: -20,
                  right: 10,
                  opacity: 0.16,
                }}
                pointerEvents="none"
              >
                <Ionicons name="heart" size={130} color="#F43F5E" />
              </View>

              {/* Top Right: Dismiss X Button */}
              <TouchableOpacity
                activeOpacity={0.7}
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 16,
                  zIndex: 10,
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: isDarkMode ? '#2B2B2B' : 'rgba(255, 255, 255, 0.85)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: isDarkMode ? '#363636' : 'rgba(251, 113, 133, 0.2)',
                }}
                onPress={handleDismissPartnerCard}
                accessibilityLabel="Dismiss partner card"
              >
                <Ionicons name="close" size={16} color={isDarkMode ? '#ABABAB' : '#94A3B8'} />
              </TouchableOpacity>

              {/* Avatar & Hearts Connected Row */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4, marginBottom: 8 }}>
                {/* User Avatar */}
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 26,
                    borderWidth: 2.5,
                    borderColor: isDarkMode ? '#363636' : '#FFFFFF',
                    overflow: 'hidden',
                    backgroundColor: isDarkMode ? '#2B2B2B' : '#FFFFFF',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 4,
                    elevation: 2,
                  }}
                >
                  <Image
                    source={{
                      uri:
                        user?.avatar_url ||
                        'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
                    }}
                    style={{ width: '100%', height: '100%', borderRadius: 26 }}
                    resizeMode="cover"
                  />
                </View>

                {/* Love Connection Hearts */}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, gap: 5 }}>
                  <Ionicons name="heart" size={13} color="#FB7185" />
                  <Ionicons name="heart" size={17} color="#F43F5E" />
                  <Ionicons name="heart" size={13} color="#FB7185" />
                </View>

                {/* Partner Avatar or Plus Button */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 26,
                    backgroundColor: isDarkMode ? '#2B2B2B' : '#FFFFFF',
                    borderWidth: 2.5,
                    borderColor: isDarkMode ? '#363636' : '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 4,
                    elevation: 2,
                  }}
                  onPress={() => setShowPartnerModal(true)}
                  accessibilityLabel="Partner action"
                >
                  {partnerStatus?.status === 'connected' ? (
                    partnerStatus.partnerAvatarUrl ? (
                      <Image
                        source={{ uri: partnerStatus.partnerAvatarUrl }}
                        style={{ width: '100%', height: '100%', borderRadius: 26 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={{ width: '100%', height: '100%', borderRadius: 26, backgroundColor: '#FFE4E6', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 16, fontWeight: '900', color: '#BE123C' }}>
                          {(partnerStatus.partnerName || 'P').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )
                  ) : (
                    <Ionicons name="add" size={26} color="#FB3B6B" />
                  )}
                </TouchableOpacity>
              </View>

              {/* Center Descriptive Headline */}
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: '800',
                  color: isDarkMode ? '#FFFFFF' : '#111827',
                  textAlign: 'center',
                  paddingHorizontal: 16,
                  marginTop: 10,
                  marginBottom: 16,
                  lineHeight: 22,
                }}
              >
                {partnerStatus?.status === 'connected'
                  ? `Syncing rhythm and moments with ${partnerStatus.partnerName || 'your partner'}.`
                  : 'Sync your rhythm and moments with your partner.'}
              </Text>

              {/* Primary Pink Action Pill Button */}
              <TouchableOpacity
                activeOpacity={0.88}
                style={{
                  backgroundColor: '#FB3B6B',
                  paddingVertical: 14,
                  borderRadius: 9999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: '#FB3B6B',
                  shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.28,
                  shadowRadius: 6,
                  elevation: 3,
                }}
                onPress={() => setShowPartnerModal(true)}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.2 }}>
                  {partnerStatus?.status === 'connected' ? 'Manage Partner Sync' : 'Invite partner'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
          </HomeContentRail>

          {/* CARD 3: TELEMEDICINE SPECIALIST & VIRTUAL CLINIC */}
          <TouchableOpacity
            activeOpacity={0.92}
            style={{
              width: '100%',
              backgroundColor: isDarkMode ? '#172722' : '#F0FDF9',
              borderRadius: 32,
              padding: 20,
              marginBottom: 16,
              borderWidth: 1,
              borderColor: isDarkMode ? '#23443B' : 'rgba(13, 148, 136, 0.22)',
              position: 'relative',
              overflow: 'hidden',
              shadowColor: '#0D9488',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: isDarkMode ? 0.2 : 0.06,
              shadowRadius: 8,
              elevation: 2,
            }}
            onPress={() => navigation?.navigate('Telemed')}
            accessibilityLabel="Consult with an OB-GYN"
          >
            {/* Soft decorative background stethoscope watermark */}
            <View
              style={{
                position: 'absolute',
                top: -15,
                right: -10,
                opacity: 0.08,
              }}
              pointerEvents="none"
            >
              <Ionicons name="medkit" size={140} color="#0D9488" />
            </View>

            {/* Content Row: Text + Vector Artwork */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 20, fontWeight: '900', color: isDarkMode ? '#FFFFFF' : '#111827', lineHeight: 26 }}>
                  Talk to a Doctor
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '500', color: isDarkMode ? '#ABABAB' : '#64748B', marginTop: 4, lineHeight: 18 }}>
                  Private video & chat care for cycle health, fertility, and wellness.
                </Text>

                {/* Teal Action Pill Button */}
                <View
                  style={{
                    backgroundColor: '#0D9488',
                    flexDirection: 'row',
                    alignItems: 'center',
                    alignSelf: 'flex-start',
                    paddingHorizontal: 18,
                    paddingVertical: 10,
                    borderRadius: 9999,
                    marginTop: 14,
                    shadowColor: '#0D9488',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.25,
                    shadowRadius: 4,
                    elevation: 3,
                  }}
                >
                  <Ionicons name="videocam" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800', letterSpacing: 0.2 }}>
                    Book Consultation
                  </Text>
                </View>
              </View>

              {/* Clinical Telemedicine Vector Illustration */}
              <View style={{ width: 106, height: 106, alignItems: 'center', justifyContent: 'center', marginRight: -4 }}>
                <Svg width={106} height={106} viewBox="0 0 106 106">
                  {/* Outer soft teal circular glow */}
                  <Circle cx="53" cy="53" r="46" fill="#CCFBF1" />
                  <Circle cx="53" cy="53" r="38" fill="#E6FFFA" stroke="#99F6E4" strokeWidth="1.5" />

                  {/* Consultation Video Screen Tablet */}
                  <Rect x="25" y="24" width="56" height="58" rx="12" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
                  {/* Camera notch */}
                  <Circle cx="53" cy="30" r="1.8" fill="#0D9488" />

                  {/* Clinician Avatar inside screen */}
                  <Circle cx="53" cy="44" r="9" fill="#0D9488" />
                  <Path d="M 37 66 C 37 56, 69 56, 69 66 Z" fill="#14B8A6" />
                  {/* Medical Cross on Chest */}
                  <Rect x="51.5" y="58" width="3" height="7" rx="1" fill="#FFFFFF" />
                  <Rect x="49.5" y="60" width="7" height="3" rx="1" fill="#FFFFFF" />

                  {/* Looping Stethoscope below */}
                  <Path
                    d="M 29 48 C 23 58, 26 76, 40 82 C 48 86, 64 85, 76 76"
                    stroke="#0F766E"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Stethoscope bell */}
                  <Circle cx="76" cy="76" r="4.5" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
                  <Circle cx="76" cy="76" r="2" fill="#0D9488" />

                  {/* Golden Sparkle Star on top right (matching Card 1 aesthetic) */}
                  <Polygon
                    points="84,20 86,12 88,20 96,22 88,24 86,32 84,24 76,22"
                    fill="#F59E0B"
                  />
                </Svg>
              </View>
            </View>
          </TouchableOpacity>
          <View style={{ marginTop: 12, marginBottom: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 2 }}>
              <Text style={{ fontSize: 19, fontWeight: '700', color: theme.textPrimary }}>Daily insights</Text>
              <TouchableOpacity onPress={() => navigation?.navigate('Learn')} accessibilityRole="button" style={{ minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textSecondary }}>See all</Text>
                <Ionicons name="chevron-forward" size={15} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 2 }}>
              {CYCLE_ARTICLES_DATA.slice(0, 3).map((article) => (
                <TouchableOpacity
                  key={article.id}
                  onPress={() => handleOpenEduArticle(article)}
                  activeOpacity={0.84}
                  accessibilityRole="button"
                  accessibilityLabel={`Read ${article.title}`}
                  style={{ width: 176, minHeight: 132, padding: 15, borderRadius: 20, borderWidth: 1, borderColor: theme.cardBorder, backgroundColor: theme.card, justifyContent: 'space-between' }}
                >
                  <View>
                    <Text numberOfLines={1} style={{ color: colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 1.1, marginBottom: 9 }}>{article.category}</Text>
                    <Text numberOfLines={3} style={{ color: theme.textPrimary, fontSize: 15, fontWeight: '700', lineHeight: 20 }}>{article.title}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
                    <Text style={{ color: theme.textMuted, fontSize: 11 }}>{article.readTime}</Text>
                    <Ionicons name="arrow-forward" size={15} color={theme.textSecondary} />
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </ScrollView>

      {/* Notifications Bottom Sheet */}
      <AppBottomSheet
        visible={showNotificationsModal}
        animationType="slide"
        statusBarTranslucent={true}
        onClose={() => setShowNotificationsModal(false)}
        onRequestClose={() => setShowNotificationsModal(false)}
        scrollable={false}
        noPadding={true}
        cardStyle={{ paddingHorizontal: 0, backgroundColor: theme.modalBg }}
        contentStyle={{ paddingHorizontal: 0, width: '100%', backgroundColor: theme.modalBg }}
        height="86%"
        maxHeight="86%"
      >
        <StatusBar barStyle={theme.statusBar} backgroundColor="transparent" translucent={true} />

        {/* The app sheet provides its own close affordance. */}
        <View style={{ width: '100%', height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: theme.modalBg }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: theme.textPrimary }}>Notifications</Text>
          {unreadNotificationsCount > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              style={{ position: 'absolute', right: 16, height: 36, justifyContent: 'center', paddingHorizontal: 8 }}
              onPress={async () => {
              setNotificationsList((prev) => prev.map((n) => ({ ...n, isRead: true })));
              setUnreadNotificationsCount(0);
              if (typeof notificationService?.markAllAsRead === 'function') {
                void notificationService.markAllAsRead();
              }
              showToastSuccess && showToastSuccess('All marked as read');
              }}
              accessibilityRole="button"
              accessibilityLabel="Mark all as read"
            >
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Seamless List (No All-Round Borders, Edge-to-Edge Full Width) */}
        <ScrollView
          style={{ width: '100%' }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ width: '100%', paddingBottom: 24, flexGrow: 1 }}
        >
          {notificationsList.length === 0 ? (
            <View style={{ flex: 1, minHeight: 420, width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: 32, paddingHorizontal: 24 }}>
              <NotificationEmptyIllustration theme={theme} isDarkMode={isDarkMode} />
              <Text style={{ fontSize: 18, fontWeight: '800', color: theme.textPrimary, textAlign: 'center' }}>You’re all caught up</Text>
              <Text style={{ maxWidth: 380, fontSize: 13, lineHeight: 20, color: theme.textSecondary, textAlign: 'center', marginTop: 7 }}>
                When there’s an update about your cycle, care, or medication, you’ll find it here.
              </Text>
            </View>
          ) : (
            notificationsList.map((notif, idx) => {
              const isConsultation =
                notif.type === 'appointment' ||
                notif.title?.toLowerCase().includes('consultation') ||
                notif.title?.toLowerCase().includes('doctor');
              const isPillOrMed =
                notif.type === 'medication' ||
                notif.title?.toLowerCase().includes('pill') ||
                notif.title?.toLowerCase().includes('medication');
              const isCycle =
                notif.type === 'period_alert' ||
                notif.type === 'fertile_window' ||
                notif.title?.toLowerCase().includes('period') ||
                notif.title?.toLowerCase().includes('cycle');

              const iconName = isConsultation
                ? 'videocam-outline'
                : isPillOrMed
                  ? 'medical-outline'
                  : isCycle
                    ? 'water-outline'
                    : notif.icon || 'notifications-outline';

              const iconBg = isConsultation
                ? '#ECFDF5'
                : isPillOrMed
                  ? '#EEF2FF'
                  : isCycle
                    ? '#FFF1F2'
                    : notif.iconBg || '#F8FAFC';

              const iconColor = isConsultation
                ? '#059669'
                : isPillOrMed
                  ? '#4F46E5'
                  : isCycle
                    ? '#E11D48'
                    : notif.iconColor || '#64748B';

              return (
                <TouchableOpacity
                  key={notif.id || idx}
                  activeOpacity={0.75}
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    paddingHorizontal: 16,
                    paddingVertical: 13,
                    borderBottomWidth: 1,
                    borderBottomColor: theme.divider,
                    backgroundColor: notif.isRead ? theme.card : (isDarkMode ? '#333333' : '#FAFCFF'),
                  }}
                  onPress={async () => {
                    if (!notif.isRead && typeof notificationService?.markAsRead === 'function') {
                      setNotificationsList((prev) =>
                        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
                      );
                      setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
                      void notificationService.markAsRead(notif.id);
                    }
                  }}
                >
                  {/* Category Circular Icon Badge */}
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: iconBg,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 12,
                      marginTop: 2,
                    }}
                  >
                    <Ionicons name={iconName} size={18} color={iconColor} />
                  </View>

                  {/* Notification Content */}
                  <View style={{ flex: 1, paddingRight: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '700',
                          color: theme.textPrimary,
                          flex: 1,
                          marginRight: 8,
                        }}
                        numberOfLines={1}
                      >
                        {notif.title}
                      </Text>
                      {!notif.isRead && (
                        <View
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 3.5,
                            backgroundColor: colors.primary,
                          }}
                        />
                      )}
                    </View>
                    <Text
                      style={{
                        fontSize: 12.5,
                        color: theme.textSecondary,
                        lineHeight: 17,
                        fontWeight: '400',
                      }}
                    >
                      {notif.body}
                    </Text>
                    {!!notif.time && (
                      <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 5 }}>
                        {notif.time}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </AppBottomSheet>

      {/* Reusable Streak Breakdown & Education Modal */}
      <StreakModal
        visible={showStreakModal}
        onClose={() => setShowStreakModal(false)}
        initialStreakData={{ appStreak: streakCount }}
      />

      {/* Production-Ready Partner Sync Bottom Sheet Modal */}
      <PartnerSyncModal
        visible={showPartnerModal}
        onClose={() => setShowPartnerModal(false)}
        user={user}
        onPartnerUpdated={(newStatus) => {
          setPartnerStatus(newStatus);
          setIsPartnerCardDismissed(!!newStatus?.cardDismissed);
        }}
      />

      <EducationArticleModals
        article={selectedEduArticle}
        isReading={isFullReadingMode}
        onReadFull={() => setIsFullReadingMode(true)}
        onClosePreview={() => setSelectedEduArticle(null)}
        onCloseReader={() => setIsFullReadingMode(false)}
        onAskDrRed={(article) => {
          const title = article?.title || 'this article';
          setIsFullReadingMode(false);
          setSelectedEduArticle(null);
          navigation?.navigate('AICompanion', {
            initialQuery: `Hi Dr. Red, I was reading your article "${title}". Can you give me more insights on how this relates to my health?`,
            autoSend: true,
            timestamp: Date.now(),
          });
        }}
      />

      <DailyCheckInFlow
        visible={showDailyCheckIn}
        onClose={() => setShowDailyCheckIn(false)}
        onComplete={(data) => {
          setHasCheckedInToday(true);
          setStreakCount(data?.appStreak || 1);
        }}
      />

    </SafeAreaView>
  );
}
