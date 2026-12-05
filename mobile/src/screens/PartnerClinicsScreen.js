import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Platform,
  Linking,
  StatusBar,
  useWindowDimensions,
  Animated,
  PanResponder,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { colors } from '../theme/colors';
import AppBottomSheet from '../components/AppBottomSheet';
import LeafletClinicsMap from '../components/LeafletClinicsMap';
import { SkeletonPulse } from '../components/DoctorCareSkeleton';
import {
  fetchNearbyWomenHealthFacilities,
  CLINIC_CATEGORIES,
} from '../services/clinicLocatorService';
import { useTheme } from '../context/ThemeContext';

const DEFAULT_COORDS = { lat: 6.5244, lng: 3.3792 }; // Lagos default coordinates

const PEEK_HEIGHT = 276;
const TAB_BAR_CLEARANCE = 96;
const CATEGORIES = [
  { id: 'all', label: 'All facilities', icon: 'apps-outline', color: '#111827' },
  { id: 'gynaecology', label: 'Gynaecology & OB', icon: 'medkit-outline', color: '#DC2626' },
  { id: 'fertility', label: 'Fertility & IVF', icon: 'sparkles-outline', color: '#7C3AED' },
  { id: 'birthing_center', label: 'Birthing Center', icon: 'heart-outline', color: '#D97706' },
  { id: 'sexual_health', label: 'Sexual health', icon: 'shield-checkmark-outline', color: '#0D9488' },
  { id: 'clinic', label: 'Clinics', icon: 'medkit-outline', color: '#E11D48' },
  { id: 'hospital', label: 'Hospitals', icon: 'business-outline', color: '#2563EB' },
];

/**
 * Skeleton Card for Expanded List
 */
const ClinicCardSkeleton = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 14 }}>
    <SkeletonPulse style={{ width: 80, height: 80, borderRadius: 16 }} />
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <SkeletonPulse style={{ width: '75%', height: 16, borderRadius: 6, marginBottom: 8 }} />
      <SkeletonPulse style={{ width: '45%', height: 13, borderRadius: 4, marginBottom: 8 }} />
      <SkeletonPulse style={{ width: '60%', height: 13, borderRadius: 4, marginBottom: 10 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <SkeletonPulse style={{ width: 80, height: 14, borderRadius: 4 }} />
        <SkeletonPulse style={{ width: 95, height: 28, borderRadius: 14 }} />
      </View>
    </View>
  </View>
);

/**
 * Skeleton Card for Peek Mode
 */
const ClinicPeekSkeleton = () => {
  const { theme } = useTheme();
  return (
  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.subtleSurface, borderWidth: 1, borderColor: theme.cardBorder, borderRadius: 20, padding: 12, gap: 14 }}>
    <SkeletonPulse style={{ width: 76, height: 76, borderRadius: 16 }} />
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <SkeletonPulse style={{ width: '70%', height: 16, borderRadius: 6, marginBottom: 8 }} />
      <SkeletonPulse style={{ width: '45%', height: 13, borderRadius: 4, marginBottom: 8 }} />
      <SkeletonPulse style={{ width: '60%', height: 13, borderRadius: 4 }} />
    </View>
    <SkeletonPulse style={{ width: 42, height: 42, borderRadius: 21 }} />
  </View>
  );
};

const ClinicEmptyIllustration = ({ theme, size = 64 }) => (
  <View
    accessible={false}
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: theme.subtleSurface,
      borderWidth: 1,
      borderColor: theme.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <Ionicons name="location-outline" size={Math.round(size * 0.44)} color={theme.textSecondary} />
  </View>
);

export default function PartnerClinicsScreen({ navigation, onBookDoctor }) {
  const { isDarkMode, theme } = useTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isWideLayout = windowWidth >= 820;
  const expandedHeight = Math.round(windowHeight * 0.85);
  const insets = useSafeAreaInsets();
  const topSafe = Math.max(insets?.top || 0, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 44) + 8;
  const bottomSafe = Math.max(insets?.bottom || 0, Platform.OS === 'ios' ? 24 : 16);

  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [userLocation, setUserLocation] = useState(null);
  const [selectedClinic, setSelectedClinic] = useState(null);
  const [detailsClinic, setDetailsClinic] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [searchRadiusKm, setSearchRadiusKm] = useState(5);
  const [sourceUnavailable, setSourceUnavailable] = useState(false);

  const mapRef = useRef(null);
  const searchInputRef = useRef(null);
  const sheetHeight = useRef(new Animated.Value(PEEK_HEIGHT)).current;
  const currentHeightRef = useRef(PEEK_HEIGHT);

  useEffect(() => {
    const listenerId = sheetHeight.addListener(({ value }) => {
      currentHeightRef.current = value;
    });
    return () => sheetHeight.removeListener(listenerId);
  }, [sheetHeight]);

  const expandSheet = useCallback(() => {
    setIsExpanded(true);
    Animated.spring(sheetHeight, { toValue: expandedHeight, bounciness: 3, useNativeDriver: false }).start();
  }, [expandedHeight, sheetHeight]);

  const collapseSheet = useCallback(() => {
    setIsExpanded(false);
    Animated.spring(sheetHeight, { toValue: PEEK_HEIGHT, bounciness: 3, useNativeDriver: false }).start();
  }, [sheetHeight]);

  const sheetPanResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderMove: (_, gesture) => {
      const nextHeight = Math.max(PEEK_HEIGHT - 20, Math.min(expandedHeight + 20, currentHeightRef.current - gesture.dy));
      sheetHeight.setValue(nextHeight);
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy < -45 || gesture.vy < -0.45) expandSheet();
      else if (gesture.dy > 45 || gesture.vy > 0.45) collapseSheet();
      else if (currentHeightRef.current > (PEEK_HEIGHT + expandedHeight) / 2) expandSheet();
      else collapseSheet();
    },
  }), [collapseSheet, expandSheet, expandedHeight, sheetHeight]);

  // Load Clinics Data
  const loadData = useCallback(async (requestedCoords) => {
    setLoading(true);

    try {
      let coords = requestedCoords;
      if (!coords) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLocationDenied(true);
          setSourceUnavailable(false);
          setClinics([]);
          setSelectedClinic(null);
          return;
        }
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        coords = { lat: loc.coords.latitude, lng: loc.coords.longitude };
      }
      setLocationDenied(false);
      setUserLocation(coords);
      const searchResult = await fetchNearbyWomenHealthFacilities(coords.lat, coords.lng, {
        onRadiusChange: setSearchRadiusKm,
      }).catch(() => ({ facilities: [], searchedRadiusKm: 50, sourceUnavailable: true }));
      setSearchRadiusKm(searchResult.searchedRadiusKm);
      setSourceUnavailable(searchResult.sourceUnavailable);
      const mergedList = searchResult.facilities.map((facility) => ({
        ...facility,
        categoryLabel: facility.categoryLabel || CLINIC_CATEGORIES[facility.category]?.label || 'Health facility',
      }));
      mergedList.sort((a, b) => a.distanceKm - b.distanceKm);
      setClinics(mergedList);

      setSelectedClinic(mergedList[0] || null);
    } catch (err) {
      console.warn('[PartnerClinicsScreen] Load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const isFocused = useIsFocused();
  const hasLoadedInitialRef = useRef(false);

  useEffect(() => {
    if (isFocused && !hasLoadedInitialRef.current) {
      hasLoadedInitialRef.current = true;
      loadData();
    }
  }, [isFocused, loadData]);

  const handleLocateMe = async () => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const coords = { lat: loc.coords.latitude, lng: loc.coords.longitude };
        await loadData(coords);
        mapRef.current?.recenterOnUser();
      } else {
        setLocationDenied(true);
        Linking.openSettings().catch(() => {});
      }
    } catch (_) {
    } finally {
      setIsLocating(false);
    }
  };

  const filteredClinics = useMemo(() => {
    let result = [...clinics];

    if (selectedCategory !== 'all') {
      result = result.filter((c) => c.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.address || '').toLowerCase().includes(q) ||
          c.categoryLabel.toLowerCase().includes(q) ||
          (c.city || '').toLowerCase().includes(q)
      );
    }

    return result;
  }, [clinics, selectedCategory, searchQuery]);

  const handleSelectClinic = (clinic) => {
    setSelectedClinic(clinic);
    mapRef.current?.panToClinic(clinic);
  };

  const openDirections = (lat, lng, name) => {
    const url = Platform.select({
      ios: `maps:0,0?q=${encodeURIComponent(name)}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${encodeURIComponent(name)})`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    });
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
    });
  };

  const callClinic = (phone) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${cleanPhone}`).catch(() => {});
  };

  const activeClinic = selectedClinic || filteredClinics[0];

  return (
    <View
      className="flex-1 relative"
      style={{
        backgroundColor: theme.background,
        width: '100%',
        ...(Platform.OS === 'web' ? { minHeight: '100vh' } : {}),
      }}
    >
      <StatusBar barStyle={theme.statusBar} backgroundColor="transparent" translucent={true} />

      {/* ========================================================================= */}
      {/* 1. FULL-SCREEN VECTOR MAP CANVAS                                          */}
      {/* ========================================================================= */}
      <View className="absolute inset-0">
        <LeafletClinicsMap
          ref={mapRef}
          clinics={filteredClinics}
          userLocation={userLocation}
          darkMode={isDarkMode}
          onSelectClinic={(c) => {
            setSelectedClinic(c);
          }}
          onMapTap={() => {
            if (isExpanded) collapseSheet();
          }}
        />
      </View>

      {/* ========================================================================= */}
      {/* 2. TOP FLOATING ACTION BAR                                                */}
      {/* ========================================================================= */}
      <View
        className="absolute left-4 right-4 z-30 flex-row items-center justify-between"
        style={{ top: topSafe }}
        pointerEvents="box-none"
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            if (navigation && navigation.canGoBack()) {
              navigation.goBack();
            } else if (navigation) {
              navigation.navigate('Home');
            }
          }}
          className="w-11 h-11 rounded-full shadow-md border items-center justify-center"
          style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
        >
          <Ionicons name="arrow-back" size={20} color={theme.textPrimary} />
        </TouchableOpacity>

        <View className="flex-row items-center space-x-2">
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              expandSheet();
              setTimeout(() => {
                searchInputRef.current?.focus();
              }, 300);
            }}
            className="w-11 h-11 rounded-full shadow-md border items-center justify-center"
            style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
          >
            <Ionicons name="search" size={19} color={theme.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              if (!isExpanded) expandSheet();
              else collapseSheet();
            }}
            className="w-11 h-11 rounded-full shadow-md border items-center justify-center ml-2"
            style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
          >
            <Ionicons name="options-outline" size={19} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View
        className="absolute right-4 z-30"
        style={{
          bottom: Animated.add(sheetHeight, new Animated.Value(16)),
        }}
      >
        <View style={{ gap: 8, alignItems: 'center' }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Zoom in on map"
            activeOpacity={0.82}
            onPress={() => mapRef.current?.zoomIn()}
            style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.cardBorder }}
          >
            <Ionicons name="add" size={21} color={theme.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Center map on your location"
            activeOpacity={0.82}
            onPress={handleLocateMe}
            style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}
          >
            {isLocating ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="locate" size={19} color="#FFFFFF" />}
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Zoom out on map"
            activeOpacity={0.82}
            onPress={() => mapRef.current?.zoomOut()}
            style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.cardBorder }}
          >
            <Ionicons name="remove" size={21} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* ========================================================================= */}
      {/* 4. DOCKED BOTTOM SHEET WITH CLEAN, ELEGANT CLINIC CARDS                   */}
      {/* ========================================================================= */}
      <Animated.View
        className="z-40 overflow-hidden"
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          width: '100%',
          height: sheetHeight,
          paddingBottom: isExpanded ? 0 : TAB_BAR_CLEARANCE,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          borderWidth: 1,
          borderBottomWidth: 0,
          borderColor: theme.cardBorder,
          backgroundColor: theme.card,
        }}
      >
        <View {...sheetPanResponder.panHandlers} style={{ paddingTop: 10, paddingHorizontal: 20, paddingBottom: 8, backgroundColor: theme.card }}>
          <View style={{ alignItems: 'center', paddingVertical: 3 }}>
            <View style={{ width: 42, height: 5, borderRadius: 4, backgroundColor: isDarkMode ? '#525B57' : '#CBD5E1' }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: '700', color: theme.textPrimary }}>
                {isExpanded ? 'Nearby health facilities' : 'Nearby facilities'}
              </Text>
              {loading ? <SkeletonPulse style={{ width: 30, height: 18, borderRadius: 9 }} /> : (
                <View style={{ backgroundColor: theme.subtleSurface, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textSecondary }}>{filteredClinics.length}</Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={isExpanded ? collapseSheet : expandSheet} activeOpacity={0.75} style={{ padding: 5 }}>
              <Ionicons name={isExpanded ? 'chevron-down' : 'chevron-up'} size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
        <View style={{ flex: 1, minHeight: 0, backgroundColor: theme.card }}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright').catch(() => {})}
            style={{ paddingHorizontal: 22, paddingBottom: 10 }}
          >
            <Text style={{ fontSize: 10, color: theme.textSecondary }}>
              Map listings © OpenStreetMap contributors
            </Text>
          </TouchableOpacity>

        {/* SEARCH BAR (Expanded Mode) */}
        {isExpanded && (
          <View className="px-5 pb-2.5" style={{ backgroundColor: theme.card }}>
            <View
              className="flex-row items-center rounded-2xl px-4 py-3 border"
              style={{
                backgroundColor: theme.inputBg,
                borderColor: theme.inputBorder,
              }}
            >
              <Ionicons name="search" size={20} color={theme.textSecondary} />
              <TextInput
                ref={searchInputRef}
                className="flex-1 ml-2.5 text-base font-medium py-0"
                style={{ color: theme.textPrimary }}
                placeholder="Search clinics by name or specialty..."
                placeholderTextColor={theme.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* CATEGORY CHIPS (Expanded Mode) */}
        {isExpanded && (
          <View className="pb-3" style={{ backgroundColor: theme.card }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    activeOpacity={0.8}
                    onPress={() => setSelectedCategory(cat.id)}
                    className="px-4 py-2 rounded-full"
                    style={{
                      backgroundColor: isSelected
                        ? (isDarkMode ? '#FFFFFF' : '#000000')
                        : (isDarkMode ? '#363636' : '#F1F5F9'),
                    }}
                  >
                    <Text
                      className="text-sm font-bold"
                      style={{
                        color: isSelected
                          ? (isDarkMode ? '#000000' : '#FFFFFF')
                          : (isDarkMode ? '#ABABAB' : '#475569'),
                      }}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* BODY: MINIMAL, BEAUTIFUL CARDS & SKELETONS                             */}
        {/* --------------------------------------------------------------------- */}
        {!isExpanded ? (
          /* =================================================================== */
          /* PEEK MODE: CLEAN BENTO CARD (With skeleton & empty states)          */
          /* =================================================================== */
          <View className="flex-1 px-5 pt-0.5 justify-center">
            {loading ? (
              <ClinicPeekSkeleton />
            ) : activeClinic ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setDetailsClinic(activeClinic)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: theme.subtleSurface,
                  borderWidth: 1,
                  borderColor: theme.cardBorder,
                  borderRadius: 18,
                  padding: 12,
                  gap: 12,
                }}
              >
                <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.cardBorder }}>
                  <Ionicons name={activeClinic.category === 'hospital' ? 'business-outline' : 'medkit-outline'} size={22} color={colors.primary} />
                </View>

                <View style={{ flex: 1, justifyContent: 'center' }}>
                  <Text
                    style={{ fontSize: 15, fontWeight: '700', color: theme.textPrimary }}
                    numberOfLines={1}
                  >
                    {activeClinic.name}
                  </Text>

                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary, marginTop: 2 }} numberOfLines={1}>
                    {activeClinic.categoryLabel}
                  </Text>

                  <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textSecondary, marginTop: 2 }} numberOfLines={1}>
                    {activeClinic.address} • {activeClinic.distanceKm} km
                  </Text>
                </View>

                <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.subtleSurface, borderWidth: 1, borderColor: theme.cardBorder, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, gap: 12 }}>
                <ClinicEmptyIllustration theme={theme} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.textPrimary }}>Explore care nearby</Text>
                  <Text style={{ fontSize: 12, lineHeight: 17, color: theme.textSecondary, marginTop: 2 }}>Adjust your search to see more places.</Text>
                </View>
                <TouchableOpacity
                  onPress={expandSheet}
                  style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.cardBorder, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9999 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textPrimary }}>Filters</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          /* =================================================================== */
          /* EXPANDED MODE: FLUSH CARDS, SKELETON LOADERS, AND EMPTY STATES      */
          /* =================================================================== */
          <ScrollView
            className="flex-1 px-5"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 108 }}
          >
            {loading ? (
              /* SKELETON LOADER (Replaces spinner) */
              <View>
                {[1, 2, 3, 4].map((item, idx) => (
                  <View key={item}>
                    <ClinicCardSkeleton />
                    {idx < 3 && <View style={{ height: 1, backgroundColor: theme.cardBorder, marginVertical: 2 }} />}
                  </View>
                ))}
              </View>
            ) : filteredClinics.length === 0 ? (
              /* ============================================================= */
              /* EMPTY STATE: CLEAR & ACTIONABLE WHEN NO CLINIC IS FOUND       */
              /* ============================================================= */
              <View className="py-12 items-center justify-center px-6">
                <ClinicEmptyIllustration theme={theme} size={64} />

                <Text className="text-base font-bold text-center mt-4" style={{ color: theme.textPrimary }}>
                  {locationDenied && !searchQuery && selectedCategory === 'all'
                    ? 'Find care near you'
                    : sourceUnavailable && !searchQuery && selectedCategory === 'all'
                    ? 'Directory unavailable'
                    : searchQuery || selectedCategory !== 'all'
                    ? 'No matching facilities'
                    : 'No facilities found'}
                </Text>

                <Text style={{ maxWidth: 280, color: theme.textSecondary }} className="text-xs text-center mt-1.5 leading-5">
                  {locationDenied && !searchQuery && selectedCategory === 'all'
                    ? 'Share your location to see nearby clinics and hospitals.'
                    : sourceUnavailable && !searchQuery && selectedCategory === 'all'
                    ? 'The facility directory could not be loaded right now. Try again shortly.'
                    : searchQuery
                    ? `No matches for “${searchQuery}”. Try another name or specialty.`
                    : selectedCategory !== 'all'
                    ? 'Choose a different care type to explore more places.'
                    : 'Move the map or adjust your filters to discover nearby facilities.'}
                </Text>

                <View className="flex-row items-center gap-2.5 mt-5">
                  {locationDenied ? (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={handleLocateMe}
                      className="flex-row items-center px-4 py-2.5 rounded-full gap-1.5"
                      style={{ backgroundColor: isDarkMode ? '#FFFFFF' : '#111827' }}
                    >
                      <Ionicons name="location-outline" size={15} color={isDarkMode ? '#111827' : '#FFFFFF'} />
                      <Text className="text-xs font-semibold" style={{ color: isDarkMode ? '#111827' : '#FFFFFF' }}>Enable location</Text>
                    </TouchableOpacity>
                  ) : searchQuery || selectedCategory !== 'all' ? (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                      }}
                      className="flex-row items-center px-4 py-2.5 rounded-full gap-1.5"
                      style={{ backgroundColor: isDarkMode ? '#FFFFFF' : '#111827' }}
                    >
                      <Ionicons name="refresh" size={14} color={isDarkMode ? '#111827' : '#FFFFFF'} />
                      <Text className="text-xs font-semibold" style={{ color: isDarkMode ? '#111827' : '#FFFFFF' }}>Reset filters</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => loadData()}
                      className="flex-row items-center px-4 py-2.5 rounded-full gap-1.5"
                      style={{ backgroundColor: isDarkMode ? '#FFFFFF' : '#111827' }}
                    >
                      <Ionicons name="reload" size={14} color={isDarkMode ? '#111827' : '#FFFFFF'} />
                      <Text className="text-xs font-semibold" style={{ color: isDarkMode ? '#111827' : '#FFFFFF' }}>Retry search</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      if (onBookDoctor) {
                        onBookDoctor();
                      } else if (navigation) {
                        navigation.navigate('Telemed');
                      }
                    }}
                    className="flex-row items-center px-4 py-2.5 rounded-full border gap-1.5"
                    style={{
                      backgroundColor: theme.subtleSurface,
                      borderColor: theme.cardBorder,
                    }}
                  >
                    <Ionicons name="videocam-outline" size={15} color={theme.textPrimary} />
                    <Text className="text-xs font-semibold" style={{ color: theme.textPrimary }}>Virtual consult</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              filteredClinics.map((clinic, idx) => {
                const isSelected = selectedClinic?.id === clinic.id;

                return (
                  <View key={clinic.id || idx}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        handleSelectClinic(clinic);
                        setDetailsClinic(clinic);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 14,
                        gap: 12,
                        backgroundColor: isSelected ? theme.subtleSurface : 'transparent',
                        borderRadius: 14,
                        marginHorizontal: isSelected ? -8 : 0,
                        paddingHorizontal: isSelected ? 8 : 0,
                      }}
                    >
                      <View style={{ width: 50, height: 50, borderRadius: 14, backgroundColor: theme.subtleSurface, borderWidth: 1, borderColor: theme.cardBorder, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={clinic.category === 'hospital' ? 'business-outline' : 'medkit-outline'} size={22} color={colors.primary} />
                      </View>

                      <View style={{ flex: 1, justifyContent: 'center' }}>
                        <Text
                          style={{ fontSize: 15, fontWeight: '700', color: theme.textPrimary }}
                          numberOfLines={1}
                        >
                          {clinic.name}
                        </Text>

                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary, marginTop: 2 }} numberOfLines={1}>
                          {clinic.categoryLabel}
                        </Text>

                        <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textSecondary, marginTop: 2 }} numberOfLines={1}>
                          {clinic.address ? `${clinic.address} • ` : ''}{clinic.distanceKm} km away
                        </Text>
                      </View>

                      <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
                    </TouchableOpacity>

                    {/* Clean hairline bottom divider between items (No all-round border) */}
                    {idx < filteredClinics.length - 1 && (
                      <View style={{ height: 1, backgroundColor: theme.cardBorder, marginVertical: 2 }} />
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        )}
        </View>
      </Animated.View>

      {/* ========================================================================= */}
      {/* 5. CLINIC DETAILS BOTTOM SHEET (Opens when any card is tapped)            */}
      {/* ========================================================================= */}
      <AppBottomSheet
        visible={Boolean(detailsClinic)}
        onClose={() => setDetailsClinic(null)}
        title={detailsClinic?.name}
        subtitle={
          detailsClinic
            ? `${detailsClinic.categoryLabel} • ${detailsClinic.distanceKm} km away`
            : null
        }
        maxHeight="88%"
      >
        {detailsClinic && (
          <View className="pb-6">
            <View className="flex-row items-center gap-3.5 rounded-2xl p-4 mb-4 border" style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}>
              <View className="w-12 h-12 rounded-xl items-center justify-center border" style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}>
                <Ionicons name={detailsClinic.category === 'hospital' ? 'business-outline' : 'medkit-outline'} size={22} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold" style={{ color: theme.textPrimary }}>{detailsClinic.categoryLabel}</Text>
                <Text className="text-xs mt-0.5" style={{ color: theme.textSecondary }}>{detailsClinic.distanceKm} km from your location</Text>
              </View>
            </View>

            <View className="flex-row items-center gap-3 mb-4">
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => openDirections(detailsClinic.lat, detailsClinic.lng, detailsClinic.name)}
                className="flex-1 flex-row items-center justify-center py-3.5 rounded-full"
                style={{ backgroundColor: colors.primary }}
              >
                <Ionicons name="navigate-outline" size={17} color="#FFFFFF" style={{ marginRight: 7 }} />
                <Text className="text-sm font-bold text-white">Directions</Text>
              </TouchableOpacity>
              {detailsClinic.phone ? (
                <TouchableOpacity activeOpacity={0.8} onPress={() => callClinic(detailsClinic.phone)} className="flex-1 flex-row items-center justify-center py-3.5 rounded-full border" style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}>
                  <Ionicons name="call-outline" size={17} color={theme.textPrimary} style={{ marginRight: 7 }} />
                  <Text className="text-sm font-bold" style={{ color: theme.textPrimary }}>Call</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {(detailsClinic.address || detailsClinic.openingHours) && (
              <View className="rounded-2xl p-4 gap-3 border" style={{ backgroundColor: theme.subtleSurface, borderColor: theme.cardBorder }}>
                {detailsClinic.address ? (
                  <View className="flex-row items-start">
                    <Ionicons name="location-outline" size={18} color={theme.textSecondary} style={{ marginRight: 10, marginTop: 1 }} />
                    <Text className="text-sm font-medium flex-1" style={{ color: theme.textPrimary }}>{detailsClinic.address}</Text>
                  </View>
                ) : null}
                {detailsClinic.openingHours ? (
                  <View className="flex-row items-start">
                    <Ionicons name="time-outline" size={18} color={theme.textSecondary} style={{ marginRight: 10, marginTop: 1 }} />
                    <Text className="text-sm font-medium flex-1" style={{ color: theme.textPrimary }}>{detailsClinic.openingHours}</Text>
                  </View>
                ) : null}
              </View>
            )}

            <Text className="text-xs leading-5 mt-4 px-1" style={{ color: theme.textSecondary }}>
              Details come from OpenStreetMap and may be incomplete or out of date. Please confirm with the facility before visiting.
            </Text>
            <View className="flex-row items-center gap-5 mt-3 px-1">
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => Linking.openURL(detailsClinic.sourceUrl).catch(() => {})}
                className="flex-row items-center"
              >
                <Text className="text-sm font-semibold" style={{ color: theme.textPrimary }}>View map listing</Text>
                <Ionicons name="open-outline" size={14} color={theme.textSecondary} style={{ marginLeft: 5 }} />
              </TouchableOpacity>
              {detailsClinic.website ? (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => Linking.openURL(detailsClinic.website).catch(() => {})}
                  className="flex-row items-center"
                >
                  <Text className="text-sm font-semibold" style={{ color: theme.textPrimary }}>Facility website</Text>
                  <Ionicons name="open-outline" size={14} color={theme.textSecondary} style={{ marginLeft: 5 }} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        )}
      </AppBottomSheet>
    </View>
  );
}
