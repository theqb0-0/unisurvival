import { useFocusEffect, useRouter } from 'expo-router';
import { CalendarDays, HandCoins, PiggyBank, Plus, Smartphone, Target } from 'lucide-react-native';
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
  Hero,
  IconButton,
  ListRow,
  Pill,
  QuickAction,
  QuickActionRow,
  Runway,
  SectionHeader,
  Wordmark,
} from '../../components/ui';
import type { TileTone } from '../../components/ui';
import { categoryByKey, categoryFor } from '../../lib/categories';
import { dayInCycle, isoDate, pace, PACE_LABEL, payCycle } from '../../lib/cycle';
import { DEV_MOCK } from '../../lib/dev';
import { formatRand, formatShortDate } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { CategoryKey, ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

type Profile = { name: string | null; allowance: number | null; payday: number | null };
type Txn = { id: string; category: string; amount: number; note: string | null; date: string };
type MoneyTask = { id: string; title: string; amount: number | null; due_date: string; type: string };

const TASK_LOOK: Record<string, { Icon: typeof HandCoins; tone: TileTone; verb: string }> = {
  pay: { Icon: HandCoins, tone: 'transport', verb: 'Pay by' },
  save: { Icon: PiggyBank, tone: 'social', verb: 'Save by' },
  plan: { Icon: Target, tone: 'data', verb: 'Plan for' },
};

/** Sipho's month, for UI work with EXPO_PUBLIC_DEV_MOCK=1 only. */
function mockData(): { profile: Profile; txns: Txn[]; tasks: MoneyTask[] } {
  const cycle = payCycle(1);
  const pattern: [string, number, string][] = [
    ['Food', 86, 'Checkers'], ['Transport', 18, 'Taxi'], ['Data', 29, '1GB bundle'], ['Food', 42, 'Bread and eggs'],
    ['Social', 60, 'Braai'], ['Transport', 18, 'Taxi'], ['Personal', 45, 'Toiletries'], ['Food', 35, 'Kota'],
  ];
  const txns: Txn[] = [];
  for (let d = 1; d <= cycle.today; d++) {
    if (d % 3 === 0) continue;
    const [category, amount, note] = pattern[d % pattern.length];
    const date = new Date(cycle.start.getFullYear(), cycle.start.getMonth(), cycle.start.getDate() + d - 1, 12);
    txns.push({ id: String(d), category, amount, note, date: date.toISOString() });
  }
  const inDays = (n: number) => isoDate(new Date(Date.now() + n * 86400000));
  return {
    profile: { name: 'Sipho', allowance: 1500, payday: 1 },
    txns: txns.reverse(),
    tasks: [
      { id: 't1', title: 'Pay Nandi back', amount: 150, due_date: inDays(3), type: 'pay' },
      { id: 't2', title: "Zintle's birthday", amount: 120, due_date: inDays(6), type: 'save' },
    ],
  };
}

export default function HomeScreen() {
  const router = useRouter();
  const { colors, cats } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { openLog, version } = useLogSheet();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [tasks, setTasks] = useState<MoneyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (!DEV_MOCK) {
        router.replace('/onboarding/splash');
        return;
      }
      const m = mockData();
      setProfile(m.profile);
      setTxns(m.txns);
      setTasks(m.tasks);
      return;
    }

    const { data: p, error: pErr } = await supabase
      .from('profiles')
      .select('name, allowance, payday')
      .eq('id', user.id)
      .single();
    if (pErr) {
      setToast(`Couldn't load your profile. ${pErr.message}`);
      return;
    }
    setProfile(p as Profile);

    const cycle = payCycle((p as Profile).payday);
    const [txRes, taskRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('id, category, amount, note, date')
        .eq('user_id', user.id)
        .eq('type', 'expense')
        .gte('date', cycle.start.toISOString())
        .order('date', { ascending: false }),
      supabase
        .from('money_tasks')
        .select('id, title, amount, due_date, type')
        .eq('user_id', user.id)
        .eq('status', 'open')
        .gte('due_date', isoDate(new Date()))
        .order('due_date', { ascending: true })
        .limit(10),
    ]);
    if (txRes.error) setToast(`Couldn't load your spending. ${txRes.error.message}`);
    else setTxns((txRes.data as Txn[]) || []);
    if (taskRes.error) setToast(`Couldn't load what's coming up. ${taskRes.error.message}`);
    else setTasks((taskRes.data as MoneyTask[]) || []);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  // Reload after every expense saved from the Log sheet.
  useEffect(() => {
    if (version > 0) load();
  }, [version, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const view = useMemo(() => {
    const cycle = payCycle(profile?.payday);
    const allowance = Number(profile?.allowance) || 0;
    const spent = txns.reduce((s, x) => s + Number(x.amount), 0);
    const left = allowance - spent;
    const planned = tasks
      .filter(x => x.type === 'pay' && x.amount && (dayInCycle(cycle, x.due_date) ?? 0) >= cycle.today)
      .reduce((s, x) => s + Number(x.amount), 0);
    const safeToday = Math.max(0, (left - planned) / cycle.daysToCover);

    // Runway: the category you spent most on, per day.
    const perDay = new Map<number, Map<CategoryKey, number>>();
    for (const x of txns) {
      const day = dayInCycle(cycle, x.date);
      if (!day) continue;
      const key = categoryFor(x.category).key;
      const m = perDay.get(day) ?? new Map<CategoryKey, number>();
      m.set(key, (m.get(key) ?? 0) + Number(x.amount));
      perDay.set(day, m);
    }
    const runway = Array.from({ length: cycle.days }, (_, i) => {
      const m = perDay.get(i + 1);
      if (!m) return null;
      return [...m.entries()].sort((a, b) => b[1] - a[1])[0][0];
    });
    const due = tasks.map(x => dayInCycle(cycle, x.due_date)).filter((d): d is number => d !== null);

    const totals = new Map<CategoryKey, number>();
    for (const x of txns) {
      const key = categoryFor(x.category).key;
      totals.set(key, (totals.get(key) ?? 0) + Number(x.amount));
    }
    const byCategory = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    return {
      cycle,
      allowance,
      spent,
      left,
      planned,
      safeToday,
      runway,
      due,
      byCategory,
      pace: pace(safeToday, allowance, cycle.days),
    };
  }, [profile, txns, tasks]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const { cycle } = view;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
  const name = profile?.name?.trim() || 'there';
  const paydayLine =
    cycle.today === 1
      ? 'Payday today'
      : cycle.daysToPayday === 1
        ? 'Payday tomorrow'
        : `Payday in ${cycle.daysToPayday} days`;
  const needsSetup = view.allowance <= 0;
  const maxCat = view.byCategory[0]?.[1] ?? 1;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />}
      >
        <View style={styles.top}>
          <Wordmark height={20} />
          <IconButton Icon={CalendarDays} label="Money calendar" onPress={() => router.push('/calendar')} />
        </View>

        <Hero>
          <View style={styles.heroTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.hello} numberOfLines={1}>
                {greeting}, {name}
              </Text>
              <Text style={styles.heroSub}>{paydayLine}</Text>
            </View>
            {needsSetup ? null : <Pill label={PACE_LABEL[view.pace]} tone={view.pace} onHero />}
          </View>

          {needsSetup ? (
            <View style={{ marginTop: space.md }}>
              <Text style={styles.hello}>Add your allowance and payday to see what's safe to spend each day.</Text>
              <Button
                label="Set up my month"
                variant="lime"
                style={{ marginTop: space.sm }}
                onPress={() => router.push('/me')}
              />
            </View>
          ) : (
            <>
              <Text style={[styles.heroSub, { marginTop: space.md }]}>Safe to spend today</Text>
              <Amount value={view.safeToday} size="hero" tone="lime" />
              <Text style={styles.heroSub}>
                {view.left >= 0
                  ? `${formatRand(view.left)} left to cover ${cycle.daysToCover} ${cycle.daysToCover === 1 ? 'day' : 'days'}`
                  : `${formatRand(-view.left)} past your budget this month`}
                {view.planned > 0 ? `, ${formatRand(view.planned)} already planned` : ''}
              </Text>
              <View style={{ marginTop: space.sm }}>
                <Runway
                  days={cycle.days}
                  today={cycle.today}
                  spent={view.runway}
                  due={view.due}
                  onPressDay={() => router.push('/calendar')}
                />
              </View>
            </>
          )}
        </Hero>

        <View style={styles.actions}>
          <QuickActionRow>
            <QuickAction label="Log" Icon={Plus} tone="lime" onPress={() => openLog()} />
            <QuickAction label="Pay back" Icon={HandCoins} tone="transport" onPress={() => router.push('/money')} />
            <QuickAction label="Plan" Icon={PiggyBank} tone="social" onPress={() => router.push('/tasks')} />
            <QuickAction
              label="Data"
              Icon={Smartphone}
              tone="data"
              onPress={() => openLog({ category: 'Data' })}
              accessibilityHint="Log a data or airtime purchase"
            />
          </QuickActionRow>
        </View>

        <SectionHeader title="Coming up" action={{ label: 'See all', onPress: () => router.push('/tasks') }} />
        {tasks.length === 0 ? (
          <Card>
            <Text style={styles.body}>Plan a payment or a saving goal, and it shows up on your runway.</Text>
            <Button
              label="Plan something"
              size="sm"
              variant="secondary"
              style={{ marginTop: space.sm }}
              onPress={() => router.push('/tasks')}
            />
          </Card>
        ) : (
          <Card padding="none">
            {tasks.slice(0, 3).map((task, i, arr) => {
              const look = TASK_LOOK[task.type] ?? TASK_LOOK.plan;
              return (
                <ListRow
                  key={task.id}
                  title={task.title}
                  subtitle={`${look.verb} ${formatShortDate(task.due_date)}`}
                  Icon={look.Icon}
                  tone={look.tone}
                  amount={task.amount ?? undefined}
                  onPress={() => router.push('/tasks')}
                  divider={i < arr.length - 1}
                />
              );
            })}
          </Card>
        )}

        <SectionHeader title="Since payday" />
        <Card>
          {view.byCategory.length === 0 ? (
            <Text style={styles.body}>Nothing logged since payday. Tap + to log your first spend.</Text>
          ) : (
            <>
              <View style={styles.spentRow}>
                <Amount value={view.spent} size="lg" />
                <Text style={styles.muted}>spent of {formatRand(view.allowance)}</Text>
              </View>
              {view.byCategory.map(([key, value]) => {
                const c = categoryByKey(key);
                return (
                  <View key={key} style={styles.barRow}>
                    <Text style={styles.barLabel} numberOfLines={1}>
                      {c.label}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Bar value={value} max={maxCat} color={cats[key].solid} />
                    </View>
                    <Amount value={value} size="sm" style={styles.barAmount} />
                  </View>
                );
              })}
            </>
          )}
        </Card>

        {txns.length > 0 ? (
          <>
            <SectionHeader title="Recent" />
            <Card padding="none">
              {txns.slice(0, 5).map((x, i, arr) => {
                const c = categoryFor(x.category);
                return (
                  <ListRow
                    key={x.id}
                    title={x.note || c.label}
                    subtitle={`${c.label} · ${formatShortDate(x.date)}`}
                    Icon={c.Icon}
                    tone={c.key}
                    amount={Number(x.amount)}
                    divider={i < arr.length - 1}
                  />
                );
              })}
            </Card>
          </>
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
    top: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: space.xs,
      paddingBottom: space.sm,
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { ...t.h3, color: colors.onLime },
    hello: { ...t.bodyStrong, color: colors.heroText },
    heroSub: { ...t.label, color: colors.heroMuted },
    actions: { marginTop: space.md },
    body: { ...t.body, color: colors.textMedium },
    muted: { ...t.label, color: colors.textMedium },
    spentRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs, marginBottom: space.xs },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6 },
    barLabel: { ...t.label, color: colors.textDark, width: 76 },
    barAmount: { width: 56, textAlign: 'right' },
  });
}
