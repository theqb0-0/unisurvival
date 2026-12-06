import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ReactNode, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

type Props = {
  title: string;
  /** Optional action on the right, e.g. an add button */
  right?: ReactNode;
};

/** Header for pushed screens: back arrow, left-aligned title (matches the tab screens), optional action. */
export function ScreenHeader({ title, right }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => router.back()}
        style={styles.back}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Ionicons name="chevron-back" size={24} color={colors.textDark} />
      </Pressable>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>{title}</Text>
      {right ?? null}
    </View>
  );
}

/** Small pill action for ScreenHeader's right slot. */
export function HeaderAction({ label, icon, onPress }: { label: string; icon?: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {icon ? <Ionicons name={icon as any} size={18} color={colors.greenText} /> : null}
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingTop: 8,
      paddingBottom: 8,
      minHeight: 56,
    },
    back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    title: {
      flex: 1,
      fontSize: 22,
      fontFamily: 'Roboto_700Bold',
      color: colors.textDark,
    },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 40,
      paddingHorizontal: 14,
      marginRight: 8,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    actionText: { fontSize: 14, fontFamily: 'Roboto_500Medium', color: colors.greenText },
  });
}
