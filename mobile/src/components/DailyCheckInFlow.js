import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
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
  ['Work', 'briefcase-outline'], ['Relaxing', 'sunny-outline'], ['Learning', 'school-outline'],
  ['Fitness', 'fitness-outline'], ['Family', 'home-outline'], ['Friends', 'people-outline'],
  ['Reading', 'book-outline'], ['Cleaning', 'sparkles-outline'], ['Time Alone', 'walk-outline'],
  ['Pets', 'paw-outline'], ['Music', 'musical-notes-outline'], ['Good Meal', 'restaurant-outline'],
  ['Nature', 'leaf-outline'], ['Connection', 'chatbubbles-outline'], ['Rest', 'moon-outline'],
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

function TriangularEnergySlider({ value, onChange, minColor, trackColor, thumbColor, thumbBorderColor }) {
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
        onResponderRelease={() => animateThumb(1)}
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
        <Text style={{ color: trackColor, fontSize: 14 }}>Not at all</Text>
        <Text style={{ color: trackColor, fontSize: 14 }}>Very</Text>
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
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [mood, setMood] = useState(null);
  const [energy, setEnergy] = useState(50);
  const [focus, setFocus] = useState([]);
  const [productivity, setProductivity] = useState(50);
  const [motivation, setMotivation] = useState(50);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [streak, setStreak] = useState(null);
  const [weeklyDays, setWeeklyDays] = useState([]);

  const stepAnim = useRef(new Animated.Value(1)).current;
  const stepTranslateX = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const isTransitioningRef = useRef(false);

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
    progressAnim.setValue(0);
    setStep(0);
    setMood(null);
    setEnergy(50);
    setFocus([]);
    setProductivity(50);
    setMotivation(50);
    setSaving(false);
    setSaveError('');
    setStreak(null);
    setWeeklyDays([]);
    onClose?.();
  };

  const transitionToStep = (nextStep) => {
    if (isTransitioningRef.current || nextStep === step) return;
    const direction = nextStep > step ? 1 : -1;
    isTransitioningRef.current = true;

    Animated.parallel([
      Animated.timing(stepAnim, {
        toValue: 0,
        duration: 95,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(stepTranslateX, {
        toValue: -26 * direction,
        duration: 95,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      stepTranslateX.setValue(28 * direction);
      setStep(nextStep);
      Animated.parallel([
        Animated.timing(stepAnim, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(stepTranslateX, {
          toValue: 0,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        isTransitioningRef.current = false;
      });
    });
  };

  const finish = async () => {
    if (saving || !mood) return;
    triggerImpactHaptic('medium');
    setSaving(true);
    setSaveError('');
    const notes = [
      `Energy: ${energy}/100`,
      `Today's focus: ${focus.join(', ') || 'Not selected'}`,
      `Productivity: ${productivity}/100`,
      `Motivation: ${motivation}/100`,
    ].join('\n');
    try {
      await cycleService.logCycleSymptom({ feeling: mood, notes: `[DAILY_CHECK_IN]\n${notes}`, symptoms: [], isDailyCheckIn: true });
      const streakData = await streakService.getStreakData();
      setStreak(streakData?.appStreak || 1);
      setWeeklyDays(streakData?.weeklyDays || []);
      onComplete?.(streakData);
      triggerNotificationHaptic('success');
      transitionToStep(5);
    } catch (_) {
      triggerNotificationHaptic('warning');
      setSaveError('We couldn’t save your check-in. Please try again.');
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
      return (
        <View style={{ alignItems: 'center', width: '100%' }}>
          <Text style={{ color: palette.subdued, fontSize: 31, lineHeight: 40, textAlign: 'center' }}>How are you</Text>
          <Text style={{ color: palette.ink, fontSize: 34, lineHeight: 43, fontWeight: '800', textAlign: 'center' }}>feeling?</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 48 }}>
            {MOODS.map((item) => {
              const selected = mood === item.label;
              return (
                <TouchableOpacity
                  key={item.label}
                  onPress={() => {
                    triggerImpactHaptic('medium');
                    setMood(item.label);
                  }}
                  accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={item.label} style={{ width: Math.min((width - 80) / 5, 62), height: Math.min((width - 80) / 5, 62), borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? palette.brand : palette.card, borderWidth: selected ? 0 : 1, borderColor: selected ? palette.brand : palette.track }}>
                  <Ionicons name={item.icon} size={26} color={selected ? '#FFFFFF' : palette.ink} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      );
    }
    if (step === 1 || step === 3 || step === 4) {
      const question = step === 1 ? 'How much energy do you feel?' : step === 3 ? 'How productive do you feel?' : 'How motivated do you feel?';
      const value = step === 1 ? energy : step === 3 ? productivity : motivation;
      const update = step === 1 ? setEnergy : step === 3 ? setProductivity : setMotivation;
      return (
        <View style={{ width: '100%' }}>
          <Text style={{ color: palette.ink, fontSize: 32, lineHeight: 42, fontWeight: '800', textAlign: 'center' }}>{question}</Text>
          <TriangularEnergySlider
            value={value}
            onChange={update}
            minColor={palette.brand}
            trackColor={palette.track}
            thumbColor={palette.brand}
            thumbBorderColor={palette.page}
          />
        </View>
      );
    }
    return (
      <View style={{ alignItems: 'center', width: '100%', maxHeight: height * 0.78 }}>
        <Text style={{ color: palette.ink, fontSize: 26, lineHeight: 34, fontWeight: '800', textAlign: 'center' }}>What’s your main focus for today?</Text>
        <Text style={{ color: palette.subdued, fontSize: 16, marginTop: 10, marginBottom: 28 }}>Pick up to 3.</Text>
        <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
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
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={resetAndClose}>
      <View style={{ flex: 1, backgroundColor: palette.page }}>
        <StatusBar barStyle={theme.statusBar} backgroundColor={palette.page} translucent />
        {step !== 5 && (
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
            <Text style={{ color: palette.ink, fontSize: 30, textAlign: 'center', lineHeight: 40, fontWeight: '800' }}>Daily Check-In!</Text>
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
        ) : (
          <>
            <Animated.View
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
              {!!saveError && <Text style={{ color: palette.subdued, fontSize: 13, textAlign: 'center', marginTop: 22 }}>{saveError}</Text>}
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
      </View>
    </Modal>
  );
}
