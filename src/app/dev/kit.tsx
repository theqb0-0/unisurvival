import { Redirect } from 'expo-router';
import {
  Bell,
  Bus,
  Gift,
  HandCoins,
  Moon,
  PiggyBank,
  Plus,
  Repeat,
  Smartphone,
  Sun,
  Utensils,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Amount,
  Bar,
  Button,
  Card,
  Chip,
  DealCard,
  Header,
  Hero,
  IconButton,
  ListRow,
  LogoMark,
  Pill,
  QuickAction,
  QuickActionRow,
  Runway,
  SectionHeader,
  Sheet,
  Wordmark,
} from '../../components/ui';
import { CATEGORIES } from '../../lib/categories';
import { DEV_MOCK } from '../../lib/dev';
import type { CategoryKey, ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

/** Design kit preview. Dev builds only (or EXPO_PUBLIC_DEV_MOCK=1). Not linked from the app. */
export default function KitScreen() {
  const { colors, cats, mode, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [cat, setCat] = useState<CategoryKey>('food');
  const [sheet, setSheet] = useState(false);
  const [day, setDay] = useState<number | null>(null);

  if (!__DEV__ && !DEV_MOCK) return <Redirect href="/" />;

  const spent: (CategoryKey | null)[] = [
    'food', 'transport', null, 'data', 'food', 'social', 'transport', null, 'food', 'personal',
    'transport', 'food', null, 'data', 'food', 'transport',
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Header
          eyebrow="Design kit"
          title="Outlast"
          right={
            <>
              <IconButton Icon={Bell} label="Notifications" onPress={() => {}} badge />
              <IconButton
                Icon={mode === 'dark' ? Sun : Moon}
                label={mode === 'dark' ? 'Light mode' : 'Dark mode'}
                onPress={toggleTheme}
              />
            </>
          }
        />

        <View style={styles.px}>
          <Hero>
            <View style={styles.heroTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>S</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroHello}>Molo, Sipho</Text>
                <Text style={styles.heroSub}>Payday in 14 days</Text>
              </View>
              <Pill label="On track" tone="good" onHero />
            </View>
            <Text style={[styles.heroSub, { marginTop: space.md }]}>Safe to spend today</Text>
            <Amount value={64} size="hero" tone="lime" />
            <Text style={styles.heroSub}>R896 left to cover 14 days</Text>
            <View style={{ marginTop: space.sm }}>
              <Runway days={30} today={17} spent={spent} due={[20, 25]} onPressDay={setDay} />
            </View>
            {day ? <Text style={[styles.heroSub, { marginTop: 6 }]}>Tapped day {day}</Text> : null}
          </Hero>

          <View style={{ marginTop: space.md }}>
            <QuickActionRow>
              <QuickAction label="Log" Icon={Plus} tone="lime" onPress={() => setSheet(true)} />
              <QuickAction label="Pay back" Icon={HandCoins} tone="transport" onPress={() => {}} />
              <QuickAction label="Save" Icon={PiggyBank} tone="social" onPress={() => {}} />
              <QuickAction label="Data" Icon={Smartphone} tone="data" onPress={() => {}} />
            </QuickActionRow>
          </View>

          <SectionHeader title="This month" action={{ label: 'See all', onPress: () => {} }} />
          <Card>
            {(['food', 'transport', 'data', 'social'] as CategoryKey[]).map((k, i) => {
              const v = [640, 324, 116, 90][i];
              return (
                <View key={k} style={styles.barRow}>
                  <Text style={styles.barLabel}>{CATEGORIES.find(c => c.key === k)?.label}</Text>
                  <View style={{ flex: 1 }}>
                    <Bar value={v} max={640} color={cats[k].solid} />
                  </View>
                  <Amount value={v} size="sm" style={{ width: 52, textAlign: 'right' }} />
                </View>
              );
            })}
          </Card>

          <SectionHeader title="Coming up" />
          <Card padding="tight">
            <ListRow title="Pay Lwazi" subtitle="Fri 11 Dec · taxi money" Icon={HandCoins} tone="transport" amount={150} />
            <ListRow title="Vodacom" subtitle="15 Dec · debit order" Icon={Repeat} tone="data" amount={99} />
            <ListRow title="Thando owes you" subtitle="Lunch" Icon={Utensils} tone="social" amount={60} incoming />
            <ListRow
              title="Zintle's birthday"
              subtitle="R600 saved of R600"
              Icon={Gift}
              tone="personal"
              trailing={<Pill label="Ready" tone="lime" />}
              divider={false}
            />
          </Card>

          <SectionHeader title="Spoken for before payday" />
          <Card>
            <View style={styles.inline}>
              <Amount value={394} size="xl" />
              <Text style={styles.muted}>of R896 left</Text>
            </View>
            <View style={{ marginTop: space.sm }}>
              <Bar
                max={896}
                height={12}
                segments={[
                  { value: 295, color: cats.transport.solid },
                  { value: 99, color: cats.data.solid },
                ]}
                accessibilityLabel="R394 of R896 spoken for"
              />
            </View>
            <Text style={[styles.muted, { marginTop: space.xs }]}>Free after that: R502</Text>
          </Card>

          <SectionHeader title="Categories" />
          <View style={styles.wrap}>
            {CATEGORIES.map(c => (
              <Chip
                key={c.key}
                label={c.label}
                Icon={c.Icon}
                category={c.key}
                selected={cat === c.key}
                role="radio"
                onPress={() => setCat(c.key)}
              />
            ))}
          </View>

          <SectionHeader title="Buttons" />
          <View style={{ gap: space.sm }}>
            <Button label="Log R18 to Transport" icon={Bus} block onPress={() => {}} />
            <View style={styles.inlineWrap}>
              <Button label="Secondary" variant="secondary" size="md" onPress={() => {}} />
              <Button label="Ghost" variant="ghost" size="md" onPress={() => {}} />
              <Button label="Small" size="sm" onPress={() => {}} />
            </View>
            <Hero glow={false}>
              <Text style={styles.heroHello}>On the hero, the button goes lime.</Text>
              <Button label="See my payday recap" variant="lime" style={{ marginTop: space.sm }} onPress={() => {}} />
            </Hero>
          </View>

          <SectionHeader title="Partner deal (only in context)" />
          <DealCard
            deal={{ id: 'k1', partner: 'Example Store', title: '10% off a 10kg bag of rice', body: 'Show this at the till. Ends Friday.', url: 'https://example.com' }}
          />

          <SectionHeader title="Brand" />
          <Card>
            <View style={styles.inline}>
              <LogoMark size={44} />
              <Wordmark height={30} />
            </View>
          </Card>
          <View style={{ height: space.xxl }} />
        </View>
      </ScrollView>

      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Log spending"
        footer={<Button label="Log R30 to Food" block icon={Utensils} onPress={() => setSheet(false)} />}
      >
        <Text style={styles.muted}>The Log sheet opens from the + in the tab bar. This is the sheet shell.</Text>
        <View style={[styles.wrap, { marginTop: space.sm }]}>
          {[10, 20, 50, 100].map(a => (
            <Chip key={a} label={`R${a}`} onPress={() => {}} />
          ))}
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    content: { paddingBottom: space.xl },
    px: { paddingHorizontal: space.md },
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
    heroHello: { ...t.bodyStrong, color: colors.heroText },
    heroSub: { ...t.label, color: colors.heroMuted },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6 },
    barLabel: { ...t.label, color: colors.textDark, width: 76 },
    inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    inlineWrap: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexWrap: 'wrap' },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    muted: { ...t.body, color: colors.textMedium },
  });
}
