import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { BellRing, BookOpen, CalendarDays, Languages, LogOut, Moon, ShieldCheck, Sparkles, Trash2, Wallet } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Snackbar } from '../../components/snackbar';
import { Button, Card, Chip, Field, Header, LogoMark, ListRow, Pill, SectionHeader, Sheet } from '../../components/ui';
import { bankAlertsAvailable, isEnabled as bankAlertsOn, openSettings as openBankSettings } from '../../lib/bank-alerts';
import { DEV_MOCK } from '../../lib/dev';
import { formatRand, ordinal, parseRand } from '../../lib/format';
import { getGreetingLang, GREETING_LANGS, GreetingLang, setGreetingLang } from '../../lib/greeting';
import { Guide, GUIDES } from '../../lib/learn';
import { PRIVACY_URL } from '../../lib/links';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { NAV_CLEARANCE, space, type as t } from '../../theme/tokens';

type Profile = { name: string | null; allowance: number | null; payday: number | null };

export default function MeScreen() {
  const router = useRouter();
  const { mode, toggleTheme, colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [lang, setLang] = useState<GreetingLang>('en');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [reading, setReading] = useState<Guide | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [bankOn, setBankOn] = useState(false);
  const [bankInfo, setBankInfo] = useState(false);

  const load = useCallback(async () => {
    setLang(await getGreetingLang());
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (!DEV_MOCK) {
        router.replace('/onboarding/splash');
        return;
      }
      setProfile({ name: 'Sipho Dlamini', allowance: 1500, payday: 1 });
      setEmail('sipho@students.wits.ac.za');
      return;
    }
    setEmail(user.email ?? null);
    const { data, error } = await supabase.from('profiles').select('name, allowance, payday').eq('id', user.id).single();
    if (error) setToast(`Couldn't load your profile. ${error.message}`);
    else setProfile(data as Profile);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
      setBankOn(bankAlertsOn());
    }, [load]),
  );

  // Coming back from Android's Notification access screen: check whether it was switched on.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') setBankOn(bankAlertsOn());
    });
    return () => sub.remove();
  }, []);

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
            divider={false}
          />
        </Card>

        <SectionHeader title="Make it yours" />
        <Card padding="none">
          <ListRow
            title="Dark mode"
            subtitle="Charcoal, easier on the eyes at night"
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
          <ListRow
            title="Bank alerts"
            subtitle="Log spends from your bank's notifications"
            Icon={BellRing}
            tone="neutral"
            onPress={() => setBankInfo(true)}
            trailing={<Pill label={bankOn ? 'On' : 'Off'} tone={bankOn ? 'good' : 'neutral'} />}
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
      <Sheet
        visible={bankInfo}
        onClose={() => setBankInfo(false)}
        title={bankOn ? 'Bank alerts are on' : 'Read my bank alerts'}
        footer={
          <View style={{ gap: space.xs, alignItems: 'center' }}>
            <Button
              label={bankOn ? 'Turn off in Android settings' : 'Turn on in Android settings'}
              block
              disabled={!bankAlertsAvailable}
              onPress={() => {
                openBankSettings();
                setBankInfo(false);
                setBankOn(bankAlertsOn());
              }}
            />
            <Button label="Not now" variant="ghost" size="md" style={{ alignSelf: 'center' }} onPress={() => setBankInfo(false)} />
          </View>
        }
      >
        <Text style={styles.sheetBody}>
          Outlast reads the notifications your bank app and SMS app show on this phone, to find purchases, debit orders and money in.
        </Text>
        <Text style={styles.sheetBody}>
          It only keeps alerts that have an amount and a transaction in them. Everything else is ignored and never stored.
        </Text>
        <Text style={styles.sheetBody}>
          Alerts stay on this phone until you tap Log. Nothing is sent to Outlast or anyone else before that, and nothing counts until you check it.
        </Text>
        <Text style={styles.sheetBody}>You can switch it off any time in Android settings.</Text>
        {!bankAlertsAvailable ? (
          <Text style={[styles.sheetBody, { color: colors.textDark }]}>This needs the installed Outlast app. It doesn't work in Expo Go.</Text>
        ) : null}
      </Sheet>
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
  const [allowance, setAllowance] = useState('');
  const [payday, setPayday] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAllowance(profile?.allowance ? String(profile.allowance) : '');
    setPayday(profile?.payday ? String(profile.payday) : '');
    setError(null);
  }, [visible, profile]);

  const save = async () => {
    const a = parseRand(allowance);
    const d = parseInt(payday, 10);
    if (!Number.isFinite(a) || a <= 0) return setError('Allowance needs to be more than R0.');
    if (!Number.isInteger(d) || d < 1 || d > 31) return setError('Payday needs to be a day from 1 to 31.');
    setError(null);
    setSaving(true);
    const next = { ...(profile ?? { name: null }), allowance: a, payday: d } as Profile;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      onSaved(next, 'Saved.');
      return;
    }
    const { error: err } = await supabase.from('profiles').update({ allowance: a, payday: d }).eq('id', user.id);
    setSaving(false);
    if (err) return setError(`Couldn't save. ${err.message}`);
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
        error={error}
      />
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    sheetBody: { ...t.body, color: colors.textMedium, marginBottom: space.sm },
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
  });
}
