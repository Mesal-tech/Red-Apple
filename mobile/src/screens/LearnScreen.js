import React, { useState, useEffect } from 'react';
import {
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StatusBar,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { getEducationArticles } from '../services/educationService';
import EducationArticleModals from '../components/EducationArticleModals';
import LessonCollectionFlow from '../components/LessonCollectionFlow';

const STATUSBAR_HEIGHT =
  Platform.OS === 'android'
    ? (StatusBar.currentHeight || 28)
    : 44;

const ALL_ARTICLES = [
  {
    id: '1',
    title: 'Sex for Pregnancy Guide',
    category: 'FERTILITY',
    readTime: '4 min read',
    readers: '14.8k',
    author: 'Clinical Review Board • Fertility Care',
    summary: 'The best days for intimacy when you are trying to conceive.',
    bullets: [
      'Track ovulation with morning body temp and test strips.',
      'Your highest chance of getting pregnant is 1–2 days before ovulation.',
      'Stay hydrated and keep stress levels manageable.',
    ],
    thumbnail: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=800&q=80',
    featured: true,
  },
  {
    id: '2',
    title: 'Early Signs of Pregnancy',
    category: 'PREGNANCY',
    readTime: '5 min read',
    readers: '11.2k',
    author: 'Obstetrics & Gynecology Editorial Team',
    summary: 'Recognizing early body changes in the first few weeks of pregnancy.',
    bullets: [
      'Spotting vs your regular period: how to tell the difference.',
      'Hormone changes causing tiredness and tender breasts.',
      'The best time to take a home pregnancy test for accurate results.',
    ],
    thumbnail: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: '3',
    title: 'How to Get Pregnant Faster',
    category: 'CONCEPTION',
    readTime: '6 min read',
    readers: '16.5k',
    author: 'Reproductive Endocrinology Advisory',
    summary: 'Practical tips on cycle tracking, healthy lifestyle habits, and timing intimacy.',
    bullets: [
      'Understanding discharge changes when you are most fertile.',
      'Taking essential prenatal vitamins like Folic Acid early.',
      'Sharing fertile window updates with your partner in Red Apple.',
    ],
    thumbnail: 'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: '4',
    title: 'Vaginal Discharge Color Guide',
    category: 'HEALTH GUIDE',
    readTime: '3 min read',
    readers: '9.3k',
    author: 'Maternal-Fetal Clinical Team',
    summary: 'Your daily discharge is a healthy signal that changes naturally with your cycle.',
    bullets: [
      'Clear & stretchy (like egg white): Your most fertile days.',
      'Creamy & white: Normal discharge after ovulation (pre-period).',
      'Thick, clumpy white with itching: Worth checking with a doctor for a yeast infection.',
    ],
    thumbnail: 'https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: '5',
    title: '9 Life-Changing Wellness Tips',
    category: 'WELLNESS',
    readTime: '5 min read',
    readers: '11.1k',
    author: 'Maya Lin • Holistic Women Health Coach',
    summary: 'Daily self-care habits to help you reduce stress and ease hormone swings.',
    bullets: [
      'Get extra restful sleep the week before your period.',
      'Eat nourishing foods like fish, berries, beans, and dark greens.',
      'Choose gentle walking or stretching over intense workouts when feeling crampy.',
    ],
    thumbnail: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: '6',
    title: 'Cycle Syncing: Nutrition & Exercise',
    category: 'CYCLE',
    readTime: '4 min read',
    readers: '13.4k',
    author: 'Dr. Sarah Mitchell • OB-GYN',
    summary: 'Aligning your workouts and meals with your 4 cycle phases.',
    bullets: [
      'Follicular Phase: Higher energy, great for cardio & fresh salads.',
      'Ovulatory Phase: Peak strength, HIIT & antioxidant-rich foods.',
      'Luteal Phase: Magnesium-rich seeds & restorative pilates.',
    ],
    thumbnail: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80',
  },
];

export default function LearnScreen({ navigation }) {
  const { isDarkMode, theme } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const layoutWidth = Math.min(windowWidth, 1100);
  const [articles, setArticles] = useState(ALL_ARTICLES);
  const [selectedCategory, setSelectedCategory] = useState('Check-Ins');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [selectedArticle, setSelectedArticle] = useState(null);
  const [isFullReadingMode, setIsFullReadingMode] = useState(false);
  const [isCollectionOpen, setIsCollectionOpen] = useState(false);
  const [collectionStartScreen, setCollectionStartScreen] = useState('collection');
  const [activeLessonKey, setActiveLessonKey] = useState(null);
  const [completedChapters, setCompletedChapters] = useState([]);

  useEffect(() => {
    let isMounted = true;
    async function loadArticles() {
      try {
        const live = await getEducationArticles();
        if (isMounted && Array.isArray(live) && live.length > 0) {
          const formatted = live.map((art, idx) => ({
            id: art.id || `live_${idx}`,
            title: art.title,
            category: art.category ? art.category.toUpperCase() : 'GENERAL',
            readTime: art.read_time_minutes ? `${art.read_time_minutes} min read` : '4 min read',
            readers: `${(10 + (idx % 8)).toFixed(1)}k`,
            author: art.author_role || 'Medical Review Board',
            summary: art.summary,
            bullets: [
              'Evidence-based clinical insights.',
              'Verified by licensed healthcare specialists.',
            ],
            thumbnail: art.cover_image_url || ALL_ARTICLES[idx % ALL_ARTICLES.length].thumbnail,
            content: art.content,
            featured: idx === 0,
          }));
          setArticles(formatted);
        }
      } catch (_) {}
    }
    loadArticles();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const live = await getEducationArticles();
      if (Array.isArray(live) && live.length > 0) {
        const formatted = live.map((art, idx) => ({
          id: art.id || `live_${idx}`,
          title: art.title,
          category: art.category ? art.category.toUpperCase() : 'GENERAL',
          readTime: art.read_time_minutes ? `${art.read_time_minutes} min read` : '4 min read',
          readers: `${(10 + (idx % 8)).toFixed(1)}k`,
          author: art.author_role || 'Medical Review Board',
          summary: art.summary,
          bullets: [
            'Evidence-based clinical insights.',
            'Verified by licensed healthcare specialists.',
          ],
          thumbnail: art.cover_image_url || ALL_ARTICLES[idx % ALL_ARTICLES.length].thumbnail,
          content: art.content,
          featured: idx === 0,
        }));
        setArticles(formatted);
      }
    } catch (_) {}
    setIsRefreshing(false);
  };

  const handleOpenArticle = (item) => {
    setSelectedArticle({
      title: item.title,
      category: item.category,
      readTime: item.readTime,
      author: item.author,
      summary: item.summary,
      bulletPoints: item.bullets,
      fullText: item.content || item.summary,
      thumbnail: item.thumbnail,
    });
    setIsFullReadingMode(false);
  };

  const background = theme.background;
  const card = theme.card;
  const secondaryCard = isDarkMode ? '#303030' : '#171717';
  const sectionCard = isDarkMode ? '#1B1B1B' : '#171717';
  const mainText = theme.textPrimary;
  const mutedText = theme.textMuted;
  const referenceCategories = [
    { label: 'Check-Ins', icon: 'checkbox-outline', category: 'ALL' },
    { label: 'Daily Essentials', icon: 'leaf-outline', category: 'WELLNESS' },
    { label: 'Well-Being SOS', icon: 'rainy-outline', category: 'WELLNESS' },
    { label: 'Bedtime', icon: 'moon-outline', category: 'WELLNESS' },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      <StatusBar barStyle={theme.statusBar} backgroundColor={background} translucent={true} />
      <ScrollView
        contentContainerStyle={{ width: '100%', maxWidth: 1100, alignSelf: 'center', paddingTop: STATUSBAR_HEIGHT + 22, paddingBottom: 126 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={mainText} colors={[colors.primary]} progressBackgroundColor={card} />}
      >
        <View style={{ paddingHorizontal: 18, marginBottom: 18 }}>
          <Text style={{ color: mainText, fontSize: 23, fontWeight: '800', letterSpacing: -0.7 }}>Library</Text>
        </View>

        <View style={{ paddingHorizontal: 18, gap: 5 }}>
          {[
            { label: 'On Sustainability', icon: 'feather', lessonKey: 'sustainability' },
            { label: 'Stress Relief: Safe Space Visualization', icon: 'sun', lessonKey: 'safeSpace' },
          ].map((item) => (
            <TouchableOpacity key={item.label} onPress={() => setActiveLessonKey(item.lessonKey)} activeOpacity={0.86} style={{ height: Math.min(Math.round((layoutWidth - 36) * 0.24), 132), borderRadius: 25, backgroundColor: card, overflow: 'hidden', flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: Math.min((layoutWidth - 36) * 0.3, 154), height: '100%', backgroundColor: secondaryCard, alignItems: 'center', justifyContent: 'center' }}>
                <Feather name={item.icon} size={37} color="#E8E8E8" />
              </View>
              <View style={{ flex: 1, paddingHorizontal: 18 }}>
                <Text style={{ color: mutedText, fontSize: 12, marginBottom: 3 }}>Featured</Text>
                <Text numberOfLines={2} style={{ color: mainText, fontSize: 15, fontWeight: '800', lineHeight: 21 }}>{item.label}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={mainText} style={{ marginRight: 14 }} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ marginTop: 42, marginBottom: 22, paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: mainText, fontSize: 21, fontWeight: '800', letterSpacing: -0.45 }}>Collections</Text>
          <TouchableOpacity onPress={() => { setCollectionStartScreen('directory'); setIsCollectionOpen(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Text style={{ color: mainText, fontSize: 15, fontWeight: '700' }}>See All</Text>
            <Ionicons name="chevron-forward" size={17} color={mainText} />
          </TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }}>
          {[
            { title: 'On ASD', count: '5 chapters', icon: 'feather', progress: `${Math.round((completedChapters.length / 5) * 100)}%` },
            { title: 'On Sleep', count: '6 chapters', icon: 'moon', progress: '42%' },
          ].map((item) => (
            <TouchableOpacity key={item.title} onPress={() => { setCollectionStartScreen('collection'); setIsCollectionOpen(true); }} activeOpacity={0.88} style={{ width: Math.min(layoutWidth - 36, 520), height: Math.round(Math.min(layoutWidth - 36, 520) * 0.5), borderRadius: 27, backgroundColor: sectionCard, padding: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              {item.icon === 'feather' ? <Feather name="feather" size={55} color="#F4F4F4" /> : <Ionicons name={item.icon} size={55} color="#F4F4F4" />}
              <View style={{ width: '52%', alignItems: 'flex-end' }}>
                <Text style={{ color: '#F4F4F4', fontSize: 15, fontWeight: '800' }}>{item.title}</Text>
                <Text style={{ color: '#929292', fontSize: 14, fontWeight: '700', marginTop: 6 }}>{item.count}</Text>
                <View style={{ height: 8, width: '100%', borderRadius: 5, backgroundColor: '#484848', marginTop: 36, overflow: 'hidden' }}>
                  <View style={{ width: item.progress, height: '100%', borderRadius: 5, backgroundColor: '#EEEEEE' }} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={{ color: mainText, fontSize: 21, fontWeight: '800', letterSpacing: -0.45, marginHorizontal: 18, marginTop: 34, marginBottom: 18 }}>All Categories</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ borderBottomWidth: 1, borderBottomColor: theme.divider }} contentContainerStyle={{ paddingHorizontal: 18, gap: 16, paddingBottom: 12 }}>
          {referenceCategories.map((item) => {
            const selected = selectedCategory === item.label;
            return (
            <TouchableOpacity key={item.label} onPress={() => setSelectedCategory(item.label)} activeOpacity={0.8} style={{ width: 88, alignItems: 'center', paddingBottom: 5, borderBottomWidth: selected ? 2 : 0, borderBottomColor: mainText }}>
                <Ionicons name={item.icon} size={22} color={selected ? mainText : mutedText} />
                <Text numberOfLines={1} style={{ color: selected ? mainText : mutedText, fontSize: 10, fontWeight: '700', marginTop: 5 }}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={{ marginTop: 18 }}>
          {[
            { title: 'Morning Preparation', detail: '5 questions', icon: 'sunny-outline', lessonKey: 'morningPreparation' },
            { title: 'Midday Pause', detail: '4 questions', icon: 'time-outline', lessonKey: 'middayPause' },
            { title: 'Evening Reflection', detail: '7 questions', icon: 'moon-outline', lessonKey: 'eveningReflection' },
          ].map((item) => (
            <TouchableOpacity key={item.title} onPress={() => setActiveLessonKey(item.lessonKey)} accessibilityRole="button" accessibilityLabel={`Start ${item.title}`} activeOpacity={0.86} style={{ height: Math.min(Math.round((layoutWidth - 36) * 0.27), 132), marginHorizontal: 18, marginBottom: 7, borderRadius: 25, backgroundColor: card, overflow: 'hidden', flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: Math.min((layoutWidth - 36) * 0.3, 154), height: '100%', backgroundColor: secondaryCard, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={item.icon} size={38} color="#D8D8D8" />
              </View>
              <View style={{ flex: 1, marginLeft: 18 }}>
                <Text style={{ color: mainText, fontSize: 17, fontWeight: '800' }}>{item.title}</Text>
                <Text style={{ color: mutedText, fontSize: 13, marginTop: 5 }}>{item.detail}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={mainText} style={{ marginRight: 14 }} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <EducationArticleModals
        article={selectedArticle}
        isReading={isFullReadingMode}
        onReadFull={() => setIsFullReadingMode(true)}
        onClosePreview={() => setSelectedArticle(null)}
        onCloseReader={() => setIsFullReadingMode(false)}
        onAskDrRed={(article) => {
          const title = article?.title || 'this article';
          setIsFullReadingMode(false);
          setSelectedArticle(null);
          navigation?.navigate('AICompanion', {
            initialQuery: `Hi Dr. Red, I was reading your article "${title}". Can you give me more insights on how this relates to my health?`,
            autoSend: true,
            timestamp: Date.now(),
          });
        }}
      />
      <LessonCollectionFlow
        visible={isCollectionOpen}
        onClose={() => setIsCollectionOpen(false)}
        initialCompleted={completedChapters}
        initialScreen={collectionStartScreen}
        onChapterComplete={setCompletedChapters}
      />
      <LessonCollectionFlow
        visible={Boolean(activeLessonKey)}
        exerciseKey={activeLessonKey}
        onClose={() => setActiveLessonKey(null)}
      />

    </View>
  );
}
