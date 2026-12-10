import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BankAlert, removeAlerts } from '../lib/bank-alerts';
import { CATEGORIES, categoryFor } from '../lib/categories';
import { DEV_MOCK } from '../lib/dev';
import { formatRand } from '../lib/format';
import { supabase } from '../lib/supabase';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { space, type as t } from '../theme/tokens';
import { Amount, Button, Chip, Sheet } from './ui';

type Props = {
  visible: boolean;
  alerts: BankAlert[];
  onClose: () => void;
  /** Called after anything was logged or skipped, with a short message. */
  onChanged: (message: string) => void;
};

function when(d: Date) {
  const day = d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

/** Bank alerts waiting for a decision. Nothing counts until it's logged here. */
export function BankAlertsSheet({ visible, alerts, onClose, onChanged }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [items, setItems] = useState<BankAlert[]>(alerts);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setItems(alerts);
      setError(null);
      setEditing(null);
    }
  }, [visible, alerts]);

  const save = async (list: BankAlert[]) => {
    if (!list.length) return;
    setBusy(true);
    setError(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user && !DEV_MOCK) {
      setBusy(false);
      return setError('Sign in to log these.');
    }
    if (user) {
      const rows = list.map(a => ({
        user_id: user.id,
        amount: a.amount,
        category: a.direction === 'in' ? 'Income' : a.category,
        note: a.who,
        type: a.direction === 'in' ? 'income' : 'expense',
        date: a.date.toISOString(),
      }));
      const { error: err } = await supabase.from('transactions').insert(rows);
      if (err) {
        setBusy(false);
        return setError(`Couldn't log ${list.length === 1 ? 'that' : 'those'}. ${err.message}`);
      }
    }
    setBusy(false);
    const ids = list.map(a => a.id);
    removeAlerts(ids);
    const left = items.filter(a => !ids.includes(a.id));
    setItems(left);
    onChanged(list.length === 1 ? `Logged ${formatRand(list[0].amount)}.` : `Logged ${list.length} from your bank.`);
    if (!left.length) onClose();
  };

  const skip = (a: BankAlert) => {
    removeAlerts([a.id]);
    const left = items.filter(x => x.id !== a.id);
    setItems(left);
    onChanged('Skipped. It won\'t count.');
    if (!left.length) onClose();
  };

  const setCategory = (id: string, label: string) => {
    setItems(list => list.map(a => (a.id === id ? { ...a, category: label } : a)));
    setEditing(null);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="From your bank"
      footer={
        <View style={{ gap: space.xs, alignItems: 'center' }}>
          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Button
            label={items.length > 1 ? `Log all ${items.length}` : 'Log it'}
            block
            loading={busy}
            disabled={!items.length}
            onPress={() => save(items)}
          />
        </View>
      }
    >
      <Text style={styles.body}>Read from your bank's notifications on this phone. Check the category, then log or skip.</Text>
      {items.map(a => {
        const c = categoryFor(a.category);
        return (
          <View key={a.id} style={styles.item}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={1}>
                  {a.direction === 'in' ? `Money in${a.who ? ` from ${a.who}` : ''}` : (a.who ?? 'Card spend')}
                </Text>
                <Text style={styles.meta}>
                  {a.app} · {when(a.date)}
                </Text>
              </View>
              <Amount value={a.amount} size="md" tone={a.direction === 'in' ? 'positive' : 'default'} />
            </View>
            <View style={styles.actions}>
              {a.direction === 'out' ? (
                <Chip label={c.label} Icon={c.Icon} selected={editing === a.id} onPress={() => setEditing(editing === a.id ? null : a.id)} />
              ) : (
                <Text style={styles.meta}>Adds to what you have until payday</Text>
              )}
              <View style={{ flexDirection: 'row', marginLeft: 'auto' }}>
                <Button label="Skip" variant="ghost" size="sm" onPress={() => skip(a)} />
                <Button label="Log" variant="secondary" size="sm" onPress={() => save([a])} />
              </View>
            </View>
            {editing === a.id ? (
              <View style={styles.chips}>
                {CATEGORIES.map(x => (
                  <Chip key={x.key} label={x.label} Icon={x.Icon} selected={x.label === c.label} onPress={() => setCategory(a.id, x.label)} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    body: { ...t.body, color: colors.textMedium, marginBottom: space.xs },
    item: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, paddingVertical: space.sm, gap: space.xs },
    row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    title: { ...t.bodyStrong, color: colors.textDark },
    meta: { ...t.caption, color: colors.textMedium },
    actions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    error: { ...t.caption, color: colors.danger, textAlign: 'center' },
  });
}
