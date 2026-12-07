import { useFocusEffect, useRouter } from 'expo-router';
import { Check, Plus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Snackbar } from '../../components/snackbar';
import { Amount, Button, Card, Chip, Field, Header, IconButton, Pill, Segmented, Sheet } from '../../components/ui';
import { isoDate, parseLocal } from '../../lib/cycle';
import { DEV_MOCK } from '../../lib/dev';
import { formatRand, formatShortDate, parseRand } from '../../lib/format';
import { mockMoneyTasks, MoneyTask, MoneyTaskType, TASK_TYPES } from '../../lib/money-tasks';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

const VERB: Record<MoneyTaskType, string> = { pay: 'Pay by', save: 'Save by', plan: 'Plan for' };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The next 30 days as chips: Today, Tomorrow, then "Fri 11". */
function nextDays(n = 30) {
  const out: { iso: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    out.push({ iso: isoDate(d), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DAYS[d.getDay()]} ${d.getDate()}` });
  }
  return out;
}

export default function PlansScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [tasks, setTasks] = useState<MoneyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'open' | 'done'>('open');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<MoneyTask | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (!DEV_MOCK) {
        router.replace('/onboarding/splash');
        return;
      }
      setTasks(prev => (prev.length ? prev : mockMoneyTasks));
      return;
    }
    const { data, error } = await supabase
      .from('money_tasks')
      .select('id, title, amount, due_date, type, status, note')
      .eq('user_id', user.id)
      .order('due_date', { ascending: true });
    if (error) setToast(`Couldn't load your plans. ${error.message}`);
    else setTasks((data as MoneyTask[]) || []);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const toggle = async (task: MoneyTask) => {
    const next = task.status === 'open' ? 'done' : 'open';
    const apply = () => setTasks(prev => prev.map(x => (x.id === task.id ? { ...x, status: next } : x)));
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (DEV_MOCK) apply();
      return;
    }
    const { error } = await supabase
      .from('money_tasks')
      .update({ status: next, updated_at: new Date().toISOString() })
      .eq('id', task.id);
    if (error) return setToast(`Couldn't update that. ${error.message}`);
    apply();
    if (next === 'done') setToast(`${task.title}: done.`);
  };

  const remove = async () => {
    if (!removing) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase.from('money_tasks').delete().eq('id', removing.id);
      if (error) return setToast(`Couldn't delete that. ${error.message}`);
    }
    setTasks(prev => prev.filter(x => x.id !== removing.id));
    setToast(`${removing.title} deleted.`);
    setRemoving(null);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const today = isoDate(new Date());
  const shown = tasks.filter(x => x.status === view);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header back eyebrow="Money" title="Plans" right={<IconButton Icon={Plus} label="Add a plan" onPress={() => setAdding(true)} />} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.body}>Payments and savings with a date. They show on your runway and come off what's safe to spend.</Text>
        <View style={{ marginTop: space.md }}>
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'open', label: `Coming up (${tasks.filter(x => x.status === 'open').length})` },
              { value: 'done', label: 'Done' },
            ]}
          />
        </View>

        {shown.length === 0 ? (
          <Card style={{ marginTop: space.md }}>
            <Text style={styles.body}>
              {view === 'open' ? 'Nothing planned. Add a payment, a saving goal or a plan.' : 'Finished plans land here.'}
            </Text>
            {view === 'open' ? (
              <Button label="Add a plan" icon={Plus} size="sm" style={{ marginTop: space.sm }} onPress={() => setAdding(true)} />
            ) : null}
          </Card>
        ) : (
          <Card padding="none" style={{ marginTop: space.md }}>
            {shown.map((task, i) => {
              const done = task.status === 'done';
              const overdue = !done && task.due_date < today;
              return (
                <Pressable
                  key={task.id}
                  onLongPress={() => setRemoving(task)}
                  accessibilityHint="Hold to delete"
                  style={({ pressed }) => [styles.row, i < shown.length - 1 && styles.divider, pressed && { backgroundColor: colors.cardRaised }]}
                >
                  <Pressable
                    onPress={() => toggle(task)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    accessibilityLabel={`${task.title}, ${done ? 'done' : 'not done'}`}
                    hitSlop={10}
                    style={[styles.check, done && styles.checkOn]}
                  >
                    {done ? <Check size={16} color={colors.onLime} strokeWidth={3} /> : null}
                  </Pressable>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.title, done && styles.titleDone]} numberOfLines={1}>
                        {task.title}
                      </Text>
                      {overdue ? <Pill label="Overdue" tone="tight" /> : null}
                    </View>
                    <Text style={styles.sub}>
                      {VERB[task.type] ?? 'For'} {formatShortDate(task.due_date)}
                    </Text>
                  </View>
                  {task.amount != null ? <Amount value={task.amount} size="md" tone={done ? 'muted' : 'default'} /> : null}
                </Pressable>
              );
            })}
          </Card>
        )}
        <Text style={[styles.sub, { marginTop: space.sm }]}>Hold a plan to delete it.</Text>
      </ScrollView>

      <AddPlanSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSaved={(task, mock) => {
          setAdding(false);
          setToast(`${task.title} planned for ${formatShortDate(task.due_date)}.`);
          if (mock) setTasks(prev => [...prev, task].sort((a, b) => a.due_date.localeCompare(b.due_date)));
          else load();
        }}
      />
      <Sheet
        visible={!!removing}
        onClose={() => setRemoving(null)}
        title="Delete this plan?"
        footer={<Button label="Delete" block onPress={remove} />}
      >
        <Text style={styles.body}>
          {removing ? `${removing.title}${removing.amount != null ? `, ${formatRand(removing.amount)}` : ''}. This can't be undone.` : ''}
        </Text>
      </Sheet>
      <Snackbar message={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

function AddPlanSheet({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: (task: MoneyTask, mock: boolean) => void;
}) {
  const { colors } = useTheme();
  const [type, setType] = useState<MoneyTaskType>('pay');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState(isoDate(new Date()));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const days = useMemo(() => nextDays(), []);

  const save = async () => {
    const value = amount.trim() ? parseRand(amount) : null;
    if (!title.trim()) return setError('Give it a name.');
    if (value !== null && (!Number.isFinite(value) || value <= 0)) return setError('Amount must be more than R0.');
    if (!parseLocal(due)) return setError('Pick a day.');
    setError(null);
    setSaving(true);
    const row = { title: title.trim(), amount: value, due_date: due, type, status: 'open' as const };
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      if (!DEV_MOCK) return setError('Sign in to save plans.');
      onSaved({ id: String(Date.now()), ...row }, true);
    } else {
      const { error: err } = await supabase.from('money_tasks').insert({ ...row, user_id: user.id });
      setSaving(false);
      if (err) return setError(`Couldn't save. ${err.message}`);
      onSaved({ id: 'new', ...row }, false);
    }
    setTitle('');
    setAmount('');
    setDue(isoDate(new Date()));
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Add a plan" footer={<Button label="Save" block loading={saving} onPress={save} />}>
      <Segmented value={type} onChange={setType} options={TASK_TYPES} />
      <Field
        label={type === 'pay' ? 'Who or what' : type === 'save' ? 'Saving for' : 'What'}
        value={title}
        onChangeText={setTitle}
        placeholder={type === 'pay' ? 'Like Pay Nandi back' : type === 'save' ? "Like Zintle's birthday" : 'Like textbook deposit'}
        maxLength={50}
      />
      <Field label="Amount" money value={amount} onChangeText={setAmount} placeholder="Optional" maxLength={9} />
      <Text style={{ ...t.label, color: colors.textDark, marginTop: space.sm, marginBottom: 6 }}>When</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }} keyboardShouldPersistTaps="handled">
        {days.map(d => (
          <Chip key={d.iso} label={d.label} role="radio" selected={due === d.iso} onPress={() => setDue(d.iso)} />
        ))}
      </ScrollView>
      {error ? <Text style={{ ...t.caption, color: colors.danger, marginTop: space.sm }}>{error}</Text> : null}
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md, paddingBottom: space.xxl },
    body: { ...t.body, color: colors.textMedium },
    row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, minHeight: 64, paddingVertical: space.xs },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
    check: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: colors.inputLine,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkOn: { backgroundColor: colors.lime, borderColor: colors.lime },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    title: { ...t.bodyStrong, color: colors.textDark, flexShrink: 1 },
    titleDone: { color: colors.textMedium, textDecorationLine: 'line-through' },
    sub: { ...t.caption, color: colors.textMedium, marginTop: 2 },
  });
}
