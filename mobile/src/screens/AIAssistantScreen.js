import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Pressable,
  StatusBar,
  Animated,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import DoctorRedVoiceModal from '../components/DoctorRedVoiceModal';
import aiService from '../services/aiService';
import { useAuth } from '../context/AuthContext';
import {
  getHealthProfileSafe,
  getCachedActiveHealthMode,
  getAIChatHistorySafe,
  saveAIChatHistorySafe,
  clearAIChatHistorySafe,
} from '../utils/storage';
import { getUserBookings } from '../services/telemedicineService';
import cycleService from '../services/cycleService';
import { useTheme } from '../context/ThemeContext';

// Keep assistant replies easy to scan without requiring a native Markdown package.
function AssistantReply({ content, color }) {
  const paragraphs = String(content || '').split(/\n\s*\n/).filter(Boolean);

  return (
    <View className="w-full" style={{ gap: 12 }}>
      {paragraphs.map((paragraph, index) => {
        const lines = paragraph.split('\n').filter(Boolean);
        return (
          <View key={`paragraph-${index}`} style={{ gap: 6 }}>
            {lines.map((line, lineIndex) => {
              const isListItem = /^\s*(?:[-*•]|\d+[.)])\s+/.test(line);
              const cleanLine = line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '');
              const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g);
              return (
                <View key={`line-${lineIndex}`} className="flex-row" style={{ alignItems: 'flex-start' }}>
                  {isListItem && <Text style={{ color, fontSize: 16, lineHeight: 25, marginRight: 8 }}>•</Text>}
                  <Text style={{ color, fontSize: 16, lineHeight: 25, flex: 1, letterSpacing: 0.05 }}>
                    {parts.map((part, partIndex) => part.startsWith('**') && part.endsWith('**')
                      ? <Text key={partIndex} style={{ fontWeight: '700' }}>{part.slice(2, -2)}</Text>
                      : <Text key={partIndex}>{part}</Text>)}
                  </Text>
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

export default function AIAssistantScreen({ navigation, route, healthContext = {}, onClose }) {
  const { user } = useAuth();
  const { isDarkMode, theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const menuButtonRef = useRef(null);
  const [menuAnchor, setMenuAnchor] = useState({ top: (insets?.top || 0) + 52, right: 16 });
  const [messages, setMessages] = useState([]);
  const [chatRestored, setChatRestored] = useState(false);
  const handledEntrySeed = useRef(null);
  const [inputText, setInputText] = useState('');
  const [isComposerFocused, setIsComposerFocused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isVoiceChatActive, setIsVoiceChatActive] = useState(false);
  const [showQuickActionSheet, setShowQuickActionSheet] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
  const scrollViewRef = useRef(null);
  const composerInputRef = useRef(null);
  const isComposerExpanded = isComposerFocused || inputText.trim().length > 0;

  const selectedDateKey = route?.params?.selectedDateKey || new Date().toISOString().split('T')[0];

  const [userBookingsList, setUserBookingsList] = useState([]);
  const [cyclePrediction, setCyclePrediction] = useState({});

  // Restore previous AI chat conversations on mount
  useEffect(() => {
    let isMounted = true;
    getAIChatHistorySafe(user?.id).then((saved) => {
      if (isMounted && Array.isArray(saved) && saved.length > 0) {
        setMessages(saved);
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: false });
        }, 120);
      }
    }).finally(() => { if (isMounted) setChatRestored(true); });
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  useEffect(() => {
    const seed = route?.params?.entrySeed;
    if (!chatRestored || !seed || handledEntrySeed.current === seed) return;
    const openings = {
      gentle_checkin: { content: 'Hey, I’m here if you’d like a gentle check-in.', replies: ['I’m doing okay', 'I have a question', 'Just looking around'] },
      playful_checkin: { content: 'Dr. Red here. Want a quick check-in?', replies: ['Let’s do it', 'I have a question', 'Maybe later'] },
      streak_win: { content: 'Nice to see you back. What would feel helpful today?', replies: ['A quick check-in', 'Ask Dr. Red', 'Explore the app'] },
    };
    const opening = openings[seed] || openings.gentle_checkin;
    handledEntrySeed.current = seed;
    setMessages((current) => [...current, { id: `entry_${Date.now()}`, role: 'assistant', content: opening.content, suggestedQuickReplies: opening.replies }]);
    navigation?.setParams?.({ entrySeed: undefined });
  }, [chatRestored, route?.params?.entrySeed, navigation]);

  useEffect(() => {
    let isMounted = true;
    getUserBookings()
      .then((res) => {
        if (isMounted && Array.isArray(res)) setUserBookingsList(res);
      })
      .catch(() => { });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function fetchCycleData() {
      try {
        const stored = (await getHealthProfileSafe()) || user?.health_profile || {};
        const pred = await cycleService.getFertilityPrediction({
          cycleLength: Number(stored.cycleLength || 28),
          periodDuration: Number(stored.periodDuration || 5),
          lastPeriodDate: stored.lastPeriodDate,
        });
        if (isMounted && pred) setCyclePrediction(pred);
      } catch (e) { }
    }
    fetchCycleData();
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  // Support incoming initial queries (e.g. from Home screen "Talk with Dr. Red")
  useEffect(() => {
    if (route?.params?.initialQuery) {
      const q = route.params.initialQuery;
      if (route.params.autoSend) {
        const timer = setTimeout(() => {
          handleSendMessage(q);
        }, 350);
        return () => clearTimeout(timer);
      } else {
        setInputText(q);
      }
    }
  }, [route?.params?.initialQuery, route?.params?.timestamp]);

  useEffect(() => {
    if (!route?.params?.startVoice) return;
    setIsVoiceChatActive(true);
    navigation?.setParams?.({ startVoice: false });
  }, [route?.params?.startVoice, route?.params?.timestamp, navigation]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      const h = e?.endCoordinates?.height || 0;
      setAndroidKeyboardHeight(h);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 60);
    });

    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setAndroidKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Sileo Toaster State & Animation
  const [sileoToast, setSileoToast] = useState({
    visible: false,
    title: 'Connection Issue',
    message: 'There was a problem connecting to the AI. Please try again.',
  });
  const sileoTranslateY = useRef(new Animated.Value(-120)).current;
  const sileoOpacity = useRef(new Animated.Value(0)).current;
  const sileoScale = useRef(new Animated.Value(0.88)).current;
  const sileoTimerRef = useRef(null);

  const hideSileoToast = useCallback(() => {
    if (sileoTimerRef.current) {
      clearTimeout(sileoTimerRef.current);
      sileoTimerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(sileoTranslateY, {
        toValue: -120,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(sileoOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(sileoScale, {
        toValue: 0.9,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setSileoToast((prev) => ({ ...prev, visible: false }));
    });
  }, [sileoTranslateY, sileoOpacity, sileoScale]);

  const showSileoToast = useCallback(
    ({ title = 'Connection Issue', message = 'There was a problem connecting to the AI. Please try again.', duration = 4000 }) => {
      if (sileoTimerRef.current) {
        clearTimeout(sileoTimerRef.current);
      }
      setSileoToast({ visible: true, title, message });

      sileoTranslateY.setValue(-120);
      sileoOpacity.setValue(0);
      sileoScale.setValue(0.88);

      Animated.parallel([
        Animated.spring(sileoTranslateY, {
          toValue: 0,
          friction: 6.5,
          tension: 75,
          useNativeDriver: true,
        }),
        Animated.timing(sileoOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(sileoScale, {
          toValue: 1,
          friction: 6,
          tension: 80,
          useNativeDriver: true,
        }),
      ]).start();

      sileoTimerRef.current = setTimeout(() => {
        hideSileoToast();
      }, duration);
    },
    [sileoTranslateY, sileoOpacity, sileoScale, hideSileoToast]
  );

  const activeMode = getCachedActiveHealthMode() || user?.health_profile?.stage || (user?.pregnancy_mode ? 'pregnancy' : 'cycle');

  const resolvedHealthContext = useMemo(() => {
    return {
      userId: user?.id || user?.user_id,
      activeMode,
      userName: user?.name ? user.name.split(' ')[0] : 'there',
      medicalProfile: {
        reproductiveGoal: user?.health_profile?.reproductiveGoal || 'track_cycle',
        birthControl: user?.health_profile?.birthControl || 'None reported',
        conditions: user?.health_profile?.conditions || [],
        notes: user?.health_profile?.notes || '',
      },
      appointments: userBookingsList.map((b) => ({
        id: b.booking_id,
        doctorId: b.doctor_id,
        doctorName: b.doctor_name,
        doctorSpecialty: b.doctor_specialty,
        scheduledTime: b.scheduled_time,
        consultationType: b.consultation_type,
        status: b.status,
      })),
      cycle: {
        currentCycleDay: cyclePrediction.currentCycleDay || 1,
        cycleLength: user?.health_profile?.cycleLength || 28,
        phaseName: cyclePrediction.currentPhase
          ? cyclePrediction.currentPhase.charAt(0).toUpperCase() + cyclePrediction.currentPhase.slice(1) + ' Phase'
          : 'Menstrual Phase',
        nextPeriodDate: cyclePrediction.nextPeriodStartDate || '',
        ovulationDate: cyclePrediction.estimatedOvulationDate || '',
      },
      ...healthContext,
    };
  }, [user, userBookingsList, cyclePrediction, healthContext, activeMode]);

  const quickPrompts = useMemo(() => [
    { id: 'p1', label: '🩸 Cycle & Fertile Window', prompt: 'When is my next estimated period and peak fertile window?' },
    { id: 'p2', label: '🥑 Pregnancy & Fetal Care', prompt: 'What are essential prenatal milestones, kicks tracking, and nutrition tips?' },
    { id: 'p3', label: '🩺 Doctor Consultation', prompt: 'How do I book or prepare for a consultation with an OB-GYN specialist?' },
    { id: 'p4', label: '🌡️ Hormones & Menopause', prompt: 'What natural remedies help regulate hormonal fluctuations and hot flashes?' },
  ], []);

  const handleSendMessage = async (textToSend) => {
    const userText = (textToSend || inputText).trim();
    if (!userText || isProcessing) return;

    setInputText('');
    setShowQuickActionSheet(false);

    const userMessageId = `user_${Date.now()}`;
    const assistantMessageId = `assistant_${Date.now()}`;

    const newHistory = [
      ...messages.map((m) => (m.suggestedQuickReplies ? { ...m, suggestedQuickReplies: [] } : m)),
      {
        id: userMessageId,
        role: 'user',
        content: userText,
      },
    ];

    setMessages([
      ...newHistory,
      {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        isStreaming: true,
      },
    ]);
    setIsProcessing(true);

    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 80);

    const historyPayload = newHistory.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    aiService.streamChatWithAgent(
      userText,
      historyPayload,
      {
        ...resolvedHealthContext,
        selectedDate: selectedDateKey,
      },
      (accumulatedText) => {
        setIsProcessing(false);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMessageId
              ? { ...m, content: accumulatedText, isStreaming: true }
              : m
          )
        );
        scrollViewRef.current?.scrollToEnd({ animated: true });
      },
      (finalResult) => {
        setIsProcessing(false);
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.id === assistantMessageId
              ? {
                ...m,
                content: finalResult.reply,
                triage: finalResult.triage,
                toolActions: finalResult.toolActions || m.toolActions || [],
                suggestedQuickReplies: finalResult.suggestedQuickReplies || [],
                isAiGenerated: true,
                isStreaming: false,
              }
              : m
          );
          saveAIChatHistorySafe(user?.id, next);
          return next;
        });
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 100);
      },
      (_err) => {
        setIsProcessing(false);
        setInputText(userText);
        setMessages((prev) => {
          const filtered = prev.filter((m) => m.id !== userMessageId && m.id !== assistantMessageId);
          saveAIChatHistorySafe(user?.id, filtered);
          return filtered;
        });
        showSileoToast({
          title: 'Connection Issue',
          message: 'There was a problem connecting to the AI. Please try again.',
        });
      },
      (action) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMessageId
              ? {
                ...m,
                toolActions: m.toolActions ? [...m.toolActions, action] : [action],
              }
              : m
          )
        );
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }
    );
  };

  const handleClearChat = () => {
    clearAIChatHistorySafe(user?.id);
    setMessages([]);
    setShowOptionsMenu(false);
  };

  const shortcutItems = [
    { id: 't1', label: '🩺 Consult an OB-GYN', text: 'I would like to consult an OB-GYN specialist about my reproductive health' },
    { id: 't2', label: '📅 Upcoming appointment', text: 'Do I have any upcoming consultations booked with a specialist?' },
    { id: 't3', label: '📋 Prep visit notes', text: 'Help me prepare questions for my doctor consultation' },
    { id: 'c1', label: '🩸 Period: Light flow', text: 'Period active with light flow' },
    { id: 'c2', label: '🩸 Period: Medium / Heavy', text: 'Period active with medium flow' },
    { id: 'c3', label: '🤕 Cramps', text: 'Lower abdominal cramps' },
    { id: 'c4', label: '🌸 Ovulation pain', text: 'Mild one-sided ovulation cramping' },
    { id: 'k1', label: '🥑 Baby kicks noticed', text: 'Noticed active baby kicks today' },
    { id: 'k2', label: '🤢 Morning sickness', text: 'Experiencing morning sickness and nausea' },
    { id: 'm1', label: '🌡️ Hot flash', text: 'Experiencing intense hot flashes' },
    { id: 'm2', label: '🌙 Night sweats', text: 'Disruptive night sweats' },
    { id: 'w1', label: '⚡ Low energy / Fatigue', text: 'Feeling drained with low energy' },
    { id: 'w2', label: '🤕 Headache', text: 'Throbbing headache' },
    { id: 'w3', label: '😊 Calm & happy', text: 'Feeling calm, happy, and energized' },
  ];

  const handleBack = () => {
    if (onClose) {
      onClose();
    } else if (navigation?.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else if (navigation?.navigate) {
      navigation.navigate('Home');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle={theme.statusBar} backgroundColor="transparent" translucent={true} />

      {/* Sileo Toast Banner */}
      {sileoToast.visible && (
        <Animated.View
          className="absolute top-12 left-4 right-4 z-50 shadow-lg"
          style={{
            opacity: sileoOpacity,
            transform: [{ translateY: sileoTranslateY }, { scale: sileoScale }],
          }}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={hideSileoToast}
            className="flex-row items-center bg-gray-900 rounded-2xl p-3.5 border border-gray-700/60 shadow-xl"
          >
            <View className="w-8 h-8 rounded-full bg-red-950 items-center justify-center mr-3 border border-red-500/30">
              <Ionicons name="cloud-offline" size={17} color="#EF4444" />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-bold text-white">{sileoToast.title}</Text>
              <Text className="text-[11px] text-gray-300 mt-0.5" numberOfLines={2}>
                {sileoToast.message}
              </Text>
            </View>
            <TouchableOpacity onPress={hideSileoToast} className="p-1 ml-2">
              <Ionicons name="close" size={16} color="rgba(255, 255, 255, 0.6)" />
            </TouchableOpacity>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Header Bar */}
      <View
        className="flex-row items-center justify-between px-4 py-3"
        style={{
          backgroundColor: theme.background,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: theme.subtleSurface,
            borderColor: theme.cardBorder,
            borderWidth: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onPress={handleBack}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={19} color={theme.textPrimary} />
        </TouchableOpacity>

        <Text className="text-[15px] font-semibold" style={{ color: theme.textPrimary }}>
          Dr. Red
        </Text>

        <TouchableOpacity
          ref={menuButtonRef}
          activeOpacity={0.7}
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: theme.subtleSurface,
            borderColor: theme.cardBorder,
            borderWidth: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onPress={() => {
            if (showOptionsMenu) {
              setShowOptionsMenu(false);
              return;
            }
            if (menuButtonRef.current?.measureInWindow) {
              menuButtonRef.current.measureInWindow((x, y, width, height) => {
                if (typeof y === 'number' && typeof height === 'number') {
                  setMenuAnchor({
                    top: y + height + 8,
                    right: Math.max(16, windowWidth - (x + width)),
                  });
                }
                setShowOptionsMenu(true);
              });
            } else {
              setShowOptionsMenu(true);
            }
          }}
          accessibilityLabel="Options menu"
        >
          <Ionicons name="ellipsis-horizontal" size={18} color={theme.textPrimary} />
        </TouchableOpacity>
      </View>

      <Modal
        transparent
        statusBarTranslucent
        visible={showOptionsMenu}
        animationType="fade"
        onRequestClose={() => setShowOptionsMenu(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.14)' }}
          onPress={() => setShowOptionsMenu(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: menuAnchor.top,
              right: menuAnchor.right,
              width: 216,
              borderRadius: 16,
              overflow: 'hidden',
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              borderWidth: 1,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: isDarkMode ? 0.35 : 0.12,
              shadowRadius: 16,
              elevation: 10,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleClearChat}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 14,
                paddingVertical: 13,
              }}
            >
              <Ionicons name="refresh-outline" size={17} color={theme.textSecondary} />
              <Text style={{ fontSize: 14, fontWeight: '600', color: theme.textPrimary }}>
                Clear conversation
              </Text>
            </TouchableOpacity>

            <View style={{ height: 1, backgroundColor: theme.divider }} />

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                setShowOptionsMenu(false);
                navigation?.navigate('Telemed');
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 14,
                paddingVertical: 13,
              }}
            >
              <Ionicons name="videocam-outline" size={17} color={theme.textSecondary} />
              <Text style={{ fontSize: 14, fontWeight: '600', color: theme.textPrimary }}>
                Consult a doctor
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Main Chat Thread */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
        style={Platform.OS === 'android' && androidKeyboardHeight > 0 ? { paddingBottom: androidKeyboardHeight } : {}}
      >
        {messages.length === 0 ? (
          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ paddingTop: 28, paddingBottom: 30 }}
            showsVerticalScrollIndicator={false}
          >
            <Text className="text-[26px] font-bold tracking-tight" style={{ color: theme.textPrimary, letterSpacing: -0.6 }}>
              Your health, with more clarity.
            </Text>
            <Text className="text-[15px] mt-2 leading-6" style={{ color: theme.textSecondary }}>
              Ask Dr. Red about your cycle, symptoms, pregnancy, or reproductive wellness.
            </Text>

            <View className="w-full mt-8">
              <Text className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: theme.textSecondary }}>
                Suggested topics
              </Text>
              <View
                className="rounded-2xl overflow-hidden border"
                style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
              >
                {quickPrompts.map((p, idx) => (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.75}
                    className="flex-row items-center justify-between px-4 py-3.5"
                    style={idx < quickPrompts.length - 1 ? { borderBottomWidth: 1, borderBottomColor: theme.cardBorder } : undefined}
                    onPress={() => handleSendMessage(p.prompt)}
                  >
                    <View className="flex-1 pr-3">
                      <Text className="text-sm font-semibold" style={{ color: theme.textPrimary }}>{p.label}</Text>
                      <Text className="text-xs mt-0.5 leading-4" style={{ color: theme.textSecondary }} numberOfLines={1}>
                        {p.prompt}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>
        ) : (
          /* Conversation Thread */
          <ScrollView
            ref={scrollViewRef}
            className="flex-1 px-5"
            contentContainerStyle={{ paddingTop: 22, paddingBottom: 30 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.map((item, index) => {
              const isLatestAssistant =
                index ===
                messages
                  .map((m, idx) => (m.role === 'assistant' ? idx : -1))
                  .filter((idx) => idx !== -1)
                  .pop();

              return (
                <View
                  key={item.id}
                  className="mb-5"
                  style={{ width: '100%', alignItems: item.role === 'assistant' ? 'flex-start' : 'flex-end' }}
                >
                  {item.role === 'assistant' ? (
                    <View className="items-start w-full">
                      {item.content ? (
                        <AssistantReply content={item.content} color={theme.textPrimary} />
                      ) : (
                        <View className="flex-row items-center gap-2 py-2">
                          <ActivityIndicator size="small" color="#DC2626" />
                          <Text className="text-sm font-medium" style={{ color: theme.textSecondary }}>Dr. Red is thinking</Text>
                        </View>
                      )}

                      {/* Production Agent Action Cards */}
                      {item.toolActions && item.toolActions.length > 0 && (
                        <View className="w-full mt-2 gap-2">
                          {item.toolActions.map((action, actIdx) => {
                            if (action.tool === 'log_symptoms') {
                              const symptomsList = Array.isArray(action.args?.symptoms) ? action.args.symptoms : [];
                              const flow = action.args?.flowIntensity;
                                return (
                                  <View
                                    key={action.id || `act_${actIdx}`}
                                    className="rounded-2xl p-3.5 w-full border"
                                    style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
                                  >
                                    <View className="flex-row items-center justify-between mb-1.5">
                                      <View className="flex-row items-center gap-2">
                                        <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                                        <Text className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                                          Logged to health tracker
                                        </Text>
                                      </View>
                                      <Text className="text-[11px] font-medium" style={{ color: theme.textSecondary }}>Today</Text>
                                    </View>

                                    {symptomsList.length > 0 && (
                                      <View className="flex-row flex-wrap gap-1.5 mt-1.5">
                                        {symptomsList.map((symp, sIdx) => (
                                          <View key={sIdx} className="rounded-lg px-2.5 py-1 border" style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}>
                                            <Text className="text-[11px] font-medium capitalize" style={{ color: theme.textPrimary }}>{symp}</Text>
                                          </View>
                                        ))}
                                        {flow && flow !== 'None' && (
                                          <View className="rounded-lg px-2.5 py-1 border" style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}>
                                            <Text className="text-[11px] font-semibold" style={{ color: '#DC2626' }}>{flow} flow</Text>
                                          </View>
                                        )}
                                      </View>
                                    )}

                                    {action.args?.notes ? (
                                      <Text className="text-xs mt-2" style={{ color: theme.textSecondary }} numberOfLines={2}>
                                        “{action.args.notes}”
                                      </Text>
                                    ) : null}

                                    <TouchableOpacity
                                      activeOpacity={0.75}
                                      className="mt-2.5 pt-2.5 flex-row items-center justify-between"
                                      style={{ borderTopWidth: 1, borderTopColor: theme.cardBorder }}
                                      onPress={() => navigation?.navigate('CycleTracking')}
                                    >
                                      <Text className="text-xs font-semibold" style={{ color: theme.textPrimary }}>View cycle calendar</Text>
                                      <Ionicons name="chevron-forward" size={14} color={theme.textSecondary} />
                                    </TouchableOpacity>
                                  </View>
                                );
                            }

                            if (action.tool === 'find_available_doctors') {
                              const doctors = action.result?.doctors || [];
                              return (
                                <View
                                  key={action.id || `act_${actIdx}`}
                                  className="rounded-2xl p-3.5 w-full border"
                                  style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
                                >
                                  <View className="flex-row items-center justify-between mb-2 pb-2" style={{ borderBottomWidth: 1, borderBottomColor: theme.cardBorder }}>
                                    <View className="flex-row items-center gap-1.5">
                                      <Ionicons name="medical-outline" size={15} color={theme.textPrimary} />
                                      <Text className="text-xs font-bold" style={{ color: theme.textPrimary }}>Verified specialists</Text>
                                    </View>
                                    <Text className="text-[11px] font-medium" style={{ color: theme.textSecondary }}>Telemedicine</Text>
                                  </View>

                                  {doctors.length === 0 ? (
                                    <Text className="text-xs py-1" style={{ color: theme.textSecondary }}>No specialists found matching criteria.</Text>
                                  ) : (
                                    doctors.slice(0, 3).map((doc, docIdx) => (
                                      <View
                                        key={doc.doctorId || `doc_${docIdx}`}
                                        className="rounded-xl p-3 mb-2 last:mb-0 border"
                                        style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}
                                      >
                                        <View className="flex-row items-center justify-between">
                                          <View className="flex-1 pr-2">
                                            <Text className="text-xs font-bold" style={{ color: theme.textPrimary }}>{doc.name}</Text>
                                            <Text className="text-[11px] font-medium mt-0.5" style={{ color: theme.textSecondary }}>{doc.specialty}</Text>
                                            <Text className="text-[11px] mt-0.5" style={{ color: theme.textSecondary }} numberOfLines={1}>
                                              {doc.hospital || 'Accredited Hospital'} • ★ {doc.rating || '4.9'}
                                            </Text>
                                            <Text className="text-xs font-semibold mt-1" style={{ color: theme.textPrimary }}>
                                              ₦{Number(doc.feeNgn || 15000).toLocaleString()}
                                            </Text>
                                          </View>
                                          <TouchableOpacity
                                            activeOpacity={0.8}
                                            className="px-3.5 py-2 rounded-full"
                                            style={{ backgroundColor: '#DC2626' }}
                                            onPress={() => navigation?.navigate('Telemed', { selectedDoctorId: doc.doctorId })}
                                          >
                                            <Text className="text-xs font-semibold text-white">Consult</Text>
                                          </TouchableOpacity>
                                        </View>
                                      </View>
                                    ))
                                  )}
                                </View>
                              );
                            }

                            if (action.tool === 'set_reminder') {
                              const trigTime = action.args?.remindAt;
                              let formattedTime = trigTime;
                              try {
                                const d = new Date(trigTime);
                                if (!isNaN(d.getTime())) {
                                  formattedTime = d.toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  });
                                }
                              } catch { }

                              return (
                                <View
                                  key={action.id || `act_${actIdx}`}
                                  className="rounded-2xl p-3.5 w-full border"
                                  style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
                                >
                                  <View className="flex-row items-center justify-between mb-1">
                                    <View className="flex-row items-center gap-2">
                                      <Ionicons name="notifications-outline" size={16} color={theme.textPrimary} />
                                      <Text className="text-xs font-bold" style={{ color: theme.textPrimary }}>Reminder scheduled</Text>
                                    </View>
                                    <Text className="text-[11px] font-medium capitalize" style={{ color: theme.textSecondary }}>{action.args?.type || 'Medication'}</Text>
                                  </View>
                                  <Text className="text-xs font-medium mt-1" style={{ color: theme.textPrimary }}>
                                    “{action.args?.message || 'Check-in reminder'}”
                                  </Text>
                                  <Text className="text-[11px] mt-1" style={{ color: theme.textSecondary }}>
                                    {formattedTime}
                                  </Text>
                                </View>
                              );
                            }

                            if (action.tool === 'get_cycle_history') {
                              return (
                                <View
                                  key={action.id || `act_${actIdx}`}
                                  className="rounded-xl p-3 w-full flex-row items-center justify-between border"
                                  style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}
                                >
                                  <View className="flex-row items-center gap-2">
                                    <Ionicons name="analytics-outline" size={15} color={theme.textSecondary} />
                                    <Text className="text-xs font-medium" style={{ color: theme.textPrimary }}>
                                      Retrieved {action.result?.totalLogs || 0} cycle records ({action.args?.days || 60} days)
                                    </Text>
                                  </View>
                                </View>
                              );
                            }

                            if (action.tool === 'book_consultation') {
                              const isSuccess = action.result?.success;
                              return (
                                <View
                                  key={action.id || `act_${actIdx}`}
                                  className="rounded-2xl p-3.5 w-full border"
                                  style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
                                >
                                  <View className="flex-row items-center gap-1.5 mb-1">
                                    <Ionicons
                                      name={isSuccess ? 'checkmark-circle' : 'alert-circle'}
                                      size={16}
                                      color={isSuccess ? '#16A34A' : '#D97706'}
                                    />
                                    <Text className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                                      {isSuccess ? 'Consultation confirmed' : 'Consultation needs confirmation'}
                                    </Text>
                                  </View>
                                  <Text className="text-xs leading-5" style={{ color: theme.textSecondary }}>
                                    {action.result?.message || (isSuccess ? 'Your appointment has been booked.' : 'Please confirm your appointment.')}
                                  </Text>
                                </View>
                              );
                            }

                            return null;
                          })}
                        </View>
                      )}

                      {(item.triage?.suggestTelemedicine || item.triage?.emergencyCare) && (
                        <View className="mt-2.5 rounded-2xl p-3.5 w-full border" style={{ backgroundColor: theme.card, borderColor: '#DC2626' }}>
                          <View className="flex-row items-center gap-1.5 mb-1">
                            <Ionicons name="warning-outline" size={16} color="#DC2626" />
                            <Text className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                              {item.triage.emergencyCare ? 'Urgent medical attention' : 'Clinical advisory'}
                            </Text>
                          </View>
                          <Text className="text-xs leading-5 font-medium" style={{ color: theme.textSecondary }}>
                            {item.triage.warningNote ||
                              (item.triage.emergencyCare
                                ? 'Please go immediately to the nearest hospital emergency room or call emergency services (112).'
                                : 'Your symptoms indicate noticeable discomfort. Please consider consulting an OB-GYN specialist.')}
                          </Text>
                          {item.triage.emergencyCare ? (
                            <View className="mt-2.5 flex-row items-center justify-center gap-1.5 bg-red-600 py-2.5 rounded-full">
                              <Ionicons name="call-outline" size={15} color="#FFFFFF" />
                              <Text className="text-xs font-semibold text-white">Call emergency services (112)</Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              activeOpacity={0.85}
                              className="mt-2.5 flex-row items-center justify-center gap-1.5 py-2.5 rounded-full"
                              style={{ backgroundColor: '#DC2626' }}
                              onPress={() => navigation?.navigate('Telemed')}
                            >
                              <Ionicons name="videocam-outline" size={15} color="#FFFFFF" />
                              <Text className="text-xs font-semibold text-white">Consult a doctor</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}

                      {item.suggestedQuickReplies &&
                        item.suggestedQuickReplies.length > 0 &&
                        isLatestAssistant &&
                        !isProcessing && (
                          <View className="flex-row flex-wrap gap-1.5 mt-2.5">
                            {item.suggestedQuickReplies.map((qr, idx) => (
                              <TouchableOpacity
                                key={idx}
                                activeOpacity={0.7}
                                className="rounded-full px-3.5 py-1.5 border"
                                style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}
                                onPress={() => handleSendMessage(qr)}
                              >
                                <Text className="text-xs font-medium" style={{ color: theme.textPrimary }}>{qr}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                    </View>
                  ) : (
                    <View className="items-end max-w-[85%] self-end">
                      <View
                        className="rounded-[24px] px-4 py-3"
                        style={{
                          backgroundColor: isDarkMode ? '#2B2B2B' : '#F0EDEA',
                          borderTopRightRadius: 8,
                        }}
                      >
                        <Text className="text-[16px] leading-6 font-normal" style={{ color: theme.textPrimary }}>
                          {item.content}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}

            {isProcessing && !messages.some((m) => m.isStreaming) && (
              <View className="flex-row items-center gap-2 px-1 py-2 self-start">
                <ActivityIndicator size="small" color="#DC2626" />
                <Text className="text-sm font-medium" style={{ color: theme.textSecondary }}>Dr. Red is thinking</Text>
              </View>
            )}
          </ScrollView>
        )}

        {/* Compact idle composer expands into a full writing surface on focus. */}
        <View
          className="px-4 pt-2"
          style={{ backgroundColor: theme.background, paddingBottom: 22 }}
        >
          <View className="flex-row items-end gap-2.5">
            <View
              className="flex-1 rounded-[28px] px-3"
              style={{
                backgroundColor: isComposerExpanded
                  ? (isDarkMode ? '#202124' : '#F1EFEC')
                  : (isDarkMode ? '#202124' : '#F3F1EF'),
                borderColor: isComposerFocused ? (isDarkMode ? '#7F3437' : '#E7B7B3') : theme.cardBorder,
                borderWidth: 1,
                paddingTop: isComposerExpanded ? 9 : 4,
                paddingBottom: isComposerExpanded ? 8 : 4,
                shadowColor: '#142033',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: isDarkMode ? 0 : (isComposerFocused ? 0.1 : 0.055),
                shadowRadius: isComposerFocused ? 15 : 10,
                elevation: isDarkMode ? 0 : (isComposerFocused ? 3 : 1),
              }}
            >
              <View className="flex-row items-center">
                <TextInput
                  ref={composerInputRef}
                  className="flex-1 text-base px-2 py-2"
                  style={{
                    color: theme.textPrimary,
                    minHeight: 44,
                    maxHeight: isComposerExpanded ? 112 : 48,
                    lineHeight: 23,
                    fontSize: isComposerExpanded ? 16 : 15,
                    paddingTop: 10,
                    paddingBottom: 8,
                  }}
                  placeholder="Ask a follow-up..."
                  placeholderTextColor={isDarkMode ? '#8B8B91' : '#8A8B90'}
                  value={inputText}
                  onChangeText={setInputText}
                  onFocus={() => setIsComposerFocused(true)}
                  onBlur={() => setTimeout(() => setIsComposerFocused(false), 100)}
                  multiline
                  scrollEnabled={isComposerExpanded}
                  textAlignVertical="top"
                  returnKeyType="default"
                  blurOnSubmit={false}
                  accessibilityLabel="Message Dr. Red"
                />

                {!isComposerExpanded && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setIsVoiceChatActive(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Talk with Dr. Red"
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: isVoiceChatActive ? '#DC2626' : (isDarkMode ? '#2B2B2B' : '#FCE3E1'),
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <View className="flex-row items-center justify-center gap-[2px]" style={{ height: 20, width: 20 }}>
                      {[7, 13, 18, 11, 6].map((barHeight, index) => (
                        <View
                          key={index}
                          style={{
                            width: 2.5,
                            height: barHeight,
                            borderRadius: 2,
                            backgroundColor: isVoiceChatActive ? '#FFFFFF' : '#D84440',
                          }}
                        />
                      ))}
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {isComposerExpanded && (
                <View className="flex-row items-center justify-between pt-1">
                  <View className="flex-row items-center gap-2">
                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: isDarkMode ? '#2B2B2B' : '#FFFFFF',
                        borderColor: theme.cardBorder,
                        borderWidth: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      onPress={() => setShowQuickActionSheet(true)}
                      accessibilityRole="button"
                      accessibilityLabel="Open health shortcuts"
                    >
                      <Ionicons name="add" size={21} color={theme.textPrimary} />
                    </TouchableOpacity>
                  </View>

                  <View className="flex-row items-center gap-2">
                    {inputText.trim().length > 0 ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleSendMessage()}
                        accessibilityRole="button"
                        accessibilityLabel="Send message"
                        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: isDarkMode ? '#F5F5F5' : '#202124', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Ionicons name="arrow-up" size={19} color={isDarkMode ? '#202124' : '#FFFFFF'} />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => setIsVoiceChatActive(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Talk with Dr. Red"
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: isVoiceChatActive ? '#DC2626' : (isDarkMode ? '#2B2B2B' : '#FCE3E1'),
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <View className="flex-row items-center justify-center gap-[2px]" style={{ height: 20, width: 20 }}>
                          {[7, 13, 18, 11, 6].map((barHeight, index) => (
                            <View
                              key={index}
                              style={{
                                width: 2.5,
                                height: barHeight,
                                borderRadius: 2,
                                backgroundColor: isVoiceChatActive ? '#FFFFFF' : '#D84440',
                              }}
                            />
                          ))}
                        </View>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Quick Health Shortcuts Modal */}
      {showQuickActionSheet && (
        <Modal
          transparent={true}
          animationType="fade"
          visible={showQuickActionSheet}
          onRequestClose={() => setShowQuickActionSheet(false)}
        >
          <TouchableOpacity
            className="flex-1 bg-black/60 justify-end"
            activeOpacity={1}
            onPress={() => setShowQuickActionSheet(false)}
          >
            <View
              className="rounded-t-3xl p-5 shadow-2xl max-h-[60%]"
              style={{
                backgroundColor: theme.card,
                borderTopColor: theme.cardBorder,
                borderTopWidth: 1,
              }}
            >
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-base font-extrabold" style={{ color: theme.textPrimary }}>Quick Health Shortcuts</Text>
                <TouchableOpacity onPress={() => setShowQuickActionSheet(false)} className="p-1">
                  <Ionicons name="close" size={20} color={theme.textPrimary} />
                </TouchableOpacity>
              </View>
              <Text className="text-xs mb-4" style={{ color: theme.textSecondary }}>
                Tap to inject a symptom or question directly into your conversation:
              </Text>

              <ScrollView showsVerticalScrollIndicator={false}>
                <View className="flex-row flex-wrap gap-2 pb-6">
                  {shortcutItems.map((chip) => (
                    <TouchableOpacity
                      key={chip.id}
                      activeOpacity={0.7}
                      className="rounded-2xl px-3.5 py-2.5"
                      style={{
                        backgroundColor: isDarkMode ? '#212121' : '#F9FAFB',
                        borderColor: theme.cardBorder,
                        borderWidth: 1,
                      }}
                      onPress={() => {
                        setShowQuickActionSheet(false);
                        handleSendMessage(chip.text);
                      }}
                    >
                      <Text className="text-xs font-semibold" style={{ color: theme.textPrimary }}>{chip.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Doctor Red AI Clinical Voice Companion Modal */}
      <DoctorRedVoiceModal
        visible={isVoiceChatActive}
        onClose={() => setIsVoiceChatActive(false)}
        onOpenQuickActions={() => {
          setIsVoiceChatActive(false);
          setShowQuickActionSheet(true);
        }}
        healthContext={resolvedHealthContext}
        user={user}
        messages={messages}
        setMessages={setMessages}
        selectedDateKey={selectedDateKey}
      />
    </SafeAreaView>
  );
}
