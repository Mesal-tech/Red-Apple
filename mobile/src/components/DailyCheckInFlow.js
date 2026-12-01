import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { colors } from '../theme/colors';
import cycleService from '../services/cycleService';
import streakService from '../services/streakService';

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
  const setFromX = (x) => {
    if (width) onChange(Math.round(Math.max(0, Math.min(1, x / width)) * 100));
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
        onResponderGrant={(event) => setFromX(event.nativeEvent.locationX)}
        onResponderMove={(event) => setFromX(event.nativeEvent.locationX)}
        style={{ height: 44, justifyContent: 'center', marginTop: 28 }}
      >
        <View style={{ height: 4, borderRadius: 2, backgroundColor: trackColor }}>
          <View style={{ width: `${value}%`, height: '100%', borderRadius: 2, backgroundColor: minColor }} />
        </View>
        <View style={{ position: 'absolute', left: `${value}%`, width: 30, height: 30, borderRadius: 15, backgroundColor: thumbColor, transform: [{ translateX: -15 }] }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
        <Text style={{ color: trackColor, fontSize: 14 }}>Not at all</Text>
        <Text style={{ color: trackColor, fontSize: 14 }}>Very</Text>
      </View>
    </>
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

  const finish = async () => {
    if (saving || !mood) return;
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
      setStep(5);
    } catch (_) {
      setSaveError('We couldn’t save your check-in. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const goNext = () => setStep((current) => Math.min(current + 1, 4));
  const goBack = () => step > 0 ? setStep((current) => current - 1) : resetAndClose();
  const toggleFocus = (item) => setFocus((current) => current.includes(item)
    ? current.filter((entry) => entry !== item)
    : current.length < 3 ? [...current, item] : current);
  const progress = Math.min(step / 5, 1);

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
                <TouchableOpacity key={item.label} onPress={() => setMood(item.label)} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={item.label} style={{ width: Math.min((width - 80) / 5, 62), height: Math.min((width - 80) / 5, 62), borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? palette.brand : palette.card, borderWidth: selected ? 0 : 1, borderColor: selected ? palette.brand : palette.track }}>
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
          <ValueSlider value={value} onChange={update} minColor={palette.brand} trackColor={palette.track} thumbColor={palette.brand} />
        </View>
      );
    }
    return (
      <View style={{ alignItems: 'center', width: '100%', maxHeight: height * 0.78 }}>
        <Text style={{ color: palette.ink, fontSize: 26, lineHeight: 34, fontWeight: '800', textAlign: 'center' }}>What’s your main focus for today?</Text>
        <Text style={{ color: palette.subdued, fontSize: 16, marginTop: 10, marginBottom: 28 }}>Pick up to 3.</Text>
        <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
          {FOCUS_OPTIONS.map(([label, icon]) => {
            const selected = focus.includes(label);
            return (
              <TouchableOpacity key={label} onPress={() => toggleFocus(label)} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} style={{ width: '30%', minWidth: 82, maxWidth: 112, alignItems: 'center' }}>
                <View style={{ width: Math.min((width - 100) / 3.7, 74), height: Math.min((width - 100) / 3.7, 74), borderRadius: 48, backgroundColor: selected ? palette.brand : palette.card, borderWidth: 1, borderColor: selected ? palette.brand : palette.track, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={icon} size={27} color={selected ? '#FFFFFF' : palette.ink} />
                </View>
                <Text numberOfLines={1} style={{ color: selected ? palette.ink : palette.subdued, fontSize: 12, fontWeight: selected ? '700' : '500', marginTop: 8 }}>{label}</Text>
              </TouchableOpacity>
            );
          })}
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
              <View style={{ height: '100%', width: `${progress * 100}%`, backgroundColor: palette.brand }} />
            </View>
            <TouchableOpacity onPress={resetAndClose} accessibilityRole="button" accessibilityLabel="Close check-in" style={{ width: 30, height: 42, justifyContent: 'center', alignItems: 'flex-end' }}>
              <Ionicons name="close" size={25} color={palette.ink} />
            </TouchableOpacity>
          </View>
        )}

        {step === 5 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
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
            <TouchableOpacity onPress={resetAndClose} activeOpacity={0.85} style={{ position: 'absolute', bottom: Math.max(insets.bottom, 16) + 20, left: 24, right: 24, minHeight: 62, borderRadius: 34, backgroundColor: palette.brand, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>Save &amp; Finish</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 80 }}>
              {renderQuestion()}
              {!!saveError && <Text style={{ color: palette.subdued, fontSize: 13, textAlign: 'center', marginTop: 22 }}>{saveError}</Text>}
            </View>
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
