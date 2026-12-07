import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { amountFont, fonts, radius, space, type as t } from '../../theme/tokens';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Shows "R" in front and uses the number keyboard with Sora digits. */
  money?: boolean;
  hint?: string;
  error?: string | null;
};

/** Labelled text input in a card-style box. Money fields get an R prefix. */
export function Field({ label, money, hint, error, onFocus, onBlur, ...input }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused, !!error && styles.boxError]}>
        {money ? <Text style={styles.prefix}>R</Text> : null}
        <TextInput
          {...input}
          accessibilityLabel={input.accessibilityLabel ?? label}
          keyboardType={money ? 'decimal-pad' : input.keyboardType}
          placeholderTextColor={colors.muted}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, money && styles.inputMoney]}
        />
      </View>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { marginTop: space.sm },
    label: { ...t.label, color: colors.textDark, marginBottom: 6 },
    box: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: space.sm,
      minHeight: 48,
    },
    boxFocused: { borderColor: colors.green },
    boxError: { borderColor: colors.danger },
    prefix: { ...amountFont, fontSize: 17, color: colors.textMedium, marginRight: 4 },
    input: { flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 16, color: colors.textDark, paddingVertical: 10 },
    inputMoney: { ...amountFont, fontSize: 17 },
    hint: { ...t.caption, color: colors.textMedium, marginTop: 4 },
    error: { ...t.caption, color: colors.danger, marginTop: 4 },
  });
}
