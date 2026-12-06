import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { colors } from '../theme/colors';
import cycleService from '../services/cycleService';
import streakService from '../services/streakService';

let Haptics = null;
try {
  Haptics = require('expo-haptics');
} catch (_) {}

function triggerSelectionHaptic() {
  if (Platform.OS === 'web' || !Haptics) return;
  Haptics.selectionAsync().catch(() => {});
}

function triggerImpactHaptic(style = 'light') {
  if (Platform.OS === 'web' || !Haptics?.impactAsync) return;
  const map = {
    light: Haptics.ImpactFeedbackStyle?.Light,
    medium: Haptics.ImpactFeedbackStyle?.Medium,
    heavy: Haptics.ImpactFeedbackStyle?.Heavy,
  };
  Haptics.impactAsync(map[style] || Haptics.ImpactFeedbackStyle?.Light).catch(() => {});
}

function triggerNotificationHaptic(type = 'success') {
  if (Platform.OS === 'web' || !Haptics?.notificationAsync) return;
  const map = {
    success: Haptics.NotificationFeedbackType?.Success,
    warning: Haptics.NotificationFeedbackType?.Warning,
    error: Haptics.NotificationFeedbackType?.Error,
  };
  Haptics.notificationAsync(map[type] || Haptics.NotificationFeedbackType?.Success).catch(() => {});
}

const FOCUS_OPTIONS = [
  ['Cramps', 'pulse-outline'], ['Bloating', 'ellipse-outline'], ['Headache', 'flash-outline'],
  ['Breast tenderness', 'heart-outline'], ['Fatigue', 'battery-half-outline'], ['Mood changes', 'happy-outline'],
  ['Spotting', 'water-outline'], ['Sleep changes', 'moon-outline'], ['Back pain', 'body-outline'],
  ['Acne', 'sparkles-outline'], ['Appetite changes', 'restaurant-outline'], ['Discharge changes', 'water-outline'],
  ['Pelvic discomfort', 'fitness-outline'], ['Tenderness', 'hand-left-outline'], ['Other changes', 'add-circle-outline'],
  ['Nausea', 'medical-outline'], ['Constipation', 'body-outline'], ['Diarrhea', 'water-outline'],
  ['Food cravings', 'fast-food-outline'], ['Hot flashes', 'sunny-outline'], ['Night sweats', 'moon-outline'],
  ['Vaginal dryness', 'water-outline'], ['Irregular bleeding', 'water-outline'], ['Irritability', 'flash-outline'],
  ['Anxiety', 'heart-outline'], ['Low mood', 'sad-outline'], ['Brain fog', 'cloud-outline'],
  ['Libido changes', 'heart-outline'], ['Urinary changes', 'water-outline'], ['Joint aches', 'body-outline'],
];

const MOODS = [
  { label: 'Very low', icon: 'sad-outline' },
  { label: 'Low', icon: 'sad-outline' },
  { label: 'Okay', icon: 'remove-outline' },
  { label: 'Good', icon: 'happy-outline' },
  { label: 'Great', icon: 'happy' },
];

function ValueSlider({ value, onChange, minColor, trackColor, thumbColor }) {
  const [width, setWidth] = useState(0);
  const thumbScale = useRef(new Animated.Value(1)).current;
  const lastStepRef = useRef(Math.round(value / 5));
  const sliderLeftRef = useRef(0);

  const setFromX = (x, isGrant = false) => {
    if (!width) return;
    const nextValue = Math.round(Math.max(0, Math.min(1, x / width)) * 100);
    const nextStep = Math.round(nextValue / 5);

    if (isGrant) {
      triggerImpactHaptic('light');
      lastStepRef.current = nextStep;
    } else if (nextStep !== lastStepRef.current) {
      lastStepRef.current = nextStep;
      if (nextValue === 0 || nextValue === 50 || nextValue === 100) {
        triggerImpactHaptic('medium');
      } else {
        triggerSelectionHaptic();
      }
    }

    onChange(nextValue);
  };

  const animateThumb = (toValue) => {
    Animated.spring(thumbScale, {
      toValue,
      damping: 16,
      stiffness: 280,
      useNativeDriver: true,
    }).start();
  };

  return (
    <>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel="Rating from not at all to very"
        accessibilityValue={{ min: 0, max: 100, now: value }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          animateThumb(1.22);
          const { locationX, pageX } = event.nativeEvent;
          sliderLeftRef.current = pageX - locationX;
          setFromX(locationX, true);
        }}
        onResponderMove={(event) => {
          const x = event.nativeEvent.pageX - sliderLeftRef.current;
          setFromX(x, false);
        }}
        onResponderRelease={() => animateThumb(1)}
        onResponderTerminate={() => animateThumb(1)}
        style={{ height: 48, justifyContent: 'center', marginTop: 28 }}
      >
        <View style={{ height: 4, borderRadius: 2, backgroundColor: trackColor }}>
          <View style={{ width: `${value}%`, height: '100%', borderRadius: 2, backgroundColor: minColor }} />
        </View>
        <Animated.View
          style={{
            position: 'absolute',
            left: `${value}%`,
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: thumbColor,
            transform: [{ translateX: -15 }, { scale: thumbScale }],
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
        <Text style={{ color: trackColor, fontSize: 14 }}>Not at all</Text>
        <Text style={{ color: trackColor, fontSize: 14 }}>Very</Text>
      </View>
    </>
  );
}

function TriangularEnergySlider({ value, onChange, onInteractionComplete, minColor, trackColor, thumbColor, thumbBorderColor, minLabel = 'Not at all', maxLabel = 'Very' }) {
  const [width, setWidth] = useState(0);
  const thumbScale = useRef(new Animated.Value(1)).current;
  const lastStepRef = useRef(Math.round(value / 5));
  const sliderLeftRef = useRef(0);

  const svgHeight = 46;
  const centerY = svgHeight / 2;
  const thinHalf = 2;
  const wideHalf = 18;

  // Keep thumb centered inside the wedge ends (0% at left tip, 100% centered in wide right cap)
  const minX = 10;
  const maxX = Math.max(minX + 1, width - wideHalf);

  const setFromX = (x, isGrant = false) => {
    if (!width) return;
    const ratio = Math.max(0, Math.min(1, (x - minX) / Math.max(1, maxX - minX)));
    const nextValue = Math.round(ratio * 100);
    const nextStep = Math.round(nextValue / 5);

    if (isGrant) {
      triggerImpactHaptic('light');
      lastStepRef.current = nextStep;
    } else if (nextStep !== lastStepRef.current) {
      lastStepRef.current = nextStep;
      if (nextValue === 0 || nextValue === 50 || nextValue === 100) {
        triggerImpactHaptic('medium');
      } else {
        triggerSelectionHaptic();
      }
    }

    onChange(nextValue);
  };

  const animateThumb = (toValue) => {
    Animated.spring(thumbScale, {
      toValue,
      damping: 16,
      stiffness: 280,
      useNativeDriver: true,
    }).start();
  };

  const progress = Math.max(0, Math.min(1, value / 100));
  const thumbX = width ? minX + progress * (maxX - minX) : 0;
  const thumbSize = 20 + progress * 22; // Grows from 20px at 0% to 42px at 100%

  const rightCapX = Math.max(thinHalf, width - wideHalf);
  const wedgePath = width > 0
    ? [
        `M ${thinHalf} ${centerY - thinHalf}`,
        `L ${rightCapX} ${centerY - wideHalf}`,
        `A ${wideHalf} ${wideHalf} 0 0 1 ${rightCapX} ${centerY + wideHalf}`,
        `L ${thinHalf} ${centerY + thinHalf}`,
        `A ${thinHalf} ${thinHalf} 0 0 1 ${thinHalf} ${centerY - thinHalf}`,
        'Z',
      ].join(' ')
    : '';

  const fillT = width > 0 ? Math.max(0, Math.min(1, (thumbX - thinHalf) / Math.max(1, rightCapX - thinHalf))) : 0;
  const fillHalf = thinHalf + (wideHalf - thinHalf) * fillT;
  const fillPath = width > 0 && thumbX > thinHalf
    ? [
        `M ${thinHalf} ${centerY - thinHalf}`,
        `L ${thumbX} ${centerY - fillHalf}`,
        `A ${fillHalf} ${fillHalf} 0 0 1 ${thumbX} ${centerY + fillHalf}`,
        `L ${thinHalf} ${centerY + thinHalf}`,
        `A ${thinHalf} ${thinHalf} 0 0 1 ${thinHalf} ${centerY - thinHalf}`,
        'Z',
      ].join(' ')
    : '';

  return (
    <>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel="Energy level from not at all to very"
        accessibilityValue={{ min: 0, max: 100, now: value }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          animateThumb(1.14);
          const { locationX, pageX } = event.nativeEvent;
          sliderLeftRef.current = pageX - locationX;
          setFromX(locationX, true);
        }}
        onResponderMove={(event) => {
          const x = event.nativeEvent.pageX - sliderLeftRef.current;
          setFromX(x, false);
        }}
        onResponderRelease={() => {
          animateThumb(1);
          onInteractionComplete?.();
        }}
        onResponderTerminate={() => animateThumb(1)}
        style={{ height: 56, justifyContent: 'center', marginTop: 28 }}
      >
        {width > 0 && (
          <Svg width={width} height={svgHeight} style={{ overflow: 'visible' }}>
            <Path d={wedgePath} fill={trackColor} />
            {fillPath ? <Path d={fillPath} fill={minColor} /> : null}
          </Svg>
        )}

        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: thumbX,
            width: thumbSize,
            height: thumbSize,
            borderRadius: thumbSize / 2,
            backgroundColor: thumbColor,
            borderWidth: 2.5,
            borderColor: thumbBorderColor,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.22,
            shadowRadius: 4,
            elevation: 4,
            transform: [{ translateX: -thumbSize / 2 }, { scale: thumbScale }],
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
        <Text style={{ color: trackColor, fontSize: 14 }}>{minLabel}</Text>
        <Text style={{ color: trackColor, fontSize: 14 }}>{maxLabel}</Text>
      </View>
    </>
  );
}

function FocusOptionChip({ label, icon, selected, canSelectMore, circleSize, palette, onToggle }) {
  const selectAnim = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const shakeX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(selectAnim, {
      toValue: selected ? 1 : 0,
      damping: 15,
      stiffness: 240,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [selected, selectAnim]);

  const handlePress = () => {
    if (!selected && !canSelectMore) {
      triggerNotificationHaptic('warning');
      Animated.sequence([
        Animated.timing(shakeX, { toValue: -6, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 6, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -4, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 4, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 0, duration: 45, useNativeDriver: true }),
      ]).start();
      return;
    }
    onToggle(label);
  };

  const fillScale = selectAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 1],
  });

  const activeScale = selectAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.08, 1.03],
  });

  return (
    <Animated.View
      style={{
        width: '30%',
        minWidth: 82,
        maxWidth: 112,
        alignItems: 'center',
        transform: [{ translateX: shakeX }, { scale: Animated.multiply(pressScale, activeScale) }],
      }}
    >
      <Pressable
        onPress={handlePress}
        onPressIn={() => {
          Animated.timing(pressScale, {
            toValue: 0.92,
            duration: 90,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start();
        }}
        onPressOut={() => {
          Animated.spring(pressScale, {
            toValue: 1,
            damping: 14,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={label}
        style={{ alignItems: 'center', width: '100%' }}
      >
        <View
          style={{
            width: circleSize,
            height: circleSize,
            borderRadius: circleSize / 2,
            backgroundColor: palette.card,
            borderWidth: 1,
            borderColor: selected ? palette.brand : palette.track,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: circleSize / 2,
              backgroundColor: palette.brand,
              opacity: selectAnim,
              transform: [{ scale: fillScale }],
            }}
          />
          <Ionicons name={icon} size={27} color={selected ? '#FFFFFF' : palette.ink} />
        </View>
        <Text
          numberOfLines={1}
          style={{
            color: selected ? palette.ink : palette.subdued,
            fontSize: 12,
            fontWeight: selected ? '700' : '500',
            marginTop: 8,
          }}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export default function DailyCheckInFlow({ visible, onClose, onComplete }) {
  const { isDarkMode, theme } = useTheme();
  const { showError, hideToast, toast } = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [mood, setMood] = useState(null);
  const [energy, setEnergy] = useState(50);
  const [focus, setFocus] = useState([]);
  const [symptomImpact, setSymptomImpact] = useState(50);
  const [reproductiveSupport, setReproductiveSupport] = useState(50);
  const [saving, setSaving] = useState(false);
  const [streak, setStreak] = useState(null);
  const [weeklyDays, setWeeklyDays] = useState([]);
  const [showWelcome, setShowWelcome] = useState(true);
  const [showResponseMessage, setShowResponseMessage] = useState(false);

  const stepAnim = useRef(new Animated.Value(1)).current;
  const stepTranslateX = useRef(new Animated.Value(0)).current;
  const questionTranslateY = useRef(new Animated.Value(0)).current;
  const questionScale = useRef(new Animated.Value(1)).current;
  const questionOpacity = useRef(new Animated.Value(1)).current;
  const promptDetailsOpacity = useRef(new Animated.Value(1)).current;
  const toastTranslateY = useRef(new Animated.Value(-100)).current;
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const questionPromptRef = useRef(null);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const isTransitioningRef = useRef(false);
  const answeredStepRef = useRef(null);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: Math.min(step / 5, 1),
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [step, progressAnim]);

  useEffect(() => {
    if (visible) {
      stepAnim.setValue(0);
      stepTranslateX.setValue(18);
      Animated.parallel([
        Animated.timing(stepAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(stepTranslateX, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, stepAnim, stepTranslateX]);

  useEffect(() => {
    if (!toast) {
      toastTranslateY.setValue(-100);
      toastOpacity.setValue(0);
      return;
    }
    toastTranslateY.setValue(-100);
    toastOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(toastTranslateY, { toValue: 0, friction: 6.5, tension: 70, useNativeDriver: true }),
      Animated.timing(toastOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  }, [toast?.id, toastTranslateY, toastOpacity]);

  const palette = useMemo(() => ({
    page: isDarkMode ? '#000000' : theme.background,
    ink: theme.textPrimary,
    subdued: theme.textMuted,
    card: isDarkMode ? '#171717' : theme.card,
    track: isDarkMode ? '#3A3A3A' : '#D8DADF',
    onInk: '#FFFFFF',
    brand: colors.primary,
  }), [isDarkMode, theme]);

  const resetAndClose = () => {
    isTransitioningRef.current = false;
    stepAnim.setValue(1);
    stepTranslateX.setValue(0);
    answeredStepRef.current = null;
    questionTranslateY.stopAnimation();
    questionScale.stopAnimation();
    questionOpacity.stopAnimation();
    promptDetailsOpacity.stopAnimation();
    questionTranslateY.setValue(0);
    questionScale.setValue(1);
    questionOpacity.setValue(1);
    promptDetailsOpacity.setValue(1);
    setShowResponseMessage(false);
    progressAnim.setValue(0);
    setStep(0);
    setMood(null);
    setEnergy(50);
    setFocus([]);
    setSymptomImpact(50);
    setReproductiveSupport(50);
    setSaving(false);
    setStreak(null);
    setWeeklyDays([]);
    setShowWelcome(true);
    onClose?.();
  };

  const transitionToStep = (nextStep) => {
    if (isTransitioningRef.current || nextStep === step) return;
    const direction = nextStep > step ? 1 : -1;
    isTransitioningRef.current = true;
    stepAnim.stopAnimation();
    stepTranslateX.stopAnimation();
    questionTranslateY.stopAnimation();
    questionScale.stopAnimation();
    questionOpacity.stopAnimation();
    promptDetailsOpacity.stopAnimation();
    setShowResponseMessage(false);
    answeredStepRef.current = null;
    stepAnim.setValue(0);
    stepTranslateX.setValue(28 * direction);
    questionTranslateY.setValue(0);
    questionScale.setValue(1);
    questionOpacity.setValue(1);
    promptDetailsOpacity.setValue(1);
    setStep(nextStep);
    requestAnimationFrame(() => {
      Animated.parallel([
        Animated.timing(stepAnim, {
          toValue: 1,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(stepTranslateX, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        isTransitioningRef.current = false;
      });
    });
  };

  const markQuestionAnswered = () => {
    if (answeredStepRef.current === step) return;
    answeredStepRef.current = step;
    setShowResponseMessage(false);
    const animatePrompt = (currentY, promptHeight = 0) => {
      const targetY = Math.max(insets.top, 16) + 42 + 10;
      const travel = Math.min(0, targetY - currentY - (1 - 0.62) * promptHeight / 2);
      Animated.parallel([
        Animated.timing(questionTranslateY, {
          toValue: travel,
          duration: 680,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(questionScale, {
          toValue: 0.62,
          duration: 680,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(questionOpacity, {
          toValue: 0.78,
          duration: 680,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(promptDetailsOpacity, {
          toValue: 0,
          duration: 320,
          delay: 120,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished && answeredStepRef.current === step) setShowResponseMessage(true);
      });
    };
    if (questionPromptRef.current?.measureInWindow) {
      questionPromptRef.current.measureInWindow((_x, y, _width, promptHeight) => animatePrompt(y, promptHeight));
    } else {
      animatePrompt(height * 0.42);
    }
  };

  const questionMotionStyle = {
    opacity: questionOpacity,
    transform: [{ translateY: questionTranslateY }, { scale: questionScale }],
  };

  const finish = async () => {
    if (saving || !mood) return;
    triggerImpactHaptic('medium');
    setSaving(true);
    const notes = [
      `Energy: ${energy}/100`,
      `Symptoms noticed: ${focus.join(', ') || 'None selected'}`,
      `Symptom impact: ${symptomImpact}/100`,
      `Reproductive health support: ${reproductiveSupport}/100`,
    ].join('\n');
    try {
      await cycleService.logCycleSymptom({ feeling: mood, notes: `[DAILY_CHECK_IN]\n${notes}`, symptoms: focus, isDailyCheckIn: true });
      const streakData = await streakService.getStreakData();
      setStreak(streakData?.appStreak || 1);
      setWeeklyDays(streakData?.weeklyDays || []);
      onComplete?.(streakData);
      triggerNotificationHaptic('success');
      transitionToStep(5);
    } catch (_) {
      triggerNotificationHaptic('warning');
      showError('We couldn’t save your check-in. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const goNext = () => {
    triggerImpactHaptic('light');
    transitionToStep(Math.min(step + 1, 4));
  };
  const goBack = () => {
    triggerImpactHaptic('light');
    if (step > 0) transitionToStep(step - 1);
    else resetAndClose();
  };
  const toggleFocus = (item) => {
    setFocus((current) => {
      if (current.includes(item)) {
        triggerSelectionHaptic();
        return current.filter((entry) => entry !== item);
      }
      if (current.length < 3) {
        triggerSelectionHaptic();
        return [...current, item];
      }
      triggerNotificationHaptic('warning');
      return current;
    });
  };
  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const renderQuestion = () => {
    if (step === 0) {
      const moodOptions = (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 48 }}>
          {MOODS.map((item) => {
            const selected = mood === item.label;
            return (
              <TouchableOpacity
                key={item.label}
                onPress={() => {
                  triggerImpactHaptic('medium');
                  setMood(item.label);
                  markQuestionAnswered();
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={item.label}
                style={{ width: Math.min((width - 80) / 5, 62), height: Math.min((width - 80) / 5, 62), borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? palette.brand : palette.card, borderWidth: selected ? 0 : 1, borderColor: selected ? palette.brand : palette.track }}
              >
                <Ionicons name={item.icon} size={26} color={selected ? '#FFFFFF' : palette.ink} />
              </TouchableOpacity>
            );
          })}
        </View>
      );
      return (
        <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View ref={questionPromptRef} style={[{ alignItems: 'center', width: '100%' }, questionMotionStyle]}>
            <Text style={{ color: palette.ink, fontSize: 31, lineHeight: 40, fontWeight: '800', textAlign: 'center' }}>How are you feeling in your body and mood?</Text>
            <Animated.View style={{ opacity: promptDetailsOpacity }}>
              <Text style={{ color: palette.subdued, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 12, maxWidth: 320 }}>Choose what feels closest today. There’s no right or wrong answer.</Text>
            </Animated.View>
          </Animated.View>
          {showResponseMessage && <View style={{ position: 'absolute', top: '40%', left: 0, right: 0, alignItems: 'center' }}>
            <Text style={{ color: palette.subdued, fontSize: 28, lineHeight: 36, textAlign: 'center' }}>I feel</Text>
            <Text style={{ color: palette.ink, fontSize: 36, lineHeight: 46, fontWeight: '800', textAlign: 'center' }}>{mood || '...'}</Text>
          </View>}
          <View style={{ position: 'absolute', top: '60%', left: 0, right: 0 }}>
            {moodOptions}
          </View>
        </View>
      );
    }
    if (step === 1 || step === 3 || step === 4) {
      const question = step === 1
        ? 'How is your energy today?'
        : step === 3
          ? 'How much are any symptoms affecting your day?'
          : 'Do you feel supported?';
      const helper = step === 4 ? 'In caring for your reproductive health today.' : step === 3 ? 'Think about how your body feels, not what you got done.' : '';
      const value = step === 1 ? energy : step === 3 ? symptomImpact : reproductiveSupport;
      const update = step === 1 ? setEnergy : step === 3 ? setSymptomImpact : setReproductiveSupport;
      const minLabel = step === 1 ? 'Low' : step === 3 ? 'Not at all' : 'Not supported';
      const maxLabel = step === 1 ? 'High' : step === 3 ? 'A lot' : 'Very supported';
      const setValue = (nextValue) => {
        update(nextValue);
      };
      const response = step === 1
        ? energy < 34 ? 'Your energy feels low today.' : energy > 66 ? 'You’re feeling energized today.' : 'Your energy feels steady today.'
        : step === 3
          ? symptomImpact < 34 ? 'Your symptoms are having little impact today.' : symptomImpact > 66 ? 'Your symptoms are affecting your day a lot.' : 'Your symptoms are having some impact today.'
          : reproductiveSupport < 34 ? 'You could use more support with your health today.' : reproductiveSupport > 66 ? 'You feel well supported in your health today.' : 'You feel somewhat supported today.';
      const showResponseIllustration = (step === 1 && energy > 66) || (step === 4 && reproductiveSupport > 66);
      const questionHeading = (
        <Animated.View ref={questionPromptRef} style={[{ width: '100%', alignItems: 'center' }, questionMotionStyle]}>
          <Text style={{ color: palette.ink, fontSize: 32, lineHeight: 42, fontWeight: '800', textAlign: 'center' }}>{question}</Text>
          {!!helper && <Animated.View style={{ opacity: promptDetailsOpacity }}><Text style={{ color: palette.subdued, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 9 }}>{helper}</Text></Animated.View>}
        </Animated.View>
      );
      return (
        <View style={{ flex: 1, width: '100%', justifyContent: 'center' }}>
          {questionHeading}
          {showResponseMessage && <View style={{ position: 'absolute', top: showResponseIllustration ? '20%' : '38%', left: 0, right: 0, alignItems: 'center', paddingHorizontal: 12 }}>
            {showResponseIllustration && <Image source={require('../../assets/daily_checkin_illustration.png')} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 128, height: 128, marginBottom: 10 }} />}
            <Text style={{ color: palette.ink, fontSize: 25, lineHeight: 34, fontWeight: '700', textAlign: 'center' }}>{response}</Text>
          </View>}
          <View style={{ width: '100%' }}>
            <TriangularEnergySlider
              value={value}
              onChange={setValue}
              onInteractionComplete={markQuestionAnswered}
              minColor={palette.brand}
              trackColor={palette.track}
              thumbColor={palette.brand}
              thumbBorderColor={palette.page}
              minLabel={minLabel}
              maxLabel={maxLabel}
            />
          </View>
        </View>
      );
    }
    return (
      <ScrollView
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingTop: Math.max(28, height * 0.045), paddingBottom: Math.max(insets.bottom, 16) + 92 }}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: 'center', width: '100%', marginBottom: 34 }}>
          <Text style={{ color: palette.ink, fontSize: 26, lineHeight: 34, fontWeight: '800', textAlign: 'center' }}>What changes have you noticed today?</Text>
          <Text style={{ color: palette.subdued, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 10, maxWidth: 340 }}>Select up to 3 symptoms or body changes. You can leave this blank.</Text>
        </View>
        <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'flex-start', columnGap: 8, rowGap: 20 }}>
          {FOCUS_OPTIONS.map(([label, icon]) => (
            <FocusOptionChip
              key={label}
              label={label}
              icon={icon}
              selected={focus.includes(label)}
              canSelectMore={focus.length < 3}
              circleSize={Math.min((width - 100) / 3.7, 74)}
              palette={palette}
              onToggle={toggleFocus}
            />
          ))}
        </View>
      </ScrollView>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={resetAndClose}>
      <View style={{ flex: 1, backgroundColor: palette.page }}>
        <StatusBar barStyle={theme.statusBar} backgroundColor={palette.page} translucent />
        {step !== 5 && !showWelcome && (
          <View style={{ paddingTop: Math.max(insets.top, 16), paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', gap: 20 }}>
            <TouchableOpacity onPress={goBack} accessibilityRole="button" accessibilityLabel="Previous check-in question" style={{ width: 30, height: 42, justifyContent: 'center' }}>
              <Ionicons name="chevron-back" size={25} color={palette.ink} />
            </TouchableOpacity>
            <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: palette.track, overflow: 'hidden' }}>
              <Animated.View style={{ height: '100%', width: progressWidth, backgroundColor: palette.brand }} />
            </View>
            <TouchableOpacity
              onPress={() => {
                triggerImpactHaptic('light');
                resetAndClose();
              }}
              accessibilityRole="button"
              accessibilityLabel="Close check-in" style={{ width: 30, height: 42, justifyContent: 'center', alignItems: 'flex-end' }}>
              <Ionicons name="close" size={25} color={palette.ink} />
            </TouchableOpacity>
          </View>
        )}

        {step === 5 ? (
          <Animated.View
            style={{
              flex: 1,
              justifyContent: 'center',
              alignItems: 'center',
              paddingHorizontal: 24,
              opacity: stepAnim,
              transform: [{ translateX: stepTranslateX }],
            }}
          >
            <Text style={{ color: palette.subdued, fontSize: 12, fontWeight: '800', letterSpacing: 3, marginBottom: 12 }}>{streak || 1}-DAY STREAK</Text>
            <Text style={{ color: palette.ink, fontSize: 28, textAlign: 'center', lineHeight: 38 }}>You completed</Text>
            <Text style={{ color: palette.ink, fontSize: 30, textAlign: 'center', lineHeight: 40, fontWeight: '800' }}>Wellbeing Check-In!</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 42 }}>
              {(weeklyDays.length ? weeklyDays : ['S', 'M', 'T', 'W', 'F', 'S', 'S'].map((dayLetter) => ({ dayLetter, isCompleted: false }))).map((item, index) => {
                const done = typeof item === 'string' ? false : Boolean(item.isCompleted);
                return (
                  <View key={`${item.day || item}-${index}`} style={{ alignItems: 'center', gap: 9 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 20, borderWidth: 1, borderColor: done ? palette.brand : palette.subdued, backgroundColor: done ? palette.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      {done ? <Ionicons name="flame" size={17} color="#FFFFFF" /> : null}
                    </View>
                    <Text style={{ color: palette.subdued, fontSize: 10 }}>{typeof item === 'string' ? item : item.dayLetter}</Text>
                  </View>
                );
              })}
            </View>
            <TouchableOpacity
              onPress={() => {
                triggerImpactHaptic('light');
                resetAndClose();
              }}
              activeOpacity={0.85} style={{ position: 'absolute', bottom: Math.max(insets.bottom, 16) + 20, left: 24, right: 24, minHeight: 62, borderRadius: 34, backgroundColor: palette.brand, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>Save &amp; Finish</Text>
            </TouchableOpacity>
          </Animated.View>
        ) : showWelcome ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 }}>
            <View style={{ alignItems: 'center', transform: [{ translateY: -24 }] }}>
              <Image
                source={require('../../assets/daily_checkin_illustration.png')}
                resizeMode="contain"
                accessibilityLabel="Illustration of a woman practicing self care"
                style={{ width: Math.min(width * 0.7, 280), height: Math.min(width * 0.7, 280), marginBottom: 18 }}
              />
              <Text style={{ color: palette.ink, fontSize: 29, lineHeight: 38, textAlign: 'center', fontWeight: '500' }}>
                {(() => {
                  const hour = new Date().getHours();
                  return hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
                })()}
              </Text>
              <Text style={{ color: palette.subdued, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10, maxWidth: 300 }}>
                Take a moment to check in with your body and mood.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                triggerImpactHaptic('light');
                setShowWelcome(false);
              }}
              activeOpacity={0.86}
              accessibilityRole="button"
              accessibilityLabel="Start your daily wellbeing check-in"
              style={{ position: 'absolute', bottom: Math.max(insets.bottom, 16) + 20, left: 24, right: 24, minHeight: 60, borderRadius: 32, backgroundColor: palette.brand, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>Start Check-In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Animated.View
              key={`checkin-step-${step}`}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 32,
                paddingBottom: 80,
                opacity: stepAnim,
                transform: [{ translateX: stepTranslateX }],
              }}
            >
              {renderQuestion()}
            </Animated.View>
            <TouchableOpacity
              onPress={step === 4 ? finish : goNext}
              disabled={saving || (step === 0 && !mood)}
              activeOpacity={0.86}
              accessibilityRole="button"
              accessibilityLabel={step === 4 ? 'Complete daily check-in' : 'Next check-in question'}
              style={{ position: 'absolute', right: 24, bottom: Math.max(insets.bottom, 16) + 20, width: 58, height: 58, borderRadius: 30, backgroundColor: palette.brand, alignItems: 'center', justifyContent: 'center', opacity: step === 0 && !mood ? 0.45 : 1 }}
            >
              {saving ? <ActivityIndicator color={palette.onInk} /> : <Ionicons name="chevron-forward" size={24} color={palette.onInk} />}
            </TouchableOpacity>
          </>
        )}
        {visible && toast && (
          <Animated.View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              top: Math.max(insets.top, Platform.OS === 'android' ? 24 : 16) + 8,
              left: 16,
              right: 16,
              alignItems: 'center',
              zIndex: 999999,
              elevation: 999999,
              opacity: toastOpacity,
              transform: [{ translateY: toastTranslateY }],
            }}
          >
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={hideToast}
              accessibilityRole="alert"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                width: '100%',
                maxWidth: 440,
                backgroundColor: '#180407',
                borderColor: toast.type === 'success' ? 'rgba(16, 185, 129, 0.45)' : toast.type === 'info' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.5)',
                borderWidth: 1.2,
                borderRadius: 26,
                paddingVertical: 10,
                paddingHorizontal: 14,
              }}
            >
              <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: toast.type === 'success' ? 'rgba(16, 185, 129, 0.16)' : toast.type === 'info' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(239, 68, 68, 0.16)' }}>
                <Ionicons name={toast.type === 'success' ? 'checkmark-circle' : toast.type === 'info' ? 'information-circle' : 'alert-circle'} size={20} color={toast.type === 'success' ? '#C81E3A' : toast.type === 'info' ? '#38BDF8' : '#EF4444'} />
              </View>
              <View style={{ flex: 1, justifyContent: 'center' }}>
                {!!toast.title && <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginBottom: 2 }}>{toast.title}</Text>}
                <Text style={{ color: '#CBD5E1', fontSize: 12.5, fontWeight: '500', lineHeight: 17 }} numberOfLines={3}>{toast.message}</Text>
              </View>
              <TouchableOpacity onPress={hideToast} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={{ padding: 4, marginLeft: 6 }}>
                <Ionicons name="close" size={16} color="rgba(255,255,255,0.5)" />
              </TouchableOpacity>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}
