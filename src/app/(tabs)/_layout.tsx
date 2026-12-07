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
 * Five slots: Home, Money, the + that opens the Log sheet, Food, Me.
 * The + is not a screen. It opens the one Log sheet from anywhere.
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
          <Icon
            size={22}
            strokeWidth={focused ? 2.4 : 1.8}
            color={focused ? colors.navActive : colors.navInactive}
          />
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
        tabBarIconStyle: { width: 64, height: 32 },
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
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          height: 68 + insets.bottom,
          paddingBottom: insets.bottom + 6,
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
                style={({ pressed }) => [styles.centre, pressed && styles.centrePressed]}
              >
                <Plus size={28} strokeWidth={2.6} color={colors.onLime} />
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
    pill: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 4,
      paddingHorizontal: 18,
      borderRadius: 16,
    },
    pillActive: { backgroundColor: colors.navPill },
    label: { fontSize: 12, marginTop: 2, fontFamily: fonts.body, color: colors.navInactive },
    labelActive: { fontFamily: fonts.bold, color: colors.navActive },
    centreSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    centre: {
      width: 56,
      height: 56,
      borderRadius: 28,
      marginTop: -18,
      backgroundColor: colors.lime,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 4,
      borderColor: colors.card,
    },
    centrePressed: { transform: [{ scale: 0.94 }], opacity: 0.9 },
  });
}
