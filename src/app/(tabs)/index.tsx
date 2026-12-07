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
import { loadRecap, markIntroSeen, markRecapSeen, Recap, shouldShowIntro, shouldShowRecap } from '../../lib/recap';
import { isoDate, PACE_LABEL, payCycle } from '../../lib/cycle';
import { formatRand, formatShortDate } from '../../lib/format';
import { loadMoney, MoneyData, summarise, UpcomingItem } from '../../lib/money-data';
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
  const [food, setFood] = useState<{ days: number | null; low: number } | null>(null);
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
    setFood(
      stocked.length
        ? {
            days: foodRunway(stocked, f.mealsPerDay).days,
            low: stocked.filter(i => {
              const x = itemDaysLeft(i, stocked, f.mealsPerDay);
              return x !== null && x <= 2;
            }).length,
          }
        : { days: null, low: 0 },
    );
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
  const evenLeft = (view.allowance * cycle.daysToCover) / cycle.days;
  const aheadBy = Math.round(view.free - evenLeft);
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
          {needsSetup ? null : <Pill label={PACE_LABEL[view.pace]} tone={view.pace} />}
        </View>

        {needsSetup ? (
          <Card style={{ marginTop: space.md }}>
            <Text style={styles.cardTitle}>Set up your month</Text>
            <Text style={[styles.body, { marginTop: 4 }]}>Add your allowance and payday to see what's safe to spend each day.</Text>
            <Button label="Set up my month" link style={{ marginTop: space.md }} onPress={() => router.push('/me')} />
          </Card>
        ) : (
          <View style={styles.numberBlock}>
            <Text style={styles.body}>Safe to spend today</Text>
            <Amount value={view.safeToday} size="hero" />
            <PaceBar
              moneyLeft={view.allowance ? view.free / view.allowance : 0}
              monthLeft={cycle.daysToCover / cycle.days}
              aheadBy={aheadBy}
              note={paydayLine}
              onPress={() => router.push({ pathname: '/calendar', params: { day: isoDate(new Date()) } })}
            />
            {view.left < 0 ? (
              <Text style={[styles.body, { marginTop: space.xs }]}>{formatRand(-view.left)} past your budget this month</Text>
            ) : null}
          </View>
        )}

        {recap ? (
          <Card
            style={{ marginTop: space.lg }}
            onPress={() => setRecapOpen(true)}
            accessibilityLabel="Open your payday recap"
          >
            <View style={styles.recapRow}>
              <IconTile Icon={PartyPopper} tone="lime" size={48} />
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

        {food ? (
          <Card padding="none" style={{ marginTop: space.lg }}>
            <ListRow
              title={food.days === null ? 'Food: time to stock up' : `Food covers about ${food.days} ${food.days === 1 ? 'day' : 'days'}`}
              subtitle={food.low ? `${food.low} running low` : food.days === null ? 'Add what you have to see your food runway' : 'Pantry and meal ideas'}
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
              <IconTile Icon={Gift} tone="personal" size={48} />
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

        <SectionHeader title="Coming up" action={{ label: 'See all', onPress: () => router.push('/money') }} />
        {upcoming.length === 0 ? (
          <Card>
            <Text style={styles.body}>Plan a payment or a saving goal, and it comes off what's safe to spend before it's due.</Text>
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
          { Icon: Wallet, title: 'One number a day', body: 'Safe to spend today is what you can use and still make it to payday.' },
          { Icon: ChartNoAxesColumn, title: 'The runway', body: 'Each bar is a day until payday. Past days take the colour of what you spent on.' },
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
