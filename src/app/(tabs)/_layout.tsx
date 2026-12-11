import { Tabs } from 'expo-router';
import { House, Plus, Salad, User, Wallet } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLogSheet } from '../../components/log-sheet';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts } from '../../theme/tokens';

/**
 * A visible bar with labels always on (Material 3: icon and label for every destination).
 * The active tab sits in a soft lime pill. Home, Money, the raised lime Log button, Food, Me.
 */
export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { openLog } = useLogSheet();

  const icon = (Icon: LucideIcon) =>
    function TabIcon({ focused }: { focused: boolean }) {
      return (
        <View style={[styles.pill, focused && styles.pillActive]}>
          <Icon size={22} strokeWidth={focused ? 2.4 : 1.9} color={focused ? colors.navActive : colors.navInactive} />
        </View>
      );
    };

  const label = (text: string) =>
    function TabLabel({ focused }: { focused: boolean }) {
      return <Text style={[styles.label, focused && styles.labelActive]}>{text}</Text>;
    };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIconStyle: { width: 60, height: 32 },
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
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: colors.card,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.hairline,
          elevation: 0,
          height: 72 + insets.bottom,
          paddingBottom: insets.bottom + 8,
          paddingTop: 8,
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
                style={({ pressed }) => [styles.centreHit, pressed && styles.centrePressed]}
              >
                <View style={styles.centre}>
                  <Plus size={26} strokeWidth={2.6} color={colors.onLime} />
                </View>
                <Text style={[styles.label, styles.labelActive]}>Log</Text>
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
    label: { fontSize: 12, lineHeight: 16, marginTop: 2, fontFamily: fonts.medium, color: colors.navInactive },
    labelActive: { fontFamily: fonts.bold, color: colors.navActive },
    pill: { width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    pillActive: { backgroundColor: colors.navPill },
    centreSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
    centreHit: { alignItems: 'center', minWidth: 64 },
    centre: {
      width: 54,
      height: 54,
      borderRadius: 18,
      marginTop: -22,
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
