import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { DEV_MOCK } from '../lib/dev';
import { formatRand, parseRand } from '../lib/format';
import { supabase } from '../lib/supabase';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { amountFont, radius, space, type as t } from '../theme/tokens';
import { Button, Chip, Sheet } from './ui';

const SOURCES = ['Family', 'Bursary', 'Job', 'Sold something', 'Other'];

type Props = {
  visible: boolean;
  onClose: () => void;
  onSaved: (label: string) => void;
};

/** Extra money that came in this month. It adds to what you have until payday. */
export function IncomeSheet({ visible, onClose, onSaved }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const value = amount.trim() ? parseRand(amount) : 0;
  const ready = Number.isFinite(value) && value > 0;

  const save = async () => {
    if (!ready) return;
    setSaving(true);
    setError(null);
    const label = `${formatRand(value)} in`;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      if (!DEV_MOCK) return setError('Sign in to save this.');
      reset();
      return onSaved(label);
    }
    const { error: err } = await supabase.from('transactions').insert({
      user_id: user.id,
      amount: value,
      category: 'Income',
      note: source,
      type: 'income',
      date: new Date().toISOString(),
    });
    setSaving(false);
    if (err) return setError(`Couldn't save that. ${err.message}`);
    reset();
    onSaved(label);
  };

  const reset = () => {
    setAmount('');
    setSource(null);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Money in"
      footer={
        <View style={{ gap: space.xs }}>
          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Button label={ready ? `Add ${formatRand(value)}` : 'Add money'} block onPress={save} disabled={!ready} loading={saving} />
        </View>
      }
    >
      <Text style={styles.body}>Extra money since payday. It goes on top of your allowance until the next one.</Text>
      <Text style={styles.label}>How much came in?</Text>
      <View style={styles.amountBox}>
        <Text style={styles.prefix}>R</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={x => setAmount(x.replace(/[^0-9.,]/g, ''))}
          placeholder="0"
          placeholderTextColor={colors.muted}
          keyboardType="decimal-pad"
          accessibilityLabel="Amount in rand"
          maxLength={9}
          autoFocus
        />
      </View>
      <Text style={styles.label}>Where from? (optional)</Text>
      <View style={styles.chips}>
        {SOURCES.map(s => (
          <Chip key={s} label={s} selected={source === s} onPress={() => setSource(source === s ? null : s)} />
        ))}
      </View>
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    body: { ...t.body, color: colors.textMedium },
    label: { ...t.label, color: colors.textDark, marginTop: space.md, marginBottom: space.xs },
    amountBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 56,
      paddingHorizontal: 18,
      borderRadius: radius.md + 2,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    prefix: { ...amountFont, fontSize: 24, color: colors.textMedium },
    input: { ...amountFont, fontSize: 24, flex: 1, minWidth: 0, color: colors.textDark, paddingVertical: 8 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    error: { ...t.caption, color: colors.danger },
  });
}
