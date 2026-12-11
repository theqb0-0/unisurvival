import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Fingerprint,
  Languages,
  LifeBuoy,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  PartyPopper,
  RotateCcw,
  Salad,
  ShieldCheck,
  ShoppingBasket,
  Signal,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Snackbar } from '../../components/snackbar';
import { Button, Card, Chip, Field, Header, LogoMark, ListRow, Pill, SectionHeader, Sheet } from '../../components/ui';
import { DEV_MOCK } from '../../lib/dev';
import { setFoodSetup } from '../../lib/month';
import { formatRand, ordinal, parseRand } from '../../lib/format';
import { getGreetingLang, GREETING_LANGS, GreetingLang, setGreetingLang } from '../../lib/greeting';
import { Guide, GUIDES } from '../../lib/learn';
import { PRIVACY_URL, SUPPORT_EMAIL, SUPPORT_REPLY_TIME, SUPPORT_WHATSAPP } from '../../lib/links';
import { canLock, unlock } from '../../components/app-lock';
import {
  getAppLock,
  getCelebrate,
  getDataSaver,
  getLogTimes,
  getReminders,
  getShopDay,
  paydaysMade,
  setAppLock,
  setCelebrate,
  setDataSaver,
  setFreshStart,
  setHadSession,
  setReminders,
  ShopDay,
} from '../../lib/prefs';
import { checkinsBetween } from '../../lib/recap';
import { allowReminders } from '../../lib/reminders';
import { ShopDaySheet, shopDayLabel } from '../../components/shop-day-sheet';
import { isoDate, parseLocal } from '../../lib/cycle';
import { loadMoney, loadProfile, summarise } from '../../lib/money-data';
import { PaydaySheet } from '../../components/month-sheets';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { NAV_CLEARANCE, space, type as t } from '../../theme/tokens';

type Profile = { name: string | null; allowance: number | null; payday: number | null; food_budget?: number | null; cooks?: boolean | null };

export default function MeScreen() {
  const router = useRouter();
  const { mode, toggleTheme, colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [lang, setLang] = useState<GreetingLang>('en');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [payday, setPayday] = useState<{ left: number; lateUntil: Date | null } | null>(null);
  const openPayday = async () => {
    const m = await loadMoney();
    if (m.errors.length) return setToast(m.errors[0]);
    const v = summarise(m);
    const late = m.profile?.late_until && m.profile.late_until >= isoDate(new Date()) ? parseLocal(m.profile.late_until) : null;
    setPayday({ left: v.free, lateUntil: late });
  };
  const [reading, setReading] = useState<Guide | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [celebrate, setCelebrateState] = useState(true);
  const [dataSaver, setDataSaverState] = useState(false);
  const [reminders, setRemindersState] = useState(false);
  const [lock, setLockState] = useState(false);
  const [shopDay, setShopDayState] = useState<ShopDay>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [wins, setWins] = useState({ made: 0, checkins: 0, logSecs: null as number | null });

  const loadPrefs = useCallback(async () => {
    setCelebrateState(await getCelebrate());
    setDataSaverState(await getDataSaver());
    setRemindersState(await getReminders());
    setLockState(await getAppLock());
    setShopDayState(await getShopDay());
    const times = await getLogTimes();
    setWins({
      made: await paydaysMade(),
      checkins: await checkinsBetween(new Date(Date.now() - 29 * 86400000), new Date()),
      logSecs: times.length ? Math.round((times.reduce((a, b) => a + b, 0) / times.length / 1000) * 10) / 10 : null,
    });
  }, []);

  const startFresh = async () => {
    const m = await loadMoney();
    if (m.errors.length) return setToast(m.errors[0]);
    const v = summarise(m);
    await setFreshStart({ date: isoDate(new Date()), left: v.spokenFor > 0 ? v.free : Math.max(v.left, 0), cycleStart: isoDate(v.cycle.start) });
    setToast('Fresh start. Your pace on Home now counts from today. Nothing was deleted.');
  };

  const toggleReminders = async (on: boolean) => {
    if (on && !(await allowReminders())) {
      setToast('Reminders need notification permission. You can allow it in your phone settings.');
      return;
    }
    await setReminders(on);
    setRemindersState(on);
    setToast(on ? 'Reminders on: payday morning, the evening before a payment, and your shop day.' : 'Reminders off.');
  };

  const toggleLock = async (on: boolean) => {
    if (on) {
      if (!(await canLock())) return setToast('Set a screen lock or fingerprint on your phone first, then turn this on.');
      const r = await unlock();
      if (!r.ok) {
        if (r.message) setToast(r.message);
        return;
      }
    }
    await setAppLock(on);
    setLockState(on);
  };

  const load = useCallback(async () => {
    setLang(await getGreetingLang());
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (!DEV_MOCK) {
        router.replace('/onboarding/splash');
        return;
      }
      setProfile({ name: 'Sipho Dlamini', allowance: 1500, payday: 1, food_budget: 600, cooks: true });
      setEmail('sipho@students.wits.ac.za');
      return;
    }
    setEmail(user.email ?? null);
    const res = await loadProfile(user.id);
    if ('error' in res) setToast(`Couldn't load your profile. ${res.error}`);
    else setProfile(res.profile);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
      loadPrefs();
    }, [load, loadPrefs]),
  );

  const pickLang = async (l: GreetingLang) => {
    setLang(l);
    try {
      await setGreetingLang(l);
    } catch {
      setToast("Couldn't save that on this phone.");
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setToast(`Couldn't sign out. ${error.message}`);
      return;
    }
    setSigningOut(false);
    // Signing out on purpose isn't a session ending, so no "you were signed out" message next time.
    await setHadSession(false);
    router.replace('/onboarding/splash');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const name = profile?.name?.trim() || 'You';
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerWrap}>
          <Header title="Me" />
        </View>

        <Card>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
              {email ? (
                <Text style={styles.sub} numberOfLines={1}>
                  {email}
                </Text>
              ) : null}
            </View>
            <Pill label="Student" tone="lime" />
          </View>
        </Card>

        <SectionHeader title="Your month" action={{ label: 'Edit', onPress: () => setEditing(true) }} />
        <Card padding="none">
          <ListRow
            title="Allowance"
            subtitle="What comes in each payday"
            Icon={Wallet}
            tone="lime"
            amount={Number(profile?.allowance) || 0}
            onPress={() => setEditing(true)}
          />
          <ListRow
            title="Payday"
            subtitle={profile?.payday ? `The ${ordinal(profile.payday)} of every month` : 'Not set'}
            Icon={CalendarDays}
            tone="data"
            chevron
            onPress={() => setEditing(true)}
          />
          <ListRow
            title="Money early or late?"
            subtitle="Tell Outlast and it re-plans your month"
            Icon={CalendarClock}
            tone="data"
            chevron
            onPress={openPayday}
          />
          <ListRow
            title="Start fresh from today"
            subtitle="Pace counts from today, nothing deleted"
            Icon={RotateCcw}
            tone="lime"
            chevron
            onPress={startFresh}
          />
          <ListRow
            title="Food"
            subtitle={
              profile?.cooks === false
                ? 'Meals from res: food planning is off'
                : profile?.food_budget
                  ? `${formatRand(Number(profile.food_budget))} set aside each month`
                  : 'Set food money aside each month'
            }
            Icon={Salad}
            tone="food"
            chevron
            onPress={() => setEditing(true)}
            divider={false}
          />
        </Card>

        <SectionHeader title="Your wins" />
        <View style={styles.wins}>
          <View style={styles.win}>
            <PartyPopper size={20} color={colors.greenText} />
            <Text style={styles.winNum}>{wins.made}</Text>
            <Text style={styles.sub}>{wins.made === 1 ? 'payday made' : 'paydays made'}</Text>
          </View>
          <View style={styles.win}>
            <CalendarDays size={20} color={colors.greenText} />
            <Text style={styles.winNum}>{wins.checkins}</Text>
            <Text style={styles.sub}>check-ins in 30 days</Text>
          </View>
          <View style={styles.win}>
            <Sparkles size={20} color={colors.greenText} />
            <Text style={styles.winNum}>{wins.logSecs !== null ? `${wins.logSecs}s` : 'New'}</Text>
            <Text style={styles.sub}>your time to log</Text>
          </View>
        </View>
        <Text style={[styles.sub, { marginTop: space.xs }]}>
          Check in on 5 days in a month to unlock partner deals on Food. Wins only go up; nothing resets.
        </Text>

        <SectionHeader title="Make it yours" />
        <Card padding="none">
          <ListRow
            title="Celebrate my wins"
            subtitle="A little hype when things go well"
            Icon={PartyPopper}
            tone="neutral"
            trailing={
              <Switch
                value={celebrate}
                onValueChange={async v => {
                  setCelebrateState(v);
                  await setCelebrate(v);
                }}
                trackColor={{ true: colors.switchTrackOn, false: colors.switchTrackOff }}
                thumbColor={colors.switchThumb}
                accessibilityLabel="Celebrate my wins"
              />
            }
          />
          <ListRow
            title="Reminders"
            subtitle="Payday, bills due, shop day"
            Icon={Bell}
            tone="neutral"
            trailing={
              <Switch
                value={reminders}
                onValueChange={toggleReminders}
                trackColor={{ true: colors.switchTrackOn, false: colors.switchTrackOff }}
                thumbColor={colors.switchThumb}
                accessibilityLabel="Reminders"
              />
            }
          />
          <ListRow
            title="Shop day"
            subtitle={shopDay ? `${shopDayLabel(shopDay)}. Tap to change.` : 'When will you shop this week?'}
            Icon={ShoppingBasket}
            tone="neutral"
            chevron
            onPress={() => setShopOpen(true)}
          />
          <ListRow
            title="Data saver"
            subtitle="Ask before sending photos"
            Icon={Signal}
            tone="neutral"
            trailing={
              <Switch
                value={dataSaver}
                onValueChange={async v => {
                  setDataSaverState(v);
                  await setDataSaver(v);
                }}
                trackColor={{ true: colors.switchTrackOn, false: colors.switchTrackOff }}
                thumbColor={colors.switchThumb}
                accessibilityLabel="Data saver"
              />
            }
          />
          <ListRow
            title="App lock"
            subtitle="Fingerprint, face or phone PIN"
            Icon={Fingerprint}
            tone="neutral"
            trailing={
              <Switch
                value={lock}
                onValueChange={toggleLock}
                trackColor={{ true: colors.switchTrackOn, false: colors.switchTrackOff }}
                thumbColor={colors.switchThumb}
                accessibilityLabel="App lock"
              />
            }
          />
          <ListRow
            title="Dark mode"
            subtitle="Charcoal, easier at night"
            Icon={Moon}
            tone="neutral"
            trailing={
              <Switch
                value={mode === 'dark'}
                onValueChange={toggleTheme}
                trackColor={{ true: colors.switchTrackOn, false: colors.switchTrackOff }}
                thumbColor={colors.switchThumb}
                accessibilityLabel="Dark mode"
              />
            }
          />
          <View style={styles.langBlock}>
            <View style={styles.langHead}>
              <Languages size={20} color={colors.textMedium} />
              <Text style={styles.langTitle}>Greeting on Home</Text>
            </View>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {GREETING_LANGS.map(l => (
                <Chip key={l.key} label={l.label} role="radio" selected={lang === l.key} onPress={() => pickLang(l.key)} />
              ))}
            </View>
          </View>
        </Card>

        <SectionHeader title="Learn" />
        <Card padding="none">
          {GUIDES.map((g, i) => (
            <ListRow
              key={g.id}
              title={g.title}
              subtitle={`${g.minutes} min read`}
              Icon={BookOpen}
              tone={(['social', 'transport', 'personal', 'data', 'food', 'books'] as const)[i % 6]}
              chevron
              onPress={() => setReading(g)}
              divider={i < GUIDES.length - 1}
            />
          ))}
        </Card>

        <Card style={{ marginTop: space.lg }}>
          <View style={styles.proHead}>
            <Sparkles size={20} color={colors.greenText} />
            <Text style={styles.name}>Outlast Pro</Text>
            <Pill label="Coming soon" tone="neutral" />
          </View>
          <Text style={[styles.body, { marginTop: 6 }]}>
            Deeper insights, smarter food planning and partner deals for students who want to stay ahead.
          </Text>
        </Card>

        <SectionHeader title="Help" />
        <Card padding="none">
          <ListRow
            title="Help and feedback"
            subtitle={SUPPORT_REPLY_TIME}
            Icon={LifeBuoy}
            tone="neutral"
            chevron
            onPress={() => setHelpOpen(true)}
            divider={false}
          />
        </Card>

        <SectionHeader title="Privacy and your data" />
        <Card padding="none">
          {PRIVACY_URL ? (
            <ListRow
              title="Privacy policy"
              subtitle="What we keep and why"
              Icon={ShieldCheck}
              tone="social"
              chevron
              onPress={() => Linking.openURL(PRIVACY_URL).catch(() => setToast("Couldn't open the policy."))}
            />
          ) : null}
          <ListRow
            title="Delete my account"
            subtitle="Removes your login and everything you saved"
            Icon={Trash2}
            tone="other"
            chevron
            onPress={() => setDeleting(true)}
            divider={false}
          />
        </Card>

        <Button
          label="Sign out"
          icon={LogOut}
          variant="secondary"
          block
          style={{ marginTop: space.lg }}
          onPress={() => setSigningOut(true)}
        />

        <View style={styles.footer}>
          <LogoMark size={24} />
          <Text style={styles.sub}>Outlast student edition, version {version}</Text>
        </View>
      </ScrollView>

      <PaydaySheet
        visible={!!payday}
        lateUntil={payday?.lateUntil ?? null}
        left={payday?.left ?? 0}
        foodDays={null}
        onClose={() => setPayday(null)}
        onDone={msg => {
          setPayday(null);
          setToast(msg);
        }}
      />
      <ShopDaySheet
        visible={shopOpen}
        value={shopDay}
        onClose={() => setShopOpen(false)}
        onSaved={d => {
          setShopOpen(false);
          setShopDayState(d);
          setToast(d ? `Shop day set: ${shopDayLabel(d)}.` : 'Shop day cleared.');
        }}
      />
      <Sheet visible={helpOpen} onClose={() => setHelpOpen(false)} title="Help and feedback" footer={<Button label="Done" block onPress={() => setHelpOpen(false)} />}>
        <Text style={styles.body}>
          Stuck, found a bug, or have an idea? Message us. A real person reads every message. {SUPPORT_REPLY_TIME}
        </Text>
        <View style={{ gap: space.xs, marginTop: space.md }}>
          {SUPPORT_WHATSAPP ? (
            <Button
              label="WhatsApp us"
              icon={MessageCircle}
              variant="secondary"
              block
              onPress={() =>
                Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Hi Outlast, ')}`).catch(() =>
                  setToast("Couldn't open WhatsApp."),
                )
              }
            />
          ) : null}
          {SUPPORT_EMAIL ? (
            <Button
              label="Email us"
              icon={Mail}
              variant="secondary"
              block
              onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Outlast%20feedback`).catch(() => setToast("Couldn't open email."))}
            />
          ) : null}
        </View>
        <Text style={[styles.sub, { marginTop: space.md }]}>Never send your bank PIN, passwords or ID number in a message. Outlast will never ask for them.</Text>
      </Sheet>
      <EditMonthSheet
        visible={editing}
        profile={profile}
        onClose={() => setEditing(false)}
        onSaved={(p, msg) => {
          setEditing(false);
          setProfile(p);
          setToast(msg);
        }}
      />

      <Sheet
        visible={!!reading}
        onClose={() => setReading(null)}
        title={reading?.title}
        footer={<Button label="Done" block onPress={() => setReading(null)} />}
      >
        {reading?.body.map((p, i) => (
          <Text key={i} style={[styles.body, { marginTop: i ? space.sm : 0 }]}>
            {p}
          </Text>
        ))}
        <Text style={[styles.sub, { marginTop: space.md }]}>General information, not financial advice.</Text>
      </Sheet>

      <Sheet
        visible={signingOut}
        onClose={() => setSigningOut(false)}
        title="Sign out?"
        footer={<Button label="Sign out" block onPress={signOut} />}
      >
        <Text style={styles.body}>Your numbers stay saved. Sign back in with your email any time.</Text>
      </Sheet>
      <DeleteAccountSheet
        visible={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          setDeleting(false);
          router.replace('/onboarding/splash');
        }}
      />
      <Snackbar message={toast} onDismiss={() => setToast(null)} bottom={110} />
    </SafeAreaView>
  );
}

function DeleteAccountSheet({ visible, onClose, onDeleted }: { visible: boolean; onClose: () => void; onDeleted: () => void }) {
  const { colors } = useTheme();
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = confirm.trim().toUpperCase() === 'DELETE';

  const run = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      if (DEV_MOCK) return onDeleted();
      return setError('You are not signed in.');
    }
    const { error: err } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (err) {
      setBusy(false);
      return setError(`Couldn't delete your account. ${err.message}`);
    }
    await supabase.auth.signOut();
    await setHadSession(false);
    setBusy(false);
    setConfirm('');
    onDeleted();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Delete my account?"
      footer={<Button label="Delete everything" block disabled={!ready} loading={busy} onPress={run} />}
    >
      <Text style={{ ...t.body, color: colors.textMedium }}>
        This removes your login and everything you saved in Outlast: spending, debts, plans, debit orders, pantry and
        shopping list. It can't be undone. Settings kept on this phone, like dark mode, stay until you uninstall.
      </Text>
      <Field label="Type DELETE to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" error={error} />
    </Sheet>
  );
}

function useSheetStyles() {
  const { colors } = useTheme();
  return useMemo(
    () =>
      StyleSheet.create({
        switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
        switchTitle: { ...t.bodyStrong, color: colors.textDark },
        switchSub: { ...t.caption, color: colors.textMedium },
      }),
    [colors],
  );
}

function EditMonthSheet({
  visible,
  profile,
  onClose,
  onSaved,
}: {
  visible: boolean;
  profile: Profile | null;
  onClose: () => void;
  onSaved: (p: Profile, message: string) => void;
}) {
  const styles2 = useSheetStyles();
  const [allowance, setAllowance] = useState('');
  const [payday, setPayday] = useState('');
  const [foodMoney, setFoodMoney] = useState('');
  const [cooks, setCooks] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAllowance(profile?.allowance ? String(profile.allowance) : '');
    setPayday(profile?.payday ? String(profile.payday) : '');
    setFoodMoney(profile?.food_budget ? String(profile.food_budget) : '');
    setCooks(profile?.cooks !== false);
    setError(null);
  }, [visible, profile]);

  const save = async () => {
    const a = parseRand(allowance);
    const d = parseInt(payday, 10);
    if (!Number.isFinite(a) || a <= 0) return setError('Allowance needs to be more than R0.');
    if (!Number.isInteger(d) || d < 1 || d > 31) return setError('Payday needs to be a day from 1 to 31.');
    const f = foodMoney.trim() ? parseRand(foodMoney) : null;
    if (f !== null && (!Number.isFinite(f) || f < 0 || f > a)) return setError('Food money needs to be between R0 and your allowance.');
    setError(null);
    setSaving(true);
    const next = { ...(profile ?? { name: null }), allowance: a, payday: d, food_budget: f, cooks } as Profile;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      onSaved(next, 'Saved.');
      return;
    }
    const { error: err } = await supabase.from('profiles').update({ allowance: a, payday: d }).eq('id', user.id);
    if (err) {
      setSaving(false);
      return setError(`Couldn't save. ${err.message}`);
    }
    // Food money and cooking live in newer columns; if the database isn't updated yet, say so plainly.
    const extra = await setFoodSetup({ food_budget: f, cooks });
    setSaving(false);
    if (extra) return setError(extra);
    onSaved(next, `Saved. ${formatRand(a)} on the ${ordinal(d)}.`);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Your month" footer={<Button label="Save" block loading={saving} onPress={save} />}>
      <Field label="Allowance" money value={allowance} onChangeText={setAllowance} placeholder="0" maxLength={9} hint="NSFAS, bursary, family, a job: whatever comes in each payday." />
      <Field
        label="Payday"
        value={payday}
        onChangeText={x => setPayday(x.replace(/[^0-9]/g, '').slice(0, 2))}
        keyboardType="number-pad"
        placeholder="Day of the month, 1 to 31"
      />
      <Field
        label="Food money each month (optional)"
        money
        value={foodMoney}
        onChangeText={setFoodMoney}
        placeholder="0"
        maxLength={9}
        hint="Set it aside on payday. Outlast shows what's left of it as you buy food."
        error={error}
      />
      <View style={styles2.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles2.switchTitle}>I cook for myself</Text>
          <Text style={styles2.switchSub}>Switch off if your res gives you meals. Food planning steps back.</Text>
        </View>
        <Switch value={cooks} onValueChange={setCooks} accessibilityLabel="I cook for myself" />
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
    profileRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
    avatarText: { ...t.h2, color: colors.onLime },
    name: { ...t.bodyStrong, color: colors.textDark, flexShrink: 1 },
    sub: { ...t.caption, color: colors.textMedium },
    body: { ...t.body, color: colors.textMedium },
    langBlock: { paddingHorizontal: space.md, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
    langHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    langTitle: { ...t.bodyStrong, color: colors.textDark },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: 4 },
    proHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    footer: { alignItems: 'center', gap: 6, marginTop: space.xl },
    wins: { flexDirection: 'row', gap: space.sm },
    win: { flex: 1, backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: space.sm, gap: 2 },
    winNum: { ...t.h2, color: colors.textDark, marginTop: 4 },
  });
}
