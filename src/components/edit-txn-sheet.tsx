import { Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { CATEGORIES } from '../lib/categories';
import { DEV_MOCK } from '../lib/dev';
import { formatRand, parseRand } from '../lib/format';
import type { Txn } from '../lib/money-data';
import { supabase } from '../lib/supabase';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { amountFont, radius, space, type as t } from '../theme/tokens';
import { Button, Chip, Sheet } from './ui';

type Props = {
  txn: Txn | null;
  onClose: () => void;
  /** Called after a save or delete, with a short message for the snackbar and, for a delete, a way to undo it. */
  onDone: (message: string, undo?: () => Promise<string | null>) => void;
};

/** Fix a spend you logged wrong, or delete it. */
export function EditTxnSheet({ txn, onClose, onDone }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!txn) return;
    setAmount(String(Number(txn.amount)));
    setCategory(txn.category);
    setNote(txn.note ?? '');
    setConfirm(false);
    setError(null);
  }, [txn]);

  const value = amount.trim() ? parseRand(amount) : 0;
  const ready = Number.isFinite(value) && value > 0 && !!category;

  const run = async (kind: 'save' | 'delete') => {
    if (!txn) return;
    setBusy(true);
    setError(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      if (!DEV_MOCK) return setError('Sign in to change this.');
      return onDone(kind === 'save' ? 'Updated.' : 'Deleted.');
    }
    const { error: err } =
      kind === 'save'
        ? await supabase.from('transactions').update({ amount: value, category, note: note.trim() || null }).eq('id', txn.id)
        : await supabase.from('transactions').delete().eq('id', txn.id);
    setBusy(false);
    if (err) return setError(`Couldn't ${kind === 'save' ? 'save' : 'delete'} that. ${err.message}`);
    if (kind === 'save') return onDone(`Updated to ${formatRand(value)}.`);
    // Deleting asks once, and can still be undone for a few seconds.
    const gone = { user_id: user.id, amount: txn.amount, category: txn.category, note: txn.note, type: 'expense', date: txn.date };
    onDone(`Deleted ${formatRand(Number(txn.amount))}.`, async () => {
      const { error: e } = await supabase.from('transactions').insert(gone);
      return e ? `Couldn't bring it back. ${e.message}` : null;
    });
  };

  return (
    <Sheet
      visible={!!txn}
      onClose={onClose}
      title="Fix this spend"
      footer={
        <View style={{ gap: space.xs, alignItems: 'center' }}>
          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Button label="Save changes" block onPress={() => run('save')} disabled={!ready} loading={busy && !confirm} />
          <Button
            label={confirm ? 'Tap again to delete' : 'Delete'}
            icon={Trash2}
            variant="ghost"
            size="md"
            style={{ alignSelf: 'center' }}
            onPress={() => (confirm ? run('delete') : setConfirm(true))}
          />
        </View>
      }
    >
      <Text style={styles.label}>Amount</Text>
      <View style={styles.amountBox}>
        <Text style={styles.prefix}>R</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={x => setAmount(x.replace(/[^0-9.,]/g, ''))}
          keyboardType="decimal-pad"
          accessibilityLabel="Amount in rand"
          maxLength={9}
        />
      </View>
      <Text style={styles.label}>Category</Text>
      <View style={styles.chips}>
        {CATEGORIES.map(c => (
          <Chip key={c.key} label={c.label} Icon={c.Icon} selected={category === c.label} onPress={() => setCategory(c.label)} />
        ))}
      </View>
      <Text style={styles.label}>Note</Text>
      <TextInput
        style={styles.note}
        value={note}
        onChangeText={setNote}
        placeholder="Optional"
        placeholderTextColor={colors.muted}
        maxLength={60}
        accessibilityLabel="Note, optional"
      />
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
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
    note: {
      ...t.body,
      color: colors.textDark,
      minHeight: 56,
      paddingHorizontal: 18,
      borderRadius: radius.md + 2,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    error: { ...t.caption, color: colors.danger, textAlign: 'center' },
  });
}
