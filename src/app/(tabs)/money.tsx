import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  HandCoins,
  PiggyBank,
  Plus,
  Repeat,
  Target,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLogSheet } from '../../components/log-sheet';
import { Snackbar } from '../../components/snackbar';
import {
  Amount,
  Bar,
  Button,
  Card,
  Chip,
  Field,
  Header,
  IconButton,
  ListRow,
  Segmented,
  Sheet,
} from '../../components/ui';
import type { TileTone } from '../../components/ui';
import { CATEGORIES, categoryByKey, categoryFor } from '../../lib/categories';
import { isoDate } from '../../lib/cycle';
import { DebitOrder } from '../../lib/debit-orders';
import { formatRand, formatShortDate, ordinal, parseRand } from '../../lib/format';
import { Debt, isFlexible, loadMoney, MoneyData, summarise, UpcomingItem } from '../../lib/money-data';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { NAV_CLEARANCE, space, type as t } from '../../theme/tokens';

type View_ = 'upcoming' | 'debts' | 'orders';

const TASK_LOOK: Record<string, { Icon: typeof HandCoins; tone: TileTone; verb: string }> = {
  pay: { Icon: HandCoins, tone: 'transport', verb: 'Pay by' },
  save: { Icon: PiggyBank, tone: 'social', verb: 'Save by' },
  plan: { Icon: Target, tone: 'data', verb: 'Plan for' },
};

function lookFor(u: UpcomingItem) {
  if (u.kind === 'task') return TASK_LOOK[u.type] ?? TASK_LOOK.plan;
  return { Icon: Repeat, tone: categoryFor(u.type).key as TileTone, verb: 'Debit order,' };
}

type Confirm =
  | { kind: 'settle'; debt: Debt }
  | { kind: 'remove-order'; order: DebitOrder }
  | null;

export default function MoneyScreen() {
  const router = useRouter();
  const { colors, cats } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { version, openIncome } = useLogSheet();
  const [data, setData] = useState<MoneyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<View_>('upcoming');
  const [toast, setToast] = useState<string | null>(null);
  const [debtSheet, setDebtSheet] = useState(false);
  const [orderSheet, setOrderSheet] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const d = await loadMoney();
    if (d.signedOut) {
      router.replace('/onboarding/splash');
      return;
    }
    if (d.errors.length) setToast(d.errors[0]);
    setData(d);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );
  useEffect(() => {
    if (version > 0) load();
  }, [version, load]);

  const view = useMemo(() => (data ? summarise(data) : null), [data]);

  if (loading || !data || !view) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const isMock = async () => !(await supabase.auth.getUser()).data.user;

  const doConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    if (await isMock()) {
      if (confirm.kind === 'settle') setData({ ...data, debts: data.debts.filter(d => d.id !== confirm.debt.id) });
      else setData({ ...data, orders: data.orders.filter(o => o.id !== confirm.order.id) });
      setBusy(false);
      setConfirm(null);
      return;
    }
    const { error } =
      confirm.kind === 'settle'
        ? await supabase.from('debts').update({ settled: true }).eq('id', confirm.debt.id)
        : await supabase.from('debit_orders').update({ active: false }).eq('id', confirm.order.id);
    setBusy(false);
    if (error) {
      setToast(`Couldn't save that. ${error.message}`);
      return;
    }
    setToast(confirm.kind === 'settle' ? `Settled with ${confirm.debt.name}.` : `${confirm.order.name} removed.`);
    setConfirm(null);
    load();
  };

  const flexible = isFlexible(data.profile);
  const goal = view.upcoming.find(u => u.kind === 'task' && u.type === 'save');
  const foodBudget = Number(data.profile?.food_budget) || 0;
  const foodSpent = view.byCategory.find(([k]) => k === 'food')?.[1] ?? 0;
  const iOwe = data.debts.filter(d => d.direction === 'i_owe');
  const owedToMe = data.debts.filter(d => d.direction === 'owed_to_me');
  const now = new Date();
  const month = now.toLocaleString('en-ZA', { month: 'long' });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.green}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <View style={styles.headerWrap}>
          <Header
            eyebrow={
              view.cycle.mode === 'payday'
                ? `Until payday, ${formatShortDate(isoDate(view.cycle.end))}`
                : view.cycle.mode === 'target'
                  ? `Until ${formatShortDate(isoDate(view.cycle.end))}`
                  : `Since ${formatShortDate(isoDate(view.cycle.start))}`
            }
            title="Money"
            right={<IconButton Icon={CalendarDays} label={`${month} calendar`} variant="plain" onPress={() => router.push('/calendar')} />}
          />
        </View>

        <View style={styles.numberBlock}>
          <Text style={styles.heroSub}>{view.cycle.mode === 'payday' ? 'Upcoming payments before payday' : 'Upcoming payments'}</Text>
          <View style={styles.inline}>
            <Amount value={view.spokenFor} size="xl" />
            <Text style={styles.heroSub}>of {formatRand(Math.max(view.left, 0))} left</Text>
          </View>
          <View style={{ marginTop: space.sm }}>
            <Bar
              height={12}
              max={Math.max(view.left, view.spokenFor, 1)}
              segments={[
                { value: view.owe, color: cats.transport.solid },
                { value: view.ordersDue, color: cats.data.solid },
                { value: view.tasksDue, color: cats.personal.solid },
              ]}
              accessibilityLabel={`${formatRand(view.spokenFor)} in upcoming payments: ${formatRand(view.owe)} debts, ${formatRand(view.ordersDue)} debit orders, ${formatRand(view.tasksDue)} planned payments`}
            />
          </View>
          <View style={styles.legend}>
            <Legend color={cats.transport.solid} label={`Debts ${formatRand(view.owe)}`} styles={styles} />
            <Legend color={cats.data.solid} label={`Debit orders ${formatRand(view.ordersDue)}`} styles={styles} />
            <Legend color={cats.personal.solid} label={`Planned ${formatRand(view.tasksDue)}`} styles={styles} />
          </View>
          <View style={styles.freeRow}>
            <Text style={styles.heroText}>Available after upcoming payments</Text>
            <Amount value={view.free} size="lg" tone="positive" />
          </View>
          <View style={styles.inRow}>
            <Button label="Money in" icon={HandCoins} size="sm" variant="secondary" onPress={openIncome} />
            {view.extra > 0 ? <Text style={styles.inNote}>Includes {formatRand(view.extra)} money in</Text> : null}
          </View>
        </View>

        {data?.dataPerGb ? (
          <Card style={{ marginTop: space.md }}>
            <Text style={styles.heroText}>You pay about {formatRand(data.dataPerGb)} a GB for data</Text>
            <Text style={[styles.muted, { marginTop: 2 }]}>
              {data.dataPerGb > 60
                ? 'Small daily bundles cost the most. A monthly or night bundle could stretch the same money further.'
                : 'That is a good rate. Keep buying the same way.'}
            </Text>
          </Card>
        ) : null}

        <Card style={{ marginTop: space.md }}>
          <View style={styles.cardHead}>
            <Text style={styles.heroText} accessibilityRole="header">
              This month
            </Text>
            <Text style={styles.muted}>{formatRand(view.spent)} spent</Text>
          </View>
          {view.byCategory.length === 0 ? (
            <Text style={[styles.muted, { marginTop: space.xs }]}>Nothing logged yet. Tap Log to add your first spend.</Text>
          ) : (
            view.byCategory.slice(0, 5).map(([key, value]) => (
              <View key={key} style={styles.barRow}>
                <Text style={styles.barLabel} numberOfLines={1}>
                  {categoryByKey(key).label}
                </Text>
                <View style={{ flex: 1 }}>
                  <Bar value={value} max={view.byCategory[0][1]} color={cats[key].solid} height={10} />
                </View>
                <Amount value={value} size="sm" style={styles.barAmount} />
              </View>
            ))
          )}
          {foodBudget ? (
            <View style={styles.foodLine}>
              <Text style={styles.muted}>
                Food money: {formatRand(Math.max(foodBudget - foodSpent, 0))} of {formatRand(foodBudget)} left
              </Text>
              <Bar value={Math.min(foodSpent, foodBudget)} max={foodBudget} color={cats.food.solid} height={6} />
            </View>
          ) : null}
        </Card>

        {goal ? (
          <Card style={{ marginTop: space.sm }} onPress={() => router.push('/tasks')} accessibilityLabel={`Saving goal: ${goal.title}`}>
            <View style={styles.goalRow}>
              <PiggyBank size={22} color={colors.textDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.bodyStrong} numberOfLines={1}>
                  {goal.title}
                </Text>
                <Text style={styles.muted}>Save by {formatShortDate(isoDate(goal.date))}</Text>
              </View>
              {goal.amount ? <Amount value={goal.amount} size="md" /> : null}
            </View>
          </Card>
        ) : null}

        <Card style={{ marginTop: space.sm }}>
          <Text style={styles.heroText} accessibilityRole="header">
            {flexible ? 'Money in' : 'Money in since payday'}
          </Text>
          <Text style={[styles.muted, { marginTop: 2 }]}>A record of what arrived, in case you need to show it.</Text>
          <View style={styles.inList}>
            <View style={styles.inItem}>
              <Text style={[styles.bodyStrong, { flex: 1 }]}>{flexible ? 'What you had' : 'Income'}</Text>
              <Text style={styles.muted}>
                {flexible
                  ? `On ${formatShortDate(isoDate(view.cycle.start))}`
                  : data.profile?.cycle_start
                    ? `Landed ${formatShortDate(data.profile.cycle_start)}`
                    : `Payday ${formatShortDate(isoDate(view.cycle.start))}`}
              </Text>
              <Amount value={Number(data.profile?.allowance) || 0} size="sm" tone="positive" plus />
            </View>
            {data.income.map(x => (
              <View key={x.id} style={styles.inItem}>
                <Text style={[styles.bodyStrong, { flex: 1 }]} numberOfLines={1}>
                  {x.note || 'Money in'}
                </Text>
                <Text style={styles.muted}>{formatShortDate(x.date)}</Text>
                <Amount value={Number(x.amount)} size="sm" tone="positive" plus />
              </View>
            ))}
          </View>
        </Card>

        <View style={{ marginTop: space.lg }}>
          <Segmented
            accessibilityLabel="Money views"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'debts', label: 'Debts' },
              { value: 'orders', label: 'Debit orders' },
            ]}
          />
        </View>

        {tab === 'upcoming' ? (
          <View style={styles.section}>
            {view.upcoming.length === 0 ? (
              <Card>
                <Text style={styles.body}>Nothing due. Plan a payment or add a debit order.</Text>
              </Card>
            ) : (
              <Card padding="none">
                {view.upcoming.map((u, i, arr) => {
                  const look = lookFor(u);
                  return (
                    <ListRow
                      key={`${u.kind}-${u.id}`}
                      title={u.title}
                      subtitle={`${look.verb} ${formatShortDate(isoDate(u.date))}`}
                      Icon={look.Icon}
                      tone={look.tone}
                      amount={u.amount || undefined}
                      divider={i < arr.length - 1}
                    />
                  );
                })}
              </Card>
            )}
            <View style={styles.actionsRow}>
              <Button label="Plan a payment" icon={Plus} size="md" variant="secondary" onPress={() => router.push('/tasks')} />
              <Button label="Month view" icon={CalendarDays} size="md" variant="ghost" onPress={() => router.push('/calendar')} />
            </View>
          </View>
        ) : null}

        {tab === 'debts' ? (
          <View style={styles.section}>
            <Card>
              <View style={styles.netRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>You owe</Text>
                  <Amount value={view.owe} size="lg" />
                </View>
                <View style={styles.divider} />
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={styles.muted}>Owed to you</Text>
                  <Amount value={view.owed} size="lg" tone="positive" />
                </View>
              </View>
              <View style={styles.netLine}>
                <Text style={styles.muted}>Net position</Text>
                <Text style={styles.netText}>
                  {view.net === 0
                    ? 'Even'
                    : view.net > 0
                      ? `${formatRand(view.net)} more coming to you`
                      : `${formatRand(-view.net)} more owed than coming to you`}
                </Text>
              </View>
            </Card>

            <DebtList
              title="You owe"
              items={iOwe}
              empty="You don't owe anyone. Nice."
              Icon={ArrowUpRight}
              tone="transport"
              action="Settle"
              onAction={d => setConfirm({ kind: 'settle', debt: d })}
              styles={styles}
            />
            <DebtList
              title="Owed to you"
              items={owedToMe}
              empty="Nobody owes you right now."
              Icon={ArrowDownLeft}
              tone="social"
              action="Paid"
              incoming
              onAction={d => setConfirm({ kind: 'settle', debt: d })}
              styles={styles}
            />
            <Button label="Add a debt" icon={Plus} block style={{ marginTop: space.md }} onPress={() => setDebtSheet(true)} />
          </View>
        ) : null}

        {tab === 'orders' ? (
          <View style={styles.section}>
            {data.ordersMissing ? (
              <Card>
                <Text style={styles.bodyStrong}>Debit orders need one database update</Text>
                <Text style={[styles.body, { marginTop: 4 }]}>
                  Run supabase/migrations/20261207_debit_orders.sql in the Supabase SQL editor, then pull down to refresh.
                </Text>
              </Card>
            ) : (
              <>
                {data.orders.length === 0 ? (
                  <Card>
                    <Text style={styles.body}>
                      Add the things that leave your account every month, like a phone contract or Spotify. They come off your
                      available money before they hit.
                    </Text>
                  </Card>
                ) : (
                  <Card padding="none">
                    {data.orders.map((o, i, arr) => {
                      const c = categoryFor(o.category);
                      return (
                        <ListRow
                          key={o.id}
                          title={o.name}
                          subtitle={`Every ${ordinal(o.day_of_month)}`}
                          Icon={c.Icon}
                          tone={c.key}
                          trailing={
                            <View style={styles.trail}>
                              <Amount value={o.amount} size="md" />
                              <Button
                                label="Remove"
                                size="sm"
                                variant="ghost"
                                onPress={() => setConfirm({ kind: 'remove-order', order: o })}
                              />
                            </View>
                          }
                          divider={i < arr.length - 1}
                        />
                      );
                    })}
                  </Card>
                )}
                <Button
                  label="Add a debit order"
                  icon={Plus}
                  block
                  style={{ marginTop: space.md }}
                  onPress={() => setOrderSheet(true)}
                />
              </>
            )}
          </View>
        ) : null}
      </ScrollView>

      <AddDebtSheet
        visible={debtSheet}
        onClose={() => setDebtSheet(false)}
        onSaved={(d, mock) => {
          setDebtSheet(false);
          setToast(`Added ${d.name}.`);
          if (mock) setData({ ...data, debts: [d, ...data.debts] });
          else load();
        }}
      />
      <AddOrderSheet
        visible={orderSheet}
        onClose={() => setOrderSheet(false)}
        onSaved={(o, mock) => {
          setOrderSheet(false);
          setToast(`Added ${o.name}.`);
          if (mock) setData({ ...data, orders: [...data.orders, o] });
          else load();
        }}
      />
      <Sheet
        visible={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === 'remove-order' ? 'Remove debit order?' : 'Settle up?'}
        footer={
          <Button
            label={confirm?.kind === 'remove-order' ? 'Remove it' : 'Yes, settled'}
            block
            loading={busy}
            onPress={doConfirm}
          />
        }
      >
        <Text style={styles.body}>
          {confirm?.kind === 'settle'
            ? confirm.debt.direction === 'i_owe'
              ? `You paid ${confirm.debt.name} back ${formatRand(confirm.debt.amount)}.`
              : `${confirm.debt.name} paid you back ${formatRand(confirm.debt.amount)}.`
            : confirm?.kind === 'remove-order'
              ? `${confirm.order.name} stops counting against your month. It does not cancel the debit order at your bank.`
              : ''}
        </Text>
      </Sheet>
      <Snackbar message={toast} onDismiss={() => setToast(null)} bottom={110} />
    </SafeAreaView>
  );
}

type Styles = ReturnType<typeof createStyles>;

function Legend({ color, label, styles }: { color: string; label: string; styles: Styles }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function DebtList({
  title,
  items,
  empty,
  Icon,
  tone,
  action,
  incoming,
  onAction,
  styles,
}: {
  title: string;
  items: Debt[];
  empty: string;
  Icon: typeof ArrowUpRight;
  tone: TileTone;
  action: string;
  incoming?: boolean;
  onAction: (d: Debt) => void;
  styles: Styles;
}) {
  return (
    <>
      <Text style={styles.listTitle} accessibilityRole="header">
        {title}
      </Text>
      {items.length === 0 ? (
        <Text style={styles.body}>{empty}</Text>
      ) : (
        <Card padding="none">
          {items.map((d, i) => (
            <ListRow
              key={d.id}
              title={d.name}
              subtitle={d.detail || (d.created_at ? `Since ${formatShortDate(d.created_at)}` : undefined)}
              Icon={Icon}
              tone={tone}
              trailing={
                <View style={styles.trail}>
                  <Amount value={d.amount} size="md" tone={incoming ? 'positive' : 'default'} plus={incoming} />
                  <Button label={action} size="sm" variant="secondary" onPress={() => onAction(d)} />
                </View>
              }
              divider={i < items.length - 1}
            />
          ))}
        </Card>
      )}
    </>
  );
}

function AddDebtSheet({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: (d: Debt, mock: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [detail, setDetail] = useState('');
  const [direction, setDirection] = useState<Debt['direction']>('i_owe');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setName('');
    setAmount('');
    setDetail('');
    setDirection('i_owe');
    setError(null);
  };

  const save = async () => {
    const value = parseRand(amount);
    if (!name.trim()) return setError('Add a name.');
    if (!Number.isFinite(value) || value <= 0) return setError('Add an amount above R0.');
    setError(null);
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const row = { name: name.trim(), amount: value, direction, detail: detail.trim() || null };
    if (!user) {
      setSaving(false);
      onSaved({ id: String(Date.now()), ...row }, true);
      reset();
      return;
    }
    const { error: err } = await supabase.from('debts').insert({ ...row, user_id: user.id, settled: false });
    setSaving(false);
    if (err) return setError(`Couldn't save. ${err.message}`);
    onSaved({ id: 'new', ...row }, false);
    reset();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Add a debt"
      footer={<Button label="Save" block loading={saving} onPress={save} />}
    >
      <Segmented
        value={direction}
        onChange={setDirection}
        options={[
          { value: 'i_owe', label: 'I owe them' },
          { value: 'owed_to_me', label: 'They owe me' },
        ]}
      />
      <Field label="Who" value={name} onChangeText={setName} placeholder="Name or store" maxLength={40} />
      <Field label="How much" money value={amount} onChangeText={setAmount} placeholder="0" maxLength={9} />
      <Field label="What for" value={detail} onChangeText={setDetail} placeholder="Optional, like taxi money" maxLength={60} error={error} />
    </Sheet>
  );
}

/** Defaults: the debit orders people most often have. Tap one to fill in the name and category. */
const ORDER_SUGGESTIONS = [
  { name: 'Phone contract', category: 'Data' },
  { name: 'Data contract', category: 'Data' },
  { name: 'Spotify', category: 'Music' },
  { name: 'Gym', category: 'Hobbies' },
  { name: 'Funeral cover', category: 'Other' },
  { name: 'Bank fees', category: 'Fees' },
];

function AddOrderSheet({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: (o: DebitOrder, mock: boolean) => void;
}) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('');
  const [category, setCategory] = useState('Data');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const value = parseRand(amount);
    const d = parseInt(day, 10);
    if (!name.trim()) return setError('Add a name.');
    if (!Number.isFinite(value) || value <= 0) return setError('Add an amount above R0.');
    if (!Number.isInteger(d) || d < 1 || d > 31) return setError('Pick a day from 1 to 31.');
    setError(null);
    setSaving(true);
    const row = { name: name.trim(), amount: value, day_of_month: d, category, active: true };
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      onSaved({ id: String(Date.now()), ...row }, true);
      return;
    }
    const { error: err } = await supabase.from('debit_orders').insert({ ...row, user_id: user.id });
    setSaving(false);
    if (err) return setError(`Couldn't save. ${err.message}`);
    onSaved({ id: 'new', ...row }, false);
    setName('');
    setAmount('');
    setDay('');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Add a debit order"
      footer={<Button label="Save" block loading={saving} onPress={save} />}
    >
      <Text style={{ ...t.label, color: colors.textDark, marginBottom: 6 }}>Common ones</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginBottom: space.xs }}>
        {ORDER_SUGGESTIONS.map(o => (
          <Chip
            key={o.name}
            label={o.name}
            selected={name === o.name}
            onPress={() => {
              setName(o.name);
              setCategory(o.category);
            }}
          />
        ))}
      </View>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Like Vodacom contract" maxLength={40} />
      <Field label="Amount each month" money value={amount} onChangeText={setAmount} placeholder="0" maxLength={9} />
      <Field
        label="Day it leaves your account"
        value={day}
        onChangeText={x => setDay(x.replace(/[^0-9]/g, '').slice(0, 2))}
        placeholder="1 to 31"
        keyboardType="number-pad"
        error={error}
      />
      <Text style={{ ...t.label, color: colors.textDark, marginTop: space.sm, marginBottom: 6 }}>Category</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {CATEGORIES.map(c => (
          <Chip
            key={c.key}
            label={c.label}
            Icon={c.Icon}
            category={c.key}
            role="radio"
            selected={category === c.label}
            onPress={() => setCategory(c.label)}
          />
        ))}
      </View>
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md + 4, paddingBottom: NAV_CLEARANCE },
    headerWrap: { marginHorizontal: -space.md },
    numberBlock: { marginTop: space.xs },
    inRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md, flexWrap: 'wrap' },
    inNote: { ...t.caption, color: colors.textMedium, flexShrink: 1 },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 8 },
    barLabel: { ...t.body, color: colors.textDark, width: 96 },
    barAmount: { width: 60, textAlign: 'right' },
    foodLine: { gap: 6, marginTop: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline },
    goalRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    inList: { marginTop: space.sm, gap: space.xs },
    inItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    heroSub: { ...t.body, color: colors.textMedium },
    heroText: { ...t.bodyStrong, color: colors.textDark },
    inline: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs, marginTop: 2 },
    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendDot: { width: 10, height: 10, borderRadius: 5 },
    legendText: { ...t.caption, color: colors.textMedium },
    freeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: space.md,
      paddingTop: space.sm,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    section: { marginTop: space.md },
    actionsRow: { flexDirection: 'row', gap: space.xs, marginTop: space.sm, flexWrap: 'wrap' },
    body: { ...t.body, color: colors.textMedium },
    bodyStrong: { ...t.bodyStrong, color: colors.textDark },
    muted: { ...t.label, color: colors.textMedium },
    netRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
    divider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.hairline },
    netLine: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: space.sm,
      paddingTop: space.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.hairline,
      gap: space.sm,
    },
    netText: { ...t.label, color: colors.textDark, flexShrink: 1, textAlign: 'right' },
    listTitle: { ...t.h3, color: colors.textDark, marginTop: space.lg, marginBottom: space.xs },
    trail: { alignItems: 'flex-end', gap: 2 },
  });
}
