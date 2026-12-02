import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AppBottomSheet from './AppBottomSheet';
import streakService from '../services/streakService';
import { useTheme } from '../context/ThemeContext';

/**
 * Reusable Streak Modal Component
 * Displays the unified health check-in streak and consistency summary.
 */
export default function StreakModal({
  visible = false,
  onClose,
  initialStreakData = null,
}) {
  const { isDarkMode, theme } = useTheme();
  const [streakData, setStreakData] = useState({
    appStreak: 0,
    longestAppStreak: 0,
    weeksInRow: 0,
    daysThisYear: 0,
    ...(initialStreakData || {}),
  });

  const [showWhyStreaksModal, setShowWhyStreaksModal] = useState(false);

  useEffect(() => {
    if (initialStreakData) {
      setStreakData((prev) => ({ ...prev, ...initialStreakData }));
    }
  }, [initialStreakData]);

  useEffect(() => {
    if (visible && typeof streakService?.getStreakData === 'function') {
      let isMounted = true;
      streakService
        .getStreakData()
        .then((data) => {
          if (isMounted && data) {
            setStreakData((prev) => ({
              ...prev,
              appStreak: data.appStreak ?? prev.appStreak,
              longestAppStreak: data.longestAppStreak ?? prev.longestAppStreak,
              weeksInRow: data.weeksInRow ?? prev.weeksInRow,
              daysThisYear: data.daysThisYear ?? prev.daysThisYear,
            }));
          }
        })
        .catch(() => {});
      return () => {
        isMounted = false;
      };
    }
  }, [visible]);

  const handleShare = async () => {
    try {
      await Share.share({
        title: 'Red Apple Health Streak',
        message: `I'm on a ${streakData.appStreak}-day streak tracking my health in Red Apple.`,
      });
    } catch (_) {}
  };

  const accentColor = isDarkMode ? '#F87171' : '#A52B39';

  return (
    <>
      {/* Bottom Sheet: Streak Details */}
      <AppBottomSheet
        visible={visible}
        onClose={onClose}
        showHandle={true}
        showCloseChevron={true}
        scrollable={true}
        title="Health Streak"
        subtitle="Daily check-ins build clearer cycle insights."
        headerLeft={
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setShowWhyStreaksModal(true)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Why Streaks?"
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="help-circle-outline" size={22} color={theme.textSecondary} />
          </TouchableOpacity>
        }
        headerRight={
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleShare}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Share streak"
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="share-outline" size={21} color={theme.textSecondary} />
          </TouchableOpacity>
        }
      >
        {/* Focal Streak Count */}
        <View className="items-center pt-4 pb-6">
          <View className="flex-row items-center gap-2">
            <Ionicons name="flash" size={28} color={accentColor} />
            <Text
              style={{
                fontSize: 44,
                fontWeight: '800',
                letterSpacing: -1.5,
                color: theme.textPrimary,
              }}
            >
              {streakData.appStreak}
            </Text>
          </View>
          <Text
            style={{
              fontSize: 14,
              fontWeight: '600',
              color: theme.textSecondary,
              marginTop: 2,
            }}
          >
            {streakData.appStreak === 1 ? 'day in a row' : 'days in a row'}
          </Text>
        </View>

        {/* Clean 3-Column Summary */}
        <View
          style={{
            flexDirection: 'row',
            borderTopWidth: 1,
            borderTopColor: theme.divider,
            paddingTop: 18,
            paddingBottom: 12,
          }}
        >
          <View className="flex-1 items-center">
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.textPrimary }}>
              {streakData.longestAppStreak}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
              Best streak
            </Text>
          </View>

          <View style={{ width: 1, backgroundColor: theme.divider }} />

          <View className="flex-1 items-center">
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.textPrimary }}>
              {streakData.weeksInRow}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
              {streakData.weeksInRow === 1 ? 'Week' : 'Weeks'}
            </Text>
          </View>

          <View style={{ width: 1, backgroundColor: theme.divider }} />

          <View className="flex-1 items-center">
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.textPrimary }}>
              {streakData.daysThisYear}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
              This year
            </Text>
          </View>
        </View>
      </AppBottomSheet>

      {/* Why Streaks Explanation Bottom Sheet */}
      <AppBottomSheet
        visible={showWhyStreaksModal}
        onClose={() => setShowWhyStreaksModal(false)}
        showHandle={true}
        showCloseChevron={true}
        title="How streaks work"
      >
        <View className="items-center pt-2 pb-4 px-2">
          <Text
            style={{
              fontSize: 14,
              lineHeight: 21,
              textAlign: 'center',
              color: theme.textSecondary,
              marginBottom: 22,
            }}
          >
            Your streak grows each day you log your cycle, record symptoms, or check in with Dr. Red. Simply opening the app does not count.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            className="w-full h-[54px] rounded-full items-center justify-center"
            style={{ backgroundColor: isDarkMode ? '#A52B39' : '#101B1A' }}
            onPress={() => setShowWhyStreaksModal(false)}
          >
            <Text className="text-sm font-bold text-white">Got it</Text>
          </TouchableOpacity>
        </View>
      </AppBottomSheet>
    </>
  );
}
