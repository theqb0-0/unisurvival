import { useFocusEffect, useRouter } from 'expo-router';
import {
  CalendarDays,
  ChartNoAxesColumn,
  Gift,
  Salad,
  HandCoins,
  PartyPopper,
  PiggyBank,
  Plus,
  Repeat,
  Share2,
  Smartphone,
  Target,
  Wallet,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EditTxnSheet } from '../../components/edit-txn-sheet';
import { MatchBalanceSheet, PaydaySheet } from '../../components/month-sheets';
import { useLogSheet } from '../../components/log-sheet';
import { loadFood } from '../../lib/food-data';
import { foodRunway, itemDaysLeft } from '../../lib/grocery';
import { Snackbar } from '../../components/snackbar';
import {
  Amount,
  Bar,
  Button,
  Card,
  IconButton,
  ListRow,
  PaceBar,
  Pill,
  QuickAction,
  QuickActionRow,
  IconTile,
  SectionHeader,
  Sheet,
  Wordmark,
} from '../../components/ui';
import type { TileTone } from '../../components/ui';
import { categoryByKey, categoryFor } from '../../lib/categories';
import { getGreetingLang, greet, GreetingLang } from '../../lib/greeting';
import { loadRecap, markCheckin, markIntroSeen, markRecapSeen, Recap, shouldShowIntro, shouldShowRecap } from '../../lib/recap';
import { isoDate, Pace, PACE_LABEL, parseLocal, payCycle } from '../../lib/cycle';
import { formatRand, formatShortDate } from '../../lib/format';
import { loadMoney, MoneyData, summarise, Txn, UpcomingItem } from '../../lib/money-data';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { NAV_CLEARANCE, space, type as t } from '../../theme/tokens';

const TASK_LOOK: Record<string, { Icon: typeof HandCoins; tone: TileTone; verb: string }> = {
  pay: { Icon: HandCoins, tone: 'transport', verb: 'Pay by' },
  save: { Icon: PiggyBank, tone: 'social', verb: 'Save by' },
  plan: { Icon: Target, tone: 'data', verb: 'Plan for' },
};

function lookFor(u: UpcomingItem) {
  if (u.kind === 'task') return TASK_LOOK[u.type] ?? TASK_LOOK.plan;
  return { Icon: Repeat, tone: categoryFor(u.type).key as TileTone, verb: 'Debit order' };
}

export default function HomeScreen() {
  const router = useRouter();
  const { colors, cats } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { openLog, version } = useLogSheet();
  const [data, setData] = useState<MoneyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lang, setLang] = useState<GreetingLang>('en');
  const [intro, setIntro] = useState(false);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [editing, setEditing] = useState<Txn | null>(null);
  const [food, setFood] = useState<{ days: number | null; low: number; meals: number; cooks: boolean; budget: number | null; spent: number } | null>(null);
  const [paydayOpen, setPaydayOpen] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);

  const load = useCallback(async () => {
    setLang(await getGreetingLang());
    const d = await loadMoney();
    if (d.signedOut) {
      router.replace('/onboarding/splash');
      return;
    }
    if (d.errors.length) setToast(d.errors[0]);
    setData(d);
    // Food's main number, so Home shows both runways.
    const f = await loadFood();
    if (f.errors.length && !d.errors.length) setToast(f.errors[0]);
    const stocked = f.pantry.filter(i => (i.portions_left ?? 0) > 0);
    setFood({
      days: stocked.length ? foodRunway(stocked, f.mealsPerDay).days : null,
      low: stocked.filter(i => {
        const x = itemDaysLeft(i, stocked, f.mealsPerDay);
        return x !== null && x <= 2;
      }).length,
      meals: f.mealsPerDay,
      cooks: f.cooks,
      budget: f.foodBudget,
      spent: f.foodSpent,
    });
    markCheckin();
    if (d.profile?.allowance && (await shouldShowRecap(payCycle(d.profile.payday)))) {
      const r = await loadRecap(d.profile.payday, Number(d.profile.allowance));
      if (r.error) setToast(r.error);
      setRecap(r.recap);
    } else setRecap(null);
  }, [router]);

  useEffect(() => {
    shouldShowIntro().then(setIntro);
  }, []);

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

  const view = useMemo(() => (data ? summarise(data) : null), [data]);

  if (loading || !data || !view) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const { cycle } = view;
  const greeting = greet(lang);
  const name = data.profile?.name?.trim() || 'there';
  const { txns } = data;
  const paydayLine =
    cycle.today === 1
      ? 'Payday today'
      : cycle.daysToPayday === 1
        ? 'Payday tomorrow'
        : `Payday in ${cycle.daysToPayday} days`;
  const needsSetup = view.allowance <= 0;
  const topCats = view.byCategory.slice(0, 4);
  const maxCat = topCats[0]?.[1] ?? 1;
  // Even pace: what you'd have left if you'd spent the same every day.
  // Even pace: by today you'd have spent this share of the month's money.
  const elapsed = cycle.today / cycle.days;
  const aheadBy = Math.round(view.allowance * elapsed - view.spent);
  // Payday check: shown around payday, while an allowance is late, or if a late date has passed.
  const todayIso = isoDate(new Date());
  const lateSet = !!data?.profile?.late_until;
  const lateActive = lateSet && (data?.profile?.late_until ?? '') >= todayIso;
  // Until they confirm the money landed, ask in the first 3 days of a cycle (and the day before payday).
  const startIso = data?.profile?.cycle_start ?? null;
  const landedRecently = !!startIso && Date.now() - (parseLocal(startIso)?.getTime() ?? 0) < 6 * 86400000;
  const nearPayday = (cycle.today <= 3 || cycle.daysToPayday <= 1) && !landedRecently;
  // A plain plan: the week ahead early in the month, the rest of the month in the second half.
  const weekday = new Date().getDay();
  const secondHalf = cycle.today > cycle.days * 0.45 && cycle.daysToCover >= 3;
  const foodShortDays = food && food.cooks && food.days !== null ? Math.max(0, cycle.daysToCover - food.days) : 0;
  const shopping = Math.round((foodShortDays * (food?.meals ?? 3) * 13) / 10) * 10;
  const planCard = secondHalf
    ? {
        title: `The last ${cycle.daysToCover} days`,
        body: `${formatRand(view.free)} for ${cycle.daysToCover} days is about ${formatRand(view.safeToday)} a day.${
          food && food.cooks && food.days !== null
            ? shopping > 0
              ? ` Your food covers ${food.days} of them; about ${formatRand(shopping)} of shopping covers the rest.`
              : ' Your food covers it. Keep going.'
            : ''
        }`,
      }
    : weekday === 1 || weekday === 2
      ? { title: 'This week', body: `About ${formatRand(view.safeToday * 7)} to spend over the next 7 days. A fresh week, a fresh start.` }
      : null;
  // The status word follows the bar, so the two never disagree.
  const paceTone: Pace = aheadBy >= 0 ? 'good' : -aheadBy > view.allowance * 0.1 ? 'slow' : 'tight';
  const goal = view.upcoming.find(u => u.kind === 'task' && u.type === 'save');
  const upcoming = view.upcoming.filter(u => u !== goal).slice(0, 3);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />}
      >
        <View style={styles.top}>
          <Wordmark height={26} />
          <IconButton Icon={CalendarDays} label="Money calendar" variant="plain" onPress={() => router.push('/calendar')} />
        </View>

        <View style={styles.greetRow}>
          <Text style={styles.greeting} accessibilityRole="header" numberOfLines={1}>
            {greeting}, {name}
          </Text>
          {needsSetup ? null : <Pill label={PACE_LABEL[paceTone]} tone={paceTone} />}
        </View>

        {needsSetup ? (
          <Card style={{ marginTop: space.md }}>
            <Text style={styles.cardTitle}>Set up your month</Text>
            <Text style={[styles.body, { marginTop: 4 }]}>Add your allowance and payday to see how far your money goes.</Text>
            <Button label="Set up my month" link style={{ marginTop: space.md }} onPress={() => router.push('/me')} />
          </Card>
        ) : (
          <View style={styles.numberBlock}>
            <Text style={styles.body}>Money left until payday</Text>
            <Amount value={Math.max(view.left, 0)} size="hero" />
            {view.spokenFor > 0 ? (
              <Text style={styles.daily}>
                <Text style={styles.dailyStrong}>{formatRand(view.free)}</Text> available after upcoming payments
              </Text>
            ) : null}
            <Text style={styles.daily}>
              That's about <Text style={styles.dailyStrong}>{formatRand(view.safeToday)} a day</Text>
            </Text>
            <View style={{ marginTop: space.md }}>
              <PaceBar
                spent={view.allowance ? view.spent / view.allowance : 0}
                elapsed={elapsed}
                dayLabel={`Day ${cycle.today} of ${cycle.days}`}
                aheadBy={aheadBy}
                plan={`${formatRand(view.safeToday)} a day gets you to payday`}
                note={paydayLine}
                onPress={() => router.push({ pathname: '/calendar', params: { day: isoDate(new Date()) } })}
              />
            </View>
            {view.left < 0 ? (
              <Text style={[styles.body, { marginTop: space.xs }]}>{formatRand(-view.left)} over this month</Text>
            ) : null}
            <Text style={styles.matchLink} onPress={() => setMatchOpen(true)} accessibilityRole="button">
              Balance not right? <Text style={styles.matchStrong}>Match your bank</Text>
            </Text>
          </View>
        )}

        {!needsSetup && (lateSet || nearPayday) ? (
          <Card style={{ marginTop: space.md }} onPress={() => setPaydayOpen(true)} accessibilityLabel="Payday check">
            <Text style={styles.cardTitle}>
              {lateActive ? `Allowance late: planning until ${formatShortDate(data?.profile?.late_until ?? '')}` : paydayLine === 'Payday today' ? 'Payday today. Did your money land?' : `${paydayLine}. Did your money land?`}
            </Text>
            <Text style={[styles.body, { marginTop: 2 }]}>
              {lateActive ? 'Tap for your plan, help, or to say it arrived.' : 'Tap when it arrives, or if it is late. Outlast re-plans either way.'}
            </Text>
          </Card>
        ) : null}

        {!needsSetup && planCard ? (
          <Card style={{ marginTop: space.md }}>
            <Text style={styles.cardTitle}>{planCard.title}</Text>
            <Text style={[styles.body, { marginTop: 2 }]}>{planCard.body}</Text>
          </Card>
        ) : null}

        {recap ? (
          <Card
            style={{ marginTop: space.lg }}
            onPress={() => setRecapOpen(true)}
            accessibilityLabel="Open your payday recap"
          >
            <View style={styles.recapRow}>
              <IconTile Icon={PartyPopper} tone="lime" size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.recapTitle}>Payday recap</Text>
                <Text style={styles.body}>
                  {recap.kept >= 0
                    ? `You made last month last, with ${formatRand(recap.kept)} to spare.`
                    : 'Last month in numbers, and what to change.'}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}

        <View style={styles.actions}>
          <QuickActionRow>
            <QuickAction label="Log" Icon={Plus} tone="lime" onPress={() => openLog()} />
            <QuickAction label="Pay back" Icon={HandCoins} tone="transport" onPress={() => router.push('/money')} />
            <QuickAction label="Save" Icon={PiggyBank} tone="social" onPress={() => router.push('/tasks')} />
            <QuickAction
              label="Data"
              Icon={Smartphone}
              tone="data"
              onPress={() => openLog({ category: 'Data' })}
              accessibilityHint="Log a data or airtime purchase"
            />
          </QuickActionRow>
        </View>

        {food && food.cooks ? (
          <Card padding="none" style={{ marginTop: space.lg }}>
            <ListRow
              title={food.days === null ? 'Food: time to stock up' : `Food covers about ${food.days} ${food.days === 1 ? 'day' : 'days'}`}
              subtitle={
                food.budget
                  ? `${formatRand(Math.max(food.budget - food.spent, 0))} of ${formatRand(food.budget)} food money left${food.low ? `, ${food.low} running low` : ''}`
                  : food.low
                    ? `${food.low} running low`
                    : food.days === null
                      ? 'Add what you have to see how long it lasts'
                      : 'Pantry and meal ideas'
              }
              Icon={Salad}
              onPress={() => router.push('/food')}
            />
          </Card>
        ) : null}

        <Card style={{ marginTop: space.lg }}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle} accessibilityRole="header">
              This month
            </Text>
            <Text style={styles.muted}>{formatRand(view.spent)} spent</Text>
          </View>
          {topCats.length === 0 ? (
            <Text style={[styles.body, { marginTop: space.xs }]}>Nothing logged since payday. Tap + to log your first spend.</Text>
          ) : (
            topCats.map(([key, value]) => (
              <View key={key} style={styles.barRow}>
                <Text style={styles.barLabel} numberOfLines={1}>
                  {categoryByKey(key).label}
                </Text>
                <View style={{ flex: 1 }}>
                  <Bar value={value} max={maxCat} color={cats[key].solid} height={10} />
                </View>
                <Amount value={value} size="sm" style={styles.barAmount} />
              </View>
            ))
          )}
        </Card>

        {goal ? (
          <Card style={{ marginTop: space.sm }} onPress={() => router.push('/tasks')} accessibilityLabel={`Saving goal: ${goal.title}`}>
            <View style={styles.recapRow}>
              <IconTile Icon={Gift} tone="personal" size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.recapTitle} numberOfLines={1}>
                  {goal.title}
                </Text>
                <Text style={styles.small}>Save by {formatShortDate(isoDate(goal.date))}</Text>
              </View>
              {goal.amount ? <Amount value={goal.amount} size="md" /> : null}
            </View>
          </Card>
        ) : null}

        <SectionHeader title="Upcoming" action={{ label: 'See all', onPress: () => router.push('/money') }} />
        {upcoming.length === 0 ? (
          <Card>
            <Text style={styles.body}>Plan a payment or a saving goal. It comes off your available money before it's due.</Text>
            <Button label="Plan something" size="md" variant="secondary" icon={Plus} style={{ marginTop: space.md }} onPress={() => router.push('/tasks')} />
          </Card>
        ) : (
          <Card padding="none">
            {upcoming.map((u, i, arr) => {
              const look = lookFor(u);
              return (
                <ListRow
                  key={`${u.kind}-${u.id}`}
                  title={u.title}
                  subtitle={`${look.verb} ${formatShortDate(isoDate(u.date))}`}
                  Icon={look.Icon}
                  tone={look.tone}
                  amount={u.amount || undefined}
                  onPress={() => router.push(u.kind === 'order' ? '/money' : '/tasks')}
                  divider={i < arr.length - 1}
                />
              );
            })}
          </Card>
        )}

        {txns.length > 0 ? (
          <>
            <SectionHeader title="Recent" />
            <Text style={styles.hint}>Logged something wrong? Tap it to fix it.</Text>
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
                    onPress={() => setEditing(x)}
                    accessibilityHint="Fix or delete this spend"
                    divider={i < arr.length - 1}
                  />
                );
              })}
            </Card>
          </>
        ) : null}
      </ScrollView>

      <PaydaySheet
        visible={paydayOpen}
        lateUntil={lateActive && data?.profile?.late_until ? parseLocal(data.profile.late_until) : null}
        left={view.free}
        foodDays={food && food.cooks ? food.days : null}
        onClose={() => setPaydayOpen(false)}
        onDone={msg => {
          setPaydayOpen(false);
          setToast(msg);
          load();
        }}
      />
      <MatchBalanceSheet
        visible={matchOpen}
        left={view.left}
        onClose={() => setMatchOpen(false)}
        onDone={msg => {
          setMatchOpen(false);
          setToast(msg);
          load();
        }}
      />

      <EditTxnSheet
        txn={editing}
        onClose={() => setEditing(null)}
        onDone={msg => {
          setEditing(null);
          setToast(msg);
          load();
        }}
      />

      <Sheet
        visible={intro}
        onClose={() => {
          setIntro(false);
          markIntroSeen();
        }}
        title="Welcome to Outlast"
        footer={
          <Button
            label="Let's go"
            block
            onPress={() => {
              setIntro(false);
              markIntroSeen();
            }}
          />
        }
      >
        {[
          { Icon: Wallet, title: 'What you can spend', body: 'Money left, minus upcoming payments, shared over the days to payday.' },
          { Icon: ChartNoAxesColumn, title: 'The month bar', body: 'The line is today. The green is what you have spent. Stay behind the line and you make it.' },
          { Icon: Plus, title: 'Tap + when you spend', body: 'Two taps to log it. Your number updates straight away.' },
        ].map(step => (
          <View key={step.title} style={styles.introRow}>
            <IconTile Icon={step.Icon} tone="lime" size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.recapTitle}>{step.title}</Text>
              <Text style={styles.body}>{step.body}</Text>
            </View>
          </View>
        ))}
      </Sheet>

      <Sheet
        visible={recapOpen && !!recap}
        onClose={() => setRecapOpen(false)}
        title="Last month"
        footer={
          recap ? (
            <View style={{ gap: space.xs }}>
              <Button
                label="Share my month"
                icon={Share2}
                variant="secondary"
                block
                onPress={() =>
                  Share.share({
                    message: `I made it to payday with Outlast: ${recap.noSpendDays} no-spend days${
                      recap.kept > 0 ? ` and ${formatRand(recap.kept)} to spare` : ''
                    }.`,
                  }).catch(() => setToast("Couldn't open sharing."))
                }
              />
              <Button
                label="Start this month"
                block
                onPress={() => {
                  setRecapOpen(false);
                  setRecap(null);
                  if (data.profile) markRecapSeen(payCycle(data.profile.payday));
                }}
              />
            </View>
          ) : null
        }
      >
        {recap ? (
          <>
            <Text style={styles.body}>
              {formatShortDate(isoDate(recap.from))} to {formatShortDate(isoDate(recap.to))}
            </Text>
            <View style={styles.recapStats}>
              <View style={styles.stat}>
                <Text style={styles.muted}>Spent</Text>
                <Amount value={recap.spent} size="md" />
              </View>
              <View style={styles.stat}>
                <Text style={styles.muted}>{recap.kept >= 0 ? 'To spare' : 'Over'}</Text>
                <Amount value={Math.abs(recap.kept)} size="md" tone={recap.kept >= 0 ? 'positive' : 'default'} />
              </View>
              <View style={styles.stat}>
                <Text style={styles.muted}>No-spend days</Text>
                <Text style={styles.statNum}>{recap.noSpendDays}</Text>
              </View>
            </View>
            <Text style={[styles.body, { marginTop: space.sm }]}>
              {recap.kept >= 0 ? 'You made it to payday. ' : 'A tight one, and you got through it. '}
              {recap.checkins > 0 ? `You checked in on ${recap.checkins} of ${recap.days} days.` : ''}
            </Text>
            <Text style={[styles.recapTitle, { marginTop: space.md }]}>Where it went</Text>
            {recap.top.map(([key, value]) => (
              <View key={key} style={styles.barRow}>
                <Text style={styles.barLabel}>{categoryByKey(key).label}</Text>
                <View style={{ flex: 1 }}>
                  <Bar value={value} max={recap.top[0][1]} color={cats[key].solid} />
                </View>
                <Amount value={value} size="sm" style={styles.barAmount} />
              </View>
            ))}
          </>
        ) : null}
      </Sheet>
      <Snackbar message={toast} onDismiss={() => setToast(null)} bottom={110} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md + 4, paddingBottom: NAV_CLEARANCE },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.xs },
    greetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, marginTop: space.md },
    greeting: { ...t.h2, color: colors.textDark, flexShrink: 1 },
    numberBlock: { marginTop: space.md },
    matchLink: { ...t.caption, color: colors.textMedium, marginTop: space.sm, paddingVertical: 6 },
    matchStrong: { ...t.caption, color: colors.textDark, textDecorationLine: 'underline' },
    hint: { ...t.caption, color: colors.textMedium, marginTop: -4, marginBottom: space.xs },
    daily: { ...t.body, color: colors.textMedium, marginTop: 2 },
    dailyStrong: { fontFamily: t.h3.fontFamily, color: colors.textDark },
    actions: { marginTop: space.lg },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.xxs },
    cardTitle: { ...t.h2, color: colors.textDark },
    body: { ...t.body, color: colors.textMedium },
    small: { ...t.caption, color: colors.textMedium, marginTop: 2 },
    muted: { ...t.label, fontFamily: t.body.fontFamily, color: colors.textMedium },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 8 },
    barLabel: { ...t.body, color: colors.textDark, width: 96 },
    barAmount: { width: 60, textAlign: 'right' },
    recapRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    recapTitle: { ...t.h3, color: colors.textDark },
    introRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', marginBottom: space.md },
    recapStats: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
    stat: { flex: 1, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: space.sm },
    statNum: { ...t.h2, color: colors.textDark },
  });
}
