import { Tabs } from 'expo-router';
import { House, Plus, Salad, User, Wallet } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useLogSheet } from '../../components/log-sheet';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts } from '../../theme/tokens';

/**
 * Fade navigation, Spotify style: no bar and no pill. The screen melts into the tabs.
 * Home, Money, the raised lime + (opens the Log sheet), Food, Me.
 */
export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { openLog } = useLogSheet();

  const icon = (Icon: LucideIcon) =>
    function TabIcon({ focused }: { focused: boolean }) {
      return <Icon size={27} strokeWidth={focused ? 2.4 : 1.9} color={focused ? colors.navActive : colors.navInactive} />;
    };

  const label = (text: string) =>
    function TabLabel({ focused }: { focused: boolean }) {
      return <Text style={[styles.label, focused && styles.labelActive]}>{text}</Text>;
    };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIconStyle: { width: 40, height: 30 },
        tabBarButton: props => {
          const { ref, ...rest } = props;
          return (
            <Pressable
              {...rest}
              accessibilityRole="tab"
              ref={ref as Ref<ComponentRef<typeof Pressable>>}
              android_ripple={{ color: 'transparent' }}
            />
          );
        },
        tabBarBackground: () => (
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
            <Defs>
              <LinearGradient id="navFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.canvas} stopOpacity={0} />
                <Stop offset="0.38" stopColor={colors.canvas} stopOpacity={0.94} />
                <Stop offset="1" stopColor={colors.canvas} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#navFade)" />
          </Svg>
        ),
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          height: 104 + insets.bottom,
          paddingBottom: insets.bottom + 12,
          paddingTop: 34,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon(House), tabBarLabel: label('Home') }} />
      <Tabs.Screen name="money" options={{ title: 'Money', tabBarIcon: icon(Wallet), tabBarLabel: label('Money') }} />
      <Tabs.Screen
        name="log"
        options={{
          title: 'Log',
          tabBarButton: () => (
            <View style={styles.centreSlot}>
              <Pressable
                onPress={() => openLog()}
                accessibilityRole="button"
                accessibilityLabel="Log spending"
                style={({ pressed }) => [styles.centre, pressed && styles.centrePressed]}
              >
                <Plus size={30} strokeWidth={2.6} color={colors.onLime} />
              </Pressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen name="food" options={{ title: 'Food', tabBarIcon: icon(Salad), tabBarLabel: label('Food') }} />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: icon(User), tabBarLabel: label('Me') }} />
    </Tabs>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    label: { fontSize: 12, marginTop: 4, fontFamily: fonts.medium, color: colors.navInactive },
    labelActive: { fontFamily: fonts.bold, color: colors.navActive },
    centreSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
    centre: {
      width: 64,
      height: 64,
      borderRadius: 22,
      marginTop: -6,
      backgroundColor: colors.lime,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.lime,
      shadowOpacity: 0.45,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
    },
    centrePressed: { transform: [{ translateY: 2 }, { scale: 0.97 }], opacity: 0.92 },
  });
}
