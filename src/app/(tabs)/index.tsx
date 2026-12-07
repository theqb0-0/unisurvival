import { useFocusEffect, useRouter } from 'expo-router';
import {
  CalendarDays,
  ChartNoAxesColumn,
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
  IconTile,
  Runway,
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
import { space, type as t } from '../../theme/tokens';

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
  const maxCat = view.byCategory[0]?.[1] ?? 1;
  const topCats = view.byCategory.slice(0, 5);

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
                {view.spokenFor > 0 ? `, ${formatRand(view.spokenFor)} already spoken for` : ''}
              </Text>
              <View style={{ marginTop: space.sm }}>
                <Runway
                  days={cycle.days}
                  today={cycle.today}
                  spent={view.runway}
                  due={view.dueDays}
                  onPressDay={day =>
                    router.push({
                      pathname: '/calendar',
                      params: {
                        day: isoDate(new Date(cycle.start.getFullYear(), cycle.start.getMonth(), cycle.start.getDate() + day - 1)),
                      },
                    })
                  }
                />
              </View>
            </>
          )}
        </Hero>

        {recap ? (
          <Card
            style={{ marginTop: space.md }}
            background={colors.tint}
            onPress={() => setRecapOpen(true)}
            accessibilityLabel="Open your payday recap"
          >
            <View style={styles.recapRow}>
              <IconTile Icon={PartyPopper} tone="lime" fill="solid" size={44} />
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

        <SectionHeader title="Coming up" action={{ label: 'See all', onPress: () => router.push('/money') }} />
        {view.upcoming.length === 0 ? (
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
            {view.upcoming.slice(0, 3).map((u, i, arr) => {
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

        <SectionHeader title="Since payday" />
        <Card>
          {topCats.length === 0 ? (
            <Text style={styles.body}>Nothing logged since payday. Tap + to log your first spend.</Text>
          ) : (
            <>
              <View style={styles.spentRow}>
                <Amount value={view.spent} size="lg" />
                <Text style={styles.muted}>spent of {formatRand(view.allowance)}</Text>
              </View>
              {topCats.map(([key, value]) => {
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
    recapRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    recapTitle: { ...t.bodyStrong, color: colors.textDark },
    introRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', marginBottom: space.md },
    recapStats: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
    stat: { flex: 1, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: space.sm },
    statNum: { ...t.h3, fontSize: 17, color: colors.textDark },
  });
}
