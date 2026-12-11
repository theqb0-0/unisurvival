import { useFocusEffect, useRouter } from 'expo-router';
import {
  CalendarClock,
  CalendarDays,
  ChartNoAxesColumn,
  CloudOff,
  Info,
  PartyPopper,
  Plus,
  RotateCcw,
  Salad,
  ShoppingBasket,
  Sparkles,
  TriangleAlert,
  Wallet,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EditTxnSheet } from '../../components/edit-txn-sheet';
import { useLogSheet } from '../../components/log-sheet';
import { MatchBalanceSheet, PaydaySheet } from '../../components/month-sheets';
import { Snackbar } from '../../components/snackbar';
import {
  Amount,
  Bar,
  Button,
  Card,
  IconButton,
  IconTile,
  ListRow,
  PaceBar,
  Pill,
  SectionHeader,
  Sheet,
  Wordmark,
} from '../../components/ui';
import { categoryByKey, categoryFor } from '../../lib/categories';
import { isoDate, Pace, PACE_LABEL, parseLocal, payCycle } from '../../lib/cycle';
import { loadFood } from '../../lib/food-data';
import { formatRand, formatShortDate } from '../../lib/format';
import { foodRunway, itemDaysLeft } from '../../lib/grocery';
import { getGreetingLang, greet, GreetingLang } from '../../lib/greeting';
import { cycleFor, isFlexible, loadMoney, MoneyData, needsMoneySetup, summarise, Txn } from '../../lib/money-data';
import { cachedHome, cacheHome, flushPending, isNetworkError, pendingTxns } from '../../lib/offline';
import {
  dismiss,
  FreshStart,
  getCelebrate,
  getFreshStart,
  getHadSession,
  getShopDay,
  isDismissed,
  markWhatsNewSeen,
  paydaysMade,
  recordPaydayMade,
  setFreshStart,
  setHadSession,
  ShopDay,
  whatsNewPending,
  WHATS_NEW_VERSION,
} from '../../lib/prefs';
import {
  checkinsBetween,
  loadRecap,
  markCheckin,
  markIntroSeen,
  markRecapSeen,
  Recap,
  shouldShowIntro,
  shouldShowRecap,
} from '../../lib/recap';
import { syncReminders } from '../../lib/reminders';
import { cheer } from '../../lib/voice';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { NAV_CLEARANCE, space, type as t } from '../../theme/tokens';

type FoodState = { days: number | null; low: number; cooks: boolean; budget: number | null; spent: number };

/** The one card Home shows under the pace bar. Picked by priority, so only the most useful thing shows. */
type SmartCard = {
  key: string;
  Icon: LucideIcon;
  title: string;
  body: string;
  /** warn: a calm heads-up (amber dot, plain words). Never red. */
  tone?: 'warn' | 'lime';
  action?: { label: string; onPress: () => void };
  onPress?: () => void;
  dismissKey?: string;
};

const DAY_MS = 86400000;

/** A new calendar month (fresh-start moment), for people without a payday recap: the 1st to the 3rd. */
function newMonthKey(now: Date): string | null {
  return now.getDate() <= 3 ? `month-${now.getFullYear()}-${now.getMonth() + 1}` : null;
}

/** Monday of this week, as a key for the new-week card. */
function weekKey(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return `week-${isoDate(d)}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { openLog, openIncome, reportLeft, version } = useLogSheet();
  const [data, setData] = useState<MoneyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [toastUndo, setToastUndo] = useState<(() => void) | null>(null);
  const [lang, setLang] = useState<GreetingLang>('en');
  const [intro, setIntro] = useState(false);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [editing, setEditing] = useState<Txn | null>(null);
  const [food, setFood] = useState<FoodState | null>(null);
  const [paydayOpen, setPaydayOpen] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  const [offlineAt, setOfflineAt] = useState<Date | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [fresh, setFresh] = useState<FreshStart>(null);
  const [celebrate, setCelebrate] = useState(true);
  const [checkins, setCheckins] = useState(0);
  const [made, setMade] = useState(0);
  const [shopDay, setShopDayState] = useState<ShopDay>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [whatsNew, setWhatsNew] = useState(false);

  const load = useCallback(async () => {
    setLang(await getGreetingLang());
    // Send any spends saved on the phone while offline, before loading.
    const flushed = await flushPending();
    if (flushed.error) setToast(flushed.error);

    let d = await loadMoney();
    if (d.signedOut) {
      if (await getHadSession()) router.replace({ pathname: '/onboarding/signin', params: { expired: '1' } });
      else router.replace('/onboarding/splash');
      return;
    }
    // No signal: show the last numbers we had, with the time, instead of an empty screen.
    if (d.errors.length && isNetworkError({ message: d.errors[0] })) {
      const cached = await cachedHome<MoneyData>();
      if (cached) {
        d = { ...cached.data, errors: [] };
        setOfflineAt(cached.at);
      } else setToast("You're offline. Your numbers will show once you're connected.");
    } else {
      setOfflineAt(null);
      if (d.errors.length) setToast(d.errors[0]);
      else {
        cacheHome(d);
        setHadSession(true);
      }
    }
    // Spends still waiting to sync count straight away.
    const pending = await pendingTxns();
    setWaiting(pending.length);
    if (pending.length) {
      d = {
        ...d,
        txns: [
          ...pending.map(p => ({
            id: p.localId,
            category: String(p.row.category),
            amount: Number(p.row.amount),
            note: (p.row.note as string | null) ?? null,
            date: String(p.row.date),
          })),
          ...d.txns,
        ],
      };
    }
    setData(d);

    const f = await loadFood();
    if (f.errors.length && !d.errors.length && !isNetworkError({ message: f.errors[0] })) setToast(f.errors[0]);
    const stocked = f.pantry.filter(i => (i.portions_left ?? 0) > 0);
    setFood({
      days: stocked.length ? foodRunway(stocked, f.mealsPerDay).days : null,
      low: stocked.filter(i => {
        const x = itemDaysLeft(i, stocked, f.mealsPerDay);
        return x !== null && x <= 2;
      }).length,
      cooks: f.cooks,
      budget: f.foodBudget,
      spent: f.foodSpent,
    });

    await markCheckin();
    const cycle = cycleFor(d.profile);
    setCheckins(await checkinsBetween(cycle.start, new Date()));
    // A fresh start only lasts for the pay cycle it was made in.
    const fs = await getFreshStart();
    if (fs && fs.cycleStart !== isoDate(cycle.start)) {
      await setFreshStart(null);
      setFresh(null);
    } else setFresh(fs);
    setCelebrate(await getCelebrate());
    setShopDayState(await getShopDay());
    setWhatsNew(await whatsNewPending());
    const keys = [newMonthKey(new Date()), weekKey(new Date()), 'fresh-hint-' + isoDate(cycle.start)].filter(Boolean) as string[];
    const gone = new Set<string>();
    for (const k of keys) if (await isDismissed(k)) gone.add(k);
    setDismissed(gone);

    // The payday recap needs a payday; flexible money gets new-month fresh starts instead.
    if (d.profile?.allowance && !isFlexible(d.profile) && (await shouldShowRecap(payCycle(d.profile.payday)))) {
      const r = await loadRecap(d.profile.payday, Number(d.profile.allowance));
      if (r.error) setToast(r.error);
      setRecap(r.recap);
      if (r.recap && r.recap.kept >= 0) await recordPaydayMade(r.recap.from);
    } else setRecap(null);
    setMade(await paydaysMade());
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

  const view = useMemo(() => (data ? summarise(data) : null), [data]);

  // The Log sheet's toast says what's left after a spend; it needs today's number.
  useEffect(() => {
    if (view && view.allowance > 0) reportLeft(view.spokenFor > 0 ? view.free : Math.max(view.left, 0));
    else reportLeft(null);
  }, [view, reportLeft]);

  // Keep phone reminders in step with the month (payday, the next payment, shop day). Off unless turned on in Me.
  useEffect(() => {
    if (!view || view.allowance <= 0) return;
    const next = view.upcoming[0];
    syncReminders({
      payday: view.cycle.mode === 'payday' ? view.cycle.end : null,
      shopDay,
      nextDue: next ? { title: next.title, date: next.date } : null,
    });
  }, [view, shopDay]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const hideCard = async (key: string) => {
    await dismiss(key);
    setDismissed(prev => new Set(prev).add(key));
  };

  if (loading || !data || !view) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.greenText} />
      </SafeAreaView>
    );
  }

  const { cycle } = view;
  const now = new Date();
  const todayIso = isoDate(now);
  const greeting = greet(lang);
  const name = data.profile?.name?.trim() || 'there';
  const { txns } = data;
  const needsSetup = needsMoneySetup(data.profile);
  const flexible = isFlexible(data.profile);
  const mode = cycle.mode;
  const endLabel = formatShortDate(isoDate(cycle.end));
  // What the money has to reach: payday, a date they picked, or nothing (open).
  const goalWord = mode === 'payday' ? 'payday' : endLabel;
  const paydayLine =
    mode === 'open'
      ? ''
      : mode === 'target'
        ? `${cycle.daysToPayday} ${cycle.daysToPayday === 1 ? 'day' : 'days'} to ${endLabel}`
        : cycle.today === 1 && cycle.daysToPayday > 1
          ? 'Payday today'
          : cycle.daysToPayday <= 1
            ? 'Payday tomorrow'
            : `Payday in ${cycle.daysToPayday} days`;

  // One number. With upcoming payments it is what's available after them; otherwise simply what's left.
  const hasUpcoming = view.spokenFor > 0;
  const heroValue = hasUpcoming ? view.free : Math.max(view.left, 0);
  const heroLabel =
    mode === 'open'
      ? hasUpcoming
        ? 'Available now'
        : 'Money you have'
      : mode === 'target'
        ? `Available until ${endLabel}`
        : hasUpcoming
          ? 'Available until payday'
          : 'Money left until payday';

  // Pace: measured from payday, or from a fresh start if they made one this cycle.
  const freshDate = fresh ? parseLocal(fresh.date) : null;
  const spentSinceFresh = freshDate
    ? txns.filter(x => new Date(x.date) >= freshDate).reduce((s, x) => s + Number(x.amount), 0)
    : 0;
  const freshDaysIn = freshDate ? Math.max(1, Math.round((now.getTime() - freshDate.getTime()) / DAY_MS) + 1) : 0;
  const freshSpan = freshDate ? Math.max(1, Math.round((cycle.end.getTime() - freshDate.getTime()) / DAY_MS)) : 0;
  const base = fresh ? Math.max(fresh.left, 1) : view.allowance;
  const spentForPace = fresh ? spentSinceFresh : view.spent;
  const elapsed = fresh ? Math.min(1, freshDaysIn / freshSpan) : cycle.today / cycle.days;
  const aheadBy = Math.round(base * elapsed - spentForPace);
  const paceTone: Pace = aheadBy >= 0 ? 'good' : -aheadBy > base * 0.1 ? 'slow' : 'tight';

  // Runway: how many days the money lasts at the pace so far (not a rand-per-day target).
  const daysIn = fresh ? freshDaysIn : cycle.today;
  const avgSpend = spentForPace / Math.max(daysIn, 1);
  const moneyDays = avgSpend > 0 ? Math.floor(heroValue / avgSpend) : null;
  const moneyLasts = mode !== 'open' && (moneyDays === null || moneyDays >= cycle.daysToCover);
  const runOutDate = moneyDays !== null ? new Date(now.getTime() + moneyDays * DAY_MS) : null;
  const shortBy = moneyDays !== null ? cycle.daysToCover - moneyDays : 0;
  const cannotCover = view.left < view.spokenFor && view.spokenFor > 0;

  // Your month so far: progress that only moves forward.
  const noSpendDays = view.runway.slice(0, Math.max(cycle.today - 1, 0)).filter(x => x === null).length;

  // Food gap: the bridge between the two runways.
  const foodGap =
    food && food.cooks && food.days !== null
      ? mode === 'open'
        ? moneyDays !== null
          ? moneyDays - food.days
          : null
        : cycle.daysToCover - food.days
      : null;
  const foodGapEnd = mode === 'payday' ? 'before payday' : mode === 'target' ? `before ${endLabel}` : 'before your money does';

  const tomorrow = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const dueTomorrow = view.upcoming.find(u => isoDate(u.date) === tomorrow);
  const lateSet = !!data.profile?.late_until;
  const lateActive = lateSet && (data.profile?.late_until ?? '') >= todayIso;
  const startIso = data.profile?.cycle_start ?? null;
  const landedRecently = !!startIso && Date.now() - (parseLocal(startIso)?.getTime() ?? 0) < 6 * DAY_MS;
  const nearPayday = (cycle.today <= 3 || cycle.daysToPayday <= 1) && !landedRecently;
  const sem = flexible ? newMonthKey(now) : null;
  const wk = weekKey(now);
  const freshHintKey = 'fresh-hint-' + isoDate(cycle.start);
  const lastWeekSpent = txns
    .filter(x => {
      const d = new Date(x.date).getTime();
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime();
      return d < monday && d >= monday - 7 * DAY_MS;
    })
    .reduce((s, x) => s + Number(x.amount), 0);
  const keepForLastWeek = Math.round((heroValue * Math.min(7, cycle.daysToCover)) / Math.max(cycle.daysToCover, 1) / 10) * 10;

  const startFresh = async () => {
    const f = { date: todayIso, left: heroValue, cycleStart: isoDate(cycle.start) };
    await setFreshStart(f);
    setFresh(f);
    setToast(cheer(celebrate, 'Fresh start. Your pace now counts from today.', 'Fresh start. Today is day one, and you have got this.'));
  };

  /** Pick the single most useful card. Order matters: urgent first, nice-to-know last. */
  const pickCard = (): SmartCard | null => {
    if (needsSetup) return null;
    if (lateActive && mode === 'payday')
      return {
        key: 'late',
        Icon: CalendarClock,
        title: `Money late: planning until ${formatShortDate(data.profile?.late_until ?? '')}`,
        body: 'Your plan, help and what to say are one tap away. Tell Outlast when it lands.',
        onPress: () => setPaydayOpen(true),
        action: { label: 'Open my plan', onPress: () => setPaydayOpen(true) },
      };
    if (nearPayday && mode === 'payday')
      return {
        key: 'payday',
        Icon: CalendarClock,
        title: paydayLine === 'Payday today' ? 'Payday today. Did your money land?' : `${paydayLine}. Did your money land?`,
        body: 'Early, on time or late, Outlast re-plans your month around it.',
        onPress: () => setPaydayOpen(true),
        action: { label: 'Tell Outlast', onPress: () => setPaydayOpen(true) },
      };
    if (cannotCover)
      return {
        key: 'cover',
        Icon: TriangleAlert,
        tone: 'warn',
        title: `Upcoming payments are ${formatRand(view.spokenFor - view.left)} more than what's left`,
        body: 'Check what is due soon. Moving a planned payment or settling with a friend later can close the gap.',
        action: { label: "See what's due", onPress: () => router.push('/money') },
      };
    if (mode === 'open' && moneyDays !== null && moneyDays <= 10 && daysIn >= 3 && runOutDate)
      return {
        key: 'short',
        Icon: TriangleAlert,
        tone: 'warn',
        title: `Heads up: at this pace, your money lasts about ${moneyDays} more ${moneyDays === 1 ? 'day' : 'days'}`,
        body: 'Spending a little less each day stretches it. If money comes in, add it and the days update.',
        action: { label: 'Add money in', onPress: () => openIncome() },
      };
    if (mode !== 'open' && !moneyLasts && cycle.today >= 4 && shortBy >= 3 && runOutDate)
      return {
        key: 'short',
        Icon: TriangleAlert,
        tone: 'warn',
        title: `Heads up: at this pace, money runs out around ${formatShortDate(isoDate(runOutDate))}`,
        body: `That's ${shortBy} days before ${goalWord}. Keep ${formatRand(keepForLastWeek)} aside for the last week and you still make it.`,
        action: fresh ? { label: 'See my month', onPress: () => router.push('/calendar') } : { label: 'Start fresh from today', onPress: startFresh },
      };
    if (recap)
      return {
        key: 'recap',
        Icon: PartyPopper,
        tone: 'lime',
        title: 'Payday recap',
        body:
          recap.kept >= 0
            ? cheer(celebrate, `You made last month last, with ${formatRand(recap.kept)} to spare.`, `You did it. Last month lasted, with ${formatRand(recap.kept)} to spare.`)
            : 'Last month in numbers, and one thing to try this month.',
        onPress: () => setRecapOpen(true),
        action: { label: 'See my month', onPress: () => setRecapOpen(true) },
      };
    if (whatsNew)
      return {
        key: 'new',
        Icon: Sparkles,
        title: "What's new",
        body: 'Outlast now works without a payday: switch in Me, under Your money. Planned spending shows on the calendar, and logging is 3 taps with Undo.',
        action: {
          label: 'Got it',
          onPress: async () => {
            await markWhatsNewSeen();
            setWhatsNew(false);
          },
        },
      };
    if (mode !== 'open' && paceTone === 'slow' && !fresh && !dismissed.has(freshHintKey))
      return {
        key: 'fresh',
        Icon: RotateCcw,
        title: 'Rough few days? Start fresh',
        body: 'Count your pace from today instead of payday. Nothing you logged is deleted.',
        action: { label: 'Start fresh', onPress: startFresh },
        dismissKey: freshHintKey,
      };
    if (sem && !dismissed.has(sem))
      return {
        key: 'newmonth',
        Icon: Sparkles,
        tone: 'lime',
        title: 'New month, fresh start',
        body: 'A good moment to update what you have, so your days start from the real number.',
        action: { label: 'Update my money', onPress: () => router.push('/me') },
        dismissKey: sem,
      };
    if (food && food.cooks && (food.low > 0 || (food.days !== null && food.days <= 2)))
      return {
        key: 'food',
        Icon: ShoppingBasket,
        title: food.days !== null && food.days <= 2 ? `Food covers ${food.days} more ${food.days === 1 ? 'day' : 'days'}` : `${food.low} food ${food.low === 1 ? 'item is' : 'items are'} running low`,
        body: 'Your shopping list is ready, with what you have left after the shop.',
        action: { label: 'Open my list', onPress: () => router.push('/grocery/shopping') },
      };
    if (dueTomorrow)
      return {
        key: 'due',
        Icon: CalendarClock,
        title: `${dueTomorrow.title}${dueTomorrow.amount ? ` (${formatRand(dueTomorrow.amount)})` : ''} is due tomorrow`,
        body: "It's already set aside, so your available number won't drop.",
        action: { label: 'See upcoming', onPress: () => router.push('/money') },
      };
    if (shopDay && shopDay.weekday === now.getDay() && food?.cooks)
      return {
        key: 'shop',
        Icon: ShoppingBasket,
        tone: 'lime',
        title: 'Shop day',
        body: 'You planned to shop today. Your list shows what you will have left after the trolley.',
        action: { label: 'Open my list', onPress: () => router.push('/grocery/shopping') },
      };
    if (now.getDay() === 1 && !dismissed.has(wk))
      return {
        key: 'week',
        Icon: Sparkles,
        tone: 'lime',
        title: 'New week, fresh start',
        body: lastWeekSpent > 0 ? `Last week you spent ${formatRand(lastWeekSpent)}. This week is a clean page.` : 'A clean page. Log as you go and watch the bar.',
        dismissKey: wk,
      };
    if (flexible && mode === 'open' && !dismissed.has(wk + '-in'))
      return {
        key: 'moneyin',
        Icon: Wallet,
        title: 'Money came in?',
        body: 'Paid for a job, a gift, a refund: add it and your days update straight away.',
        action: { label: 'Add money in', onPress: () => openIncome() },
        dismissKey: wk + '-in',
      };
    if (mode !== 'open' && cycle.today > cycle.days * 0.45 && cycle.daysToCover >= 3)
      return {
        key: 'plan',
        Icon: Wallet,
        title: `The last ${cycle.daysToCover} days`,
        body: `${formatRand(heroValue)} has to cover them. Keep ${formatRand(keepForLastWeek)} for the last week.${
          foodGap !== null ? (foodGap > 0 ? ` Food covers ${food?.days} of the days, so plan one shop.` : ' Your food covers it.') : ''
        }`,
      };
    return null;
  };
  const card = pickCard();

  const heroA11y = `${heroLabel}, ${formatRand(heroValue)}. ${
    hasUpcoming ? `${formatRand(Math.max(view.left, 0))} left, ${formatRand(view.spokenFor)} set aside for upcoming payments. ` : ''
  }${mode === 'open' ? '' : aheadBy >= 0 ? `${formatRand(aheadBy)} ahead of plan.` : 'Behind plan.'} ${paydayLine}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.greenText} />}
      >
        <View style={styles.top}>
          <Wordmark height={26} />
          <IconButton Icon={CalendarDays} label="Money calendar" variant="plain" onPress={() => router.push('/calendar')} />
        </View>

        <View style={styles.greetRow}>
          <Text style={styles.greeting} accessibilityRole="header" numberOfLines={1}>
            {greeting}, {name}
          </Text>
          {needsSetup || mode === 'open' ? null : <Pill label={PACE_LABEL[paceTone]} tone={paceTone} />}
        </View>

        {offlineAt || waiting > 0 ? (
          <View style={styles.statusRow} accessibilityRole="text">
            <CloudOff size={14} color={colors.textMedium} />
            <Text style={styles.statusText}>
              {offlineAt
                ? `Offline. Showing your numbers from ${offlineAt.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}.`
                : ''}
              {waiting > 0 ? `${offlineAt ? ' ' : ''}${waiting} ${waiting === 1 ? 'spend' : 'spends'} waiting to sync.` : ''}
            </Text>
          </View>
        ) : null}

        {needsSetup ? (
          <Card style={{ marginTop: space.md }}>
            <Text style={styles.cardTitle}>Tell Outlast about your money</Text>
            <Text style={[styles.body, { marginTop: 4 }]}>
              With a payday or without one. It takes 20 seconds, and Home comes alive.
            </Text>
            <Button label="Set it up" link style={{ marginTop: space.md }} onPress={() => router.push('/onboarding/setup')} />
          </Card>
        ) : (
          <View style={styles.numberBlock} accessible accessibilityLabel={heroA11y}>
            <Text style={styles.body}>{heroLabel}</Text>
            <Amount value={heroValue} size="hero" />
            <Pressable
              onPress={() => setExplainOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="How this number works"
              style={styles.explainRow}
              hitSlop={6}
            >
              <Text style={styles.explainText}>
                {hasUpcoming
                  ? `${formatRand(Math.max(view.left, 0))} left, ${formatRand(view.spokenFor)} set aside`
                  : view.left < 0
                    ? `${formatRand(-view.left)} over this month`
                    : 'Nothing set aside for upcoming payments'}
              </Text>
              <Info size={15} color={colors.textMedium} />
            </Pressable>
            {mode === 'open' ? null : (
            <View style={{ marginTop: space.md }}>
              <PaceBar
                spent={base ? spentForPace / base : 0}
                elapsed={elapsed}
                dayLabel={fresh ? `Fresh start ${formatShortDate(fresh.date)}` : `Day ${cycle.today} of ${cycle.days}`}
                aheadBy={aheadBy}
                plan={paceTone === 'slow' ? 'Spend a little less this week' : 'Ease off a little'}
                note={paydayLine}
                onPress={() => router.push({ pathname: '/calendar', params: { day: todayIso } })}
              />
              {cycle.daysToPayday <= 7 && cycle.daysToPayday >= 1 ? (
                <View style={styles.countdown} accessibilityLabel={`${cycle.daysToPayday} days to ${goalWord}`}>
                  {Array.from({ length: 7 }, (_, i) => (
                    <View key={i} style={[styles.countDot, i >= 7 - cycle.daysToPayday ? styles.countDotLeft : styles.countDotDone]} />
                  ))}
                  <Text style={styles.countText}>
                    {cheer(celebrate, 'Almost there', mode === 'payday' ? 'Nearly payday. Finish strong' : 'Nearly there. Finish strong')}
                  </Text>
                </View>
              ) : null}
            </View>
            )}
          </View>
        )}

        {card ? (
          <Card style={{ marginTop: space.lg }} onPress={card.onPress} accessibilityLabel={card.title}>
            <View style={styles.cardRow}>
              {card.tone === 'warn' ? (
                <View style={styles.warnIcon}>
                  <card.Icon size={22} color={colors.warn} />
                </View>
              ) : (
                <IconTile Icon={card.Icon} tone="lime" fill={card.tone === 'lime' ? 'solid' : 'soft'} size={40} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.cardHeadline}>{card.title}</Text>
                <Text style={[styles.body, { marginTop: 2 }]}>{card.body}</Text>
                {card.action || card.dismissKey ? (
                  <View style={styles.cardActions}>
                    {card.action ? <Button label={card.action.label} size="sm" variant="secondary" onPress={card.action.onPress} /> : null}
                    {card.dismissKey ? (
                      <Button label="Not now" size="sm" variant="ghost" onPress={() => hideCard(card.dismissKey as string)} />
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
          </Card>
        ) : null}

        {!needsSetup ? (
          <>
            <View style={styles.pair}>
              <Card style={styles.pairTile} onPress={() => router.push('/money')} accessibilityLabel="Money runway">
                <View style={styles.pairHead}>
                  <IconTile Icon={Wallet} tone="lime" size={28} />
                  <Text style={styles.pairLabel}>Money</Text>
                </View>
                <Text style={styles.pairBig}>
                  {moneyLasts
                    ? `Lasts to ${goalWord}`
                    : moneyDays === null
                      ? 'Log to see'
                      : `About ${moneyDays} ${moneyDays === 1 ? 'day' : 'days'}`}
                </Text>
                <Text style={styles.small}>
                  {mode === 'open'
                    ? moneyDays === null
                      ? 'how long it lasts'
                      : 'at your pace so far'
                    : moneyLasts
                      ? 'at your pace so far'
                      : `at this pace; ${goalWord} is in ${cycle.daysToPayday}`}
                </Text>
                <View style={{ marginTop: space.xs }}>
                  <Bar
                    value={moneyLasts ? 1 : Math.max(0, moneyDays ?? 0)}
                    max={moneyLasts ? 1 : mode === 'open' ? 30 : cycle.daysToCover}
                    color={colors.green}
                    height={6}
                  />
                </View>
              </Card>
              <Card style={styles.pairTile} onPress={() => router.push('/food')} accessibilityLabel="Food runway">
                <View style={styles.pairHead}>
                  <IconTile Icon={Salad} tone="lime" size={28} />
                  <Text style={styles.pairLabel}>Food</Text>
                </View>
                <Text style={styles.pairBig}>
                  {!food || !food.cooks
                    ? 'Planning off'
                    : food.days === null
                      ? 'Add your cupboard'
                      : `Covers ${food.days} ${food.days === 1 ? 'day' : 'days'}`}
                </Text>
                <Text style={styles.small}>
                  {food && food.cooks && food.budget
                    ? `${formatRand(Math.max(food.budget - food.spent, 0))} of ${formatRand(food.budget)} food money left`
                    : food && !food.cooks
                      ? 'Turn it on in Me'
                      : food?.days === null
                        ? 'See how long it lasts'
                        : 'from your pantry'}
                </Text>
                {food && food.cooks && food.days !== null ? (
                  <View style={{ marginTop: space.xs }}>
                    <Bar
                      value={Math.min(food.days, mode === 'open' ? 30 : cycle.daysToCover)}
                      max={mode === 'open' ? 30 : cycle.daysToCover}
                      color={colors.green}
                      height={6}
                    />
                  </View>
                ) : null}
              </Card>
            </View>
            {foodGap !== null && foodGap > 0 ? (
              <Pressable onPress={() => router.push('/grocery/shopping')} accessibilityRole="button" style={styles.gapRow}>
                <Text style={styles.gapText}>
                  Food runs out {foodGap} {foodGap === 1 ? 'day' : 'days'} {foodGapEnd}. <Text style={styles.link}>Plan a shop</Text>
                </Text>
              </Pressable>
            ) : food && food.cooks && food.days === null ? (
              <Pressable onPress={() => router.push('/food')} accessibilityRole="button" style={styles.gapRow}>
                <Text style={styles.gapText}>
                  Tap what's in your cupboard and Outlast counts the days. <Text style={styles.link}>Add food</Text>
                </Text>
              </Pressable>
            ) : null}

            <SectionHeader title={mode === 'payday' ? 'Your month so far' : `Since ${formatShortDate(isoDate(cycle.start))}`} />
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.statNum}>
                  {checkins}
                  <Text style={styles.statOf}> of {cycle.today}</Text>
                </Text>
                <Text style={styles.small}>days checked in</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{noSpendDays}</Text>
                <Text style={styles.small}>no-spend {noSpendDays === 1 ? 'day' : 'days'}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{flexible ? txns.length : made}</Text>
                <Text style={styles.small}>
                  {flexible ? (txns.length === 1 ? 'spend logged' : 'spends logged') : made === 1 ? 'payday made' : 'paydays made'}
                </Text>
              </View>
            </View>
            <Text style={styles.statNote}>
              {aheadBy >= 0
                ? cheer(celebrate, 'Ahead of plan. Keep it going.', `${formatRand(aheadBy)} ahead. You are making this month last.`)
                : 'Every day you check in counts. Nothing resets.'}
            </Text>
          </>
        ) : null}

        <SectionHeader title="Recent" action={txns.length ? { label: 'See all', onPress: () => router.push('/calendar') } : undefined} />
        {txns.length === 0 ? (
          <Card>
            <Text style={styles.body}>Nothing logged yet. Tap Log, type the amount, tap a category. Three taps.</Text>
            <Button label="Log a spend" size="md" variant="secondary" icon={Plus} style={{ marginTop: space.md }} onPress={() => openLog()} />
          </Card>
        ) : (
          <>
            <Text style={styles.hint}>Logged something wrong? Tap it to fix it.</Text>
            <Card padding="none">
              {txns.slice(0, 3).map((x, i, arr) => {
                const c = categoryFor(x.category);
                const pending = x.id.startsWith('pending-');
                return (
                  <ListRow
                    key={x.id}
                    title={x.note || c.label}
                    subtitle={`${c.label} · ${pending ? 'waiting to sync' : formatShortDate(x.date)}`}
                    Icon={c.Icon}
                    tone={c.key}
                    amount={Number(x.amount)}
                    onPress={pending ? undefined : () => setEditing(x)}
                    accessibilityHint={pending ? undefined : 'Fix or delete this spend'}
                    divider={i < arr.length - 1}
                  />
                );
              })}
            </Card>
          </>
        )}
      </ScrollView>

      <Sheet
        visible={explainOpen}
        onClose={() => setExplainOpen(false)}
        title="How this number works"
        footer={
          <View style={{ gap: space.xs }}>
            <Button
              label="Balance not right? Match your bank"
              variant="secondary"
              block
              onPress={() => {
                setExplainOpen(false);
                setTimeout(() => setMatchOpen(true), 320);
              }}
            />
            <Button
              label="See upcoming payments"
              variant="ghost"
              block
              onPress={() => {
                setExplainOpen(false);
                router.push('/money');
              }}
            />
          </View>
        }
      >
        <View style={styles.sumRow}>
          <Text style={styles.body}>
            {flexible ? `What you had on ${formatShortDate(isoDate(cycle.start))}` : 'Income'}
            {view.extra > 0 ? ' and money in' : ''}
          </Text>
          <Amount value={view.allowance} size="md" />
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.body}>{flexible ? 'Spent since then' : 'Spent since payday'}</Text>
          <Amount value={-view.spent} size="md" />
        </View>
        <View style={[styles.sumRow, styles.sumLine]}>
          <Text style={styles.sumStrong}>Money left</Text>
          <Amount value={view.left} size="md" />
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.body}>Debts you owe</Text>
          <Amount value={-view.owe} size="md" />
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.body}>{mode === 'payday' ? 'Debit orders before payday' : 'Debit orders coming up'}</Text>
          <Amount value={-view.ordersDue} size="md" />
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.body}>Payments you planned</Text>
          <Amount value={-view.tasksDue} size="md" />
        </View>
        <View style={[styles.sumRow, styles.sumLine]}>
          <Text style={styles.sumStrong}>{heroLabel}</Text>
          <Amount value={view.free} size="md" tone="positive" />
        </View>
        <Text style={[styles.body, { marginTop: space.md }]}>
          The same sum runs on Home, Money and Shop mode, so the number is the same wherever you see it.
        </Text>
      </Sheet>

      <PaydaySheet
        visible={paydayOpen}
        lateUntil={lateActive && data.profile?.late_until ? parseLocal(data.profile.late_until) : null}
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
        onDone={(msg, undo) => {
          setEditing(null);
          setToast(msg);
          setToastUndo(
            undo
              ? () => async () => {
                  const err = await undo();
                  setToast(err ?? 'Brought it back.');
                  setToastUndo(null);
                  load();
                }
              : null,
          );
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
          { Icon: Wallet, title: 'What you can spend', body: 'The money you have, minus what is already promised to debit orders, debts and plans.' },
          { Icon: ChartNoAxesColumn, title: 'How long it lasts', body: 'With a payday or an end date, the bar shows if you are on pace. Without one, Outlast shows how many days your money lasts.' },
          { Icon: Plus, title: 'Log in three taps', body: 'Tap Log, type the amount, tap a category. Slipped? Tap Undo.' },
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
                label="Start this month fresh"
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
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.small}>Spent</Text>
                <Amount value={recap.spent} size="md" />
              </View>
              <View style={styles.stat}>
                <Text style={styles.small}>{recap.kept >= 0 ? 'To spare' : 'Over'}</Text>
                <Amount value={Math.abs(recap.kept)} size="md" tone={recap.kept >= 0 ? 'positive' : 'default'} />
              </View>
              <View style={styles.stat}>
                <Text style={styles.small}>No-spend days</Text>
                <Text style={styles.statNum}>{recap.noSpendDays}</Text>
              </View>
            </View>
            <Text style={[styles.body, { marginTop: space.sm }]}>
              {recap.kept >= 0
                ? cheer(celebrate, 'You made it to payday. ', 'You made it to payday. That is a real win. ')
                : 'A tight one, and you got through it. This is a fresh start. '}
              {recap.checkins > 0 ? `You checked in on ${recap.checkins} of ${recap.days} days.` : ''}
            </Text>
            <Text style={[styles.recapTitle, { marginTop: space.md }]}>Where it went</Text>
            {recap.top.map(([key, value]) => (
              <View key={key} style={styles.barRow}>
                <Text style={styles.barLabel}>{categoryByKey(key).label}</Text>
                <View style={{ flex: 1 }}>
                  <Bar value={value} max={recap.top[0][1]} color={colors.green} />
                </View>
                <Amount value={value} size="sm" style={styles.barAmount} />
              </View>
            ))}
          </>
        ) : null}
      </Sheet>
      <Snackbar
        message={toast}
        onDismiss={() => {
          setToast(null);
          setToastUndo(null);
        }}
        bottom={110}
        action={toastUndo ? { label: 'Undo', onPress: toastUndo } : null}
      />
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
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs },
    statusText: { ...t.caption, color: colors.textMedium, flex: 1 },
    numberBlock: { marginTop: space.md },
    explainRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start', maxWidth: '100%' },
    explainText: { ...t.body, color: colors.textMedium, flexShrink: 1 },
    countdown: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs },
    countDot: { width: 10, height: 10, borderRadius: 5 },
    countDotDone: { backgroundColor: colors.green, borderWidth: 1, borderColor: colors.greenText },
    countDotLeft: { borderWidth: 1.5, borderColor: colors.inputLine },
    countText: { ...t.caption, color: colors.textMedium, marginLeft: 4 },
    cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
    warnIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    cardHeadline: { ...t.h3, color: colors.textDark },
    cardActions: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.sm, flexWrap: 'wrap' },
    pair: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
    pairTile: { flex: 1 },
    pairHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.xs },
    pairLabel: { ...t.label, color: colors.textMedium },
    pairBig: { ...t.h3, color: colors.textDark },
    gapRow: { minHeight: 44, justifyContent: 'center', marginTop: space.xs },
    gapText: { ...t.body, color: colors.textMedium },
    link: { color: colors.textDark, textDecorationLine: 'underline', fontFamily: t.bodyStrong.fontFamily },
    stats: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
    stat: { flex: 1, backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: space.sm },
    statNum: { ...t.h2, color: colors.textDark },
    statOf: { ...t.caption, color: colors.textMedium },
    statNote: { ...t.caption, color: colors.textMedium, marginTop: space.xs },
    cardTitle: { ...t.h2, color: colors.textDark },
    body: { ...t.body, color: colors.textMedium },
    small: { ...t.caption, color: colors.textMedium, marginTop: 2 },
    hint: { ...t.caption, color: colors.textMedium, marginTop: -4, marginBottom: space.xs },
    sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
    sumLine: { borderTopWidth: 1, borderTopColor: colors.hairline, marginTop: 4, paddingTop: 10 },
    sumStrong: { ...t.bodyStrong, color: colors.textDark },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 8 },
    barLabel: { ...t.body, color: colors.textDark, width: 96 },
    barAmount: { width: 60, textAlign: 'right' },
    recapTitle: { ...t.h3, color: colors.textDark },
    introRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', marginBottom: space.md },
  });
}
