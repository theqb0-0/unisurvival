import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, HandCoins, PiggyBank, Plus, Repeat, Target } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Snackbar } from '../../components/snackbar';
import { Amount, Button, Card, Header, IconButton, ListRow, SectionHeader } from '../../components/ui';
import type { TileTone } from '../../components/ui';
import { categoryFor } from '../../lib/categories';
import { isoDate, parseLocal } from '../../lib/cycle';
import { DebitOrder, isMissingTable, MOCK_DEBIT_ORDERS } from '../../lib/debit-orders';
import { DEV_MOCK } from '../../lib/dev';
import { formatRand } from '../../lib/format';
import { loadMoney } from '../../lib/money-data';
import { mockMoneyTasks, MoneyTask } from '../../lib/money-tasks';
import { supabase } from '../../lib/supabase';
import type { CategoryKey, ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, radius, space, type as t } from '../../theme/tokens';

type Txn = { id: string; category: string; amount: number; note: string | null; date: string };
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const TASK_LOOK: Record<string, { Icon: typeof HandCoins; tone: TileTone }> = {
  pay: { Icon: HandCoins, tone: 'transport' },
  save: { Icon: PiggyBank, tone: 'social' },
  plan: { Icon: Target, tone: 'data' },
};

/**
 * Month view: what you spent each day (category colour) and what is due (amber dot).
 * Tap a day to see it. Opened from the runway with ?day=YYYY-MM-DD.
 */
export default function CalendarScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ day?: string }>();
  const { colors, cats } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const start = parseLocal(params.day ?? '') ?? new Date();
  const [cursor, setCursor] = useState({ year: start.getFullYear(), month: start.getMonth() });
  const [selected, setSelected] = useState(isoDate(start));
  const [tasks, setTasks] = useState<MoneyTask[]>([]);
  const [orders, setOrders] = useState<DebitOrder[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { year, month } = cursor;
    const from = new Date(year, month, 1);
    const to = new Date(year, month + 1, 1);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (!DEV_MOCK) {
        router.replace('/onboarding/splash');
        return;
      }
      const m = await loadMoney();
      setTasks(mockMoneyTasks.concat(m.tasks.map(x => ({ ...x, type: x.type as MoneyTask['type'], status: 'open' as const }))));
      setOrders(MOCK_DEBIT_ORDERS);
      setTxns(m.txns.filter(x => new Date(x.date) >= from && new Date(x.date) < to));
      return;
    }
    const [tk, tx, dO] = await Promise.all([
      supabase
        .from('money_tasks')
        .select('id, title, amount, due_date, type, status')
        .eq('user_id', user.id)
        .gte('due_date', isoDate(from))
        .lt('due_date', isoDate(to)),
      supabase
        .from('transactions')
        .select('id, category, amount, note, date')
        .eq('user_id', user.id)
        .eq('type', 'expense')
        .gte('date', from.toISOString())
        .lt('date', to.toISOString())
        .order('date', { ascending: true }),
      supabase.from('debit_orders').select('id, name, amount, day_of_month, category, active').eq('user_id', user.id).eq('active', true),
    ]);
    if (tk.error) setToast(`Couldn't load plans. ${tk.error.message}`);
    else setTasks((tk.data as MoneyTask[]) || []);
    if (tx.error) setToast(`Couldn't load spending. ${tx.error.message}`);
    else setTxns((tx.data as Txn[]) || []);
    if (dO.error && !isMissingTable(dO.error)) setToast(`Couldn't load debit orders. ${dO.error.message}`);
    setOrders(((dO.data as DebitOrder[]) || []).map(o => ({ ...o, amount: Number(o.amount) })));
  }, [cursor, router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const { year, month } = cursor;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const iso = (d: number) => isoDate(new Date(year, month, d));
  const today = isoDate(new Date());

  const byDay = useMemo(() => {
    const spend = new Map<string, Map<CategoryKey, number>>();
    for (const x of txns) {
      const k = isoDate(new Date(x.date));
      const m = spend.get(k) ?? new Map<CategoryKey, number>();
      const c = categoryFor(x.category).key;
      m.set(c, (m.get(c) ?? 0) + Number(x.amount));
      spend.set(k, m);
    }
    // Planned money per day: open plans and debit orders. Shown as an amount under the day.
    const due = new Map<string, number>();
    const add = (k: string, a: number | null | undefined) => due.set(k, (due.get(k) ?? 0) + (Number(a) || 0));
    for (const x of tasks) if (x.status === 'open') add(x.due_date, x.amount);
    for (const o of orders) add(isoDate(new Date(year, month, Math.min(o.day_of_month, daysInMonth))), o.amount);
    return { spend, due };
  }, [txns, tasks, orders, year, month, daysInMonth]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const label = new Date(year, month, 1).toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
  const shift = (n: number) => {
    const d = new Date(year, month + n, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    setSelected(isoDate(d));
  };
  const monthSpent = txns.reduce((s, x) => s + Number(x.amount), 0);
  const monthPlanned = [...byDay.due.values()].reduce((s, x) => s + x, 0);
  /** Short amount for a small cell: R150, R1.2k. */
  const short = (n: number) => (n >= 1000 ? `R${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `R${Math.round(n)}`);

  const sel = parseLocal(selected) ?? new Date();
  const dayTxns = txns.filter(x => isoDate(new Date(x.date)) === selected);
  const dayTasks = tasks.filter(x => x.due_date === selected);
  const dayOrders = orders.filter(o => Math.min(o.day_of_month, daysInMonth) === sel.getDate() && sel.getMonth() === month);
  const daySpent = dayTxns.reduce((s, x) => s + Number(x.amount), 0);
  const selLabel = `${sel.toLocaleDateString('en-ZA', { weekday: 'long' })} ${sel.getDate()} ${sel.toLocaleDateString('en-ZA', { month: 'long' })}`;

  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header back eyebrow="Money" title="Calendar" right={<IconButton Icon={Plus} label="Add a plan" onPress={() => router.push('/tasks')} />} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.monthRow}>
            <IconButton Icon={ChevronLeft} label="Previous month" variant="plain" onPress={() => shift(-1)} />
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.month}>{label}</Text>
              <Text style={styles.sub}>
                {formatRand(monthSpent)} spent{monthPlanned > 0 ? ` · ${formatRand(monthPlanned)} planned` : ''}
              </Text>
            </View>
            <IconButton Icon={ChevronRight} label="Next month" variant="plain" onPress={() => shift(1)} />
          </View>
          <View style={styles.week}>
            {WEEK.map((w, i) => (
              <Text key={i} style={styles.weekDay}>
                {w}
              </Text>
            ))}
          </View>
          <View style={styles.grid}>
            {cells.map((d, i) => {
              if (d === null) return <View key={`e${i}`} style={styles.cell} />;
              const k = iso(d);
              const m = byDay.spend.get(k);
              const top = m ? [...m.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
              const isSel = k === selected;
              const isToday = k === today;
              return (
                <Pressable
                  key={k}
                  onPress={() => setSelected(k)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSel }}
                  accessibilityLabel={`${d} ${label}${m ? ', spent' : ''}${byDay.due.has(k) ? `, ${formatRand(byDay.due.get(k) ?? 0)} planned` : ''}`}
                  style={styles.cell}
                >
                  <View style={[styles.day, isToday && styles.dayToday, isSel && styles.daySel]}>
                    <Text style={[styles.dayNum, isSel && styles.dayNumSel]}>{d}</Text>
                  </View>
                  <View style={styles.marks}>
                    <View style={[styles.spendMark, top ? { backgroundColor: cats[top].solid } : null]} />
                  </View>
                  {byDay.due.has(k) ? (
                    <Text style={styles.planned} numberOfLines={1}>
                      {(byDay.due.get(k) ?? 0) > 0 ? short(byDay.due.get(k) ?? 0) : 'Plan'}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.spendMark, { backgroundColor: cats.food.solid }]} />
              <Text style={styles.sub}>Spent (biggest category)</Text>
            </View>
            <View style={styles.legendItem}>
              <Text style={styles.planned}>R150</Text>
              <Text style={styles.sub}>Planned or due</Text>
            </View>
          </View>
        </Card>

        <SectionHeader title={selLabel} />
        {dayTxns.length + dayTasks.length + dayOrders.length === 0 ? (
          <Card>
            <Text style={styles.body}>{selected < today ? 'Nothing spent. A no-spend day.' : 'Nothing logged or due.'}</Text>
            {selected >= today ? (
              <Button label="Plan something" icon={Plus} size="sm" variant="secondary" style={{ marginTop: space.sm }} onPress={() => router.push('/tasks')} />
            ) : null}
          </Card>
        ) : (
          <Card padding="none">
            {[
              ...dayOrders.map(o => {
                const c = categoryFor(o.category);
                return <ListRow key={`o${o.id}`} title={o.name} subtitle="Debit order" Icon={Repeat} tone={c.key} amount={o.amount} />;
              }),
              ...dayTasks.map(x => {
                const look = TASK_LOOK[x.type] ?? TASK_LOOK.plan;
                return (
                  <ListRow
                    key={`t${x.id}`}
                    title={x.title}
                    subtitle={x.status === 'done' ? 'Done' : x.type === 'save' ? 'Saving, planned' : 'Planned spending'}
                    Icon={look.Icon}
                    tone={look.tone}
                    amount={x.amount ?? undefined}
                    onPress={() => router.push('/tasks')}
                  />
                );
              }),
              ...dayTxns.map(x => {
                const c = categoryFor(x.category);
                return <ListRow key={`x${x.id}`} title={x.note || c.label} subtitle={c.label} Icon={c.Icon} tone={c.key} amount={Number(x.amount)} />;
              }),
            ]}
          </Card>
        )}
        {daySpent > 0 ? (
          <View style={styles.totalRow}>
            <Text style={styles.body}>Spent this day</Text>
            <Amount value={daySpent} size="md" />
          </View>
        ) : null}
      </ScrollView>
      <Snackbar message={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md, paddingBottom: space.xxl },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.xs },
    month: { ...t.h3, color: colors.textDark },
    sub: { ...t.caption, color: colors.textMedium },
    body: { ...t.body, color: colors.textMedium },
    week: { flexDirection: 'row' },
    weekDay: { flex: 1, textAlign: 'center', ...t.caption, color: colors.muted },
    grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
    cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 4, minHeight: 62 },
    day: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    dayToday: { borderWidth: 2, borderColor: colors.green },
    daySel: { backgroundColor: colors.primary, borderColor: colors.primary },
    dayNum: { fontFamily: fonts.medium, fontSize: 14, color: colors.textDark },
    dayNumSel: { color: colors.onPrimary },
    marks: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 6, marginTop: 2 },
    spendMark: { width: 14, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
    planned: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, color: colors.warn, marginTop: 1 },
    legend: { flexDirection: 'row', gap: space.md, marginTop: space.sm, flexWrap: 'wrap' },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm, paddingHorizontal: 4 },
  });
}
