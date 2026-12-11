import { useRouter } from 'expo-router';
import { CalendarClock, Plus, Salad } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OnboardingHeader } from '../../components/onboarding-header';
import { Amount, Button, IconTile } from '../../components/ui';
import { flexCycle, isoDate, payCycle } from '../../lib/cycle';
import { formatRand, formatShortDate } from '../../lib/format';
import { getPendingSetup, PendingSetup } from '../../lib/prefs';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

/**
 * The "aha" before sign-up: the allowance and payday they just typed, turned into their month.
 * Value first, then "Save my plan" leads to sign-up (step 3 of 4).
 */
export default function RevealScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [setup, setSetup] = useState<PendingSetup>(null);

  useEffect(() => {
    getPendingSetup().then(p => {
      if (!p) router.replace('/onboarding/setup');
      else setSetup(p);
    });
  }, [router]);

  if (!setup) return <SafeAreaView style={styles.safe} />;

  const flexible = setup.incomeType === 'flexible';
  const cycle = flexible ? flexCycle(isoDate(new Date()), setup.lastUntil) : payCycle(setup.payday);
  const until = formatShortDate(isoDate(cycle.end));
  const hasEnd = cycle.mode !== 'open';
  const a11y = hasEnd
    ? `${formatRand(setup.amount)} has to last until ${until}. That's ${cycle.daysToCover} days.`
    : `${formatRand(setup.amount)} available now. Outlast shows how long it lasts at your pace.`;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <OnboardingHeader title={hasEnd ? "Here's your month." : "Here's your money."} sub="Step 2 of 4 done: your money is in." step={{ current: 2, total: 4 }} />

        <View style={styles.hero} accessible accessibilityLabel={a11y}>
          <Amount value={setup.amount} size="hero" />
          {hasEnd ? (
            <>
              <Text style={styles.heroLine}>
                has to last until <Text style={styles.strong}>{until}</Text>
              </Text>
              <View style={styles.daysRow}>
                <Text style={styles.days}>{cycle.daysToCover}</Text>
                <Text style={styles.daysLabel}>{cycle.daysToCover === 1 ? 'day to cover' : 'days to cover'}</Text>
              </View>
            </>
          ) : (
            <Text style={styles.heroLine}>
              available now. Log what you spend and Outlast shows <Text style={styles.strong}>how many days it lasts</Text> at your pace.
            </Text>
          )}
        </View>

        <View style={styles.list}>
          {[
            {
              Icon: CalendarClock,
              title: flexible ? 'Money in? It adds straight on' : 'Pay late? Outlast stretches your month',
              body: flexible
                ? 'A side job, a gift, a refund: tap Money in and your days update.'
                : 'Tell it when you expect the money. It re-plans, and shows where to get help.',
            },
            {
              Icon: Salad,
              title: 'Money and food, side by side',
              body: 'Tap what is in your cupboard and see how many days your food lasts too.',
            },
            {
              Icon: Plus,
              title: 'Log in three taps',
              body: 'Amount, category, done. Works without data and syncs later.',
            },
          ].map(x => (
            <View key={x.title} style={styles.item}>
              <IconTile Icon={x.Icon} tone="lime" size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{x.title}</Text>
                <Text style={styles.body}>{x.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <Button label="Save my plan" block style={{ marginTop: space.xl }} onPress={() => router.push('/onboarding/signup')} />
        <Text style={styles.fine}>Free. Just your name and email, so your plan is safe if you change phones.</Text>
        <Button
          label="I already have an account"
          variant="ghost"
          size="md"
          style={{ alignSelf: 'center' }}
          onPress={() => router.push('/onboarding/signin')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    content: { paddingBottom: space.xl },
    hero: { paddingHorizontal: space.md + 4, marginTop: space.md },
    heroLine: { ...t.body, color: colors.textMedium },
    strong: { ...t.bodyStrong, color: colors.textDark },
    daysRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: space.sm },
    days: { ...t.title, color: colors.textDark },
    daysLabel: { ...t.body, color: colors.textMedium },
    list: { paddingHorizontal: space.md + 4, marginTop: space.lg, gap: space.md },
    item: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
    itemTitle: { ...t.h3, color: colors.textDark },
    body: { ...t.body, color: colors.textMedium, marginTop: 2 },
    fine: { ...t.caption, color: colors.textMedium, textAlign: 'center', marginTop: space.sm, paddingHorizontal: space.lg },
  });
}
