import { Linking, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useEffect, useMemo, useState } from 'react';
import { formatRand, formatShortDate, parseRand } from '../lib/format';
import { allowanceLate, clearLate, matchBalance, moneyArrived, NSFAS_HELP } from '../lib/month';
import { isoDate } from '../lib/cycle';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { amountFont, radius, space, type as t } from '../theme/tokens';
import { Button, Chip, Sheet } from './ui';

const LATE_OPTIONS = [
  { label: 'In 3 days', days: 3 },
  { label: 'In a week', days: 7 },
  { label: 'In 2 weeks', days: 14 },
  { label: "I don't know", days: 14 },
];

type PaydayProps = {
  visible: boolean;
  /** Already in late mode: the date the money is now expected. */
  lateUntil: Date | null;
  /** What's left and how many days it covers right now, for the late plan. */
  left: number;
  foodDays: number | null;
  onClose: () => void;
  onDone: (message: string) => void;
};

/** Payday check: did the money land, or is it late? Late mode re-plans and points to help. */
export function PaydaySheet({ visible, lateUntil, left, foodDays, onClose, onDone }: PaydayProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [step, setStep] = useState<'ask' | 'late'>('ask');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setStep(lateUntil ? 'late' : 'ask');
      setError(null);
    }
  }, [visible, lateUntil]);

  const run = async (fn: () => Promise<string | null>, message: string) => {
    setBusy(true);
    setError(null);
    const err = await fn();
    setBusy(false);
    if (err) return setError(err);
    onDone(message);
  };

  const pickLate = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    run(() => allowanceLate(d), `Planning until ${formatShortDate(isoDate(d))}.`);
  };

  const askForHelp = () =>
    Share.share({
      message:
        'Hi, my money is late this month. Could you help me with a little until it lands? I will pay you back as soon as it comes in.',
    });

  const daysLeft = lateUntil ? Math.max(1, Math.ceil((lateUntil.getTime() - Date.now()) / 86400000)) : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={step === 'ask' ? 'Did your money land?' : 'Money late'}
      footer={
        error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : undefined
      }
    >
      {step === 'ask' ? (
        <>
          <Text style={styles.body}>Outlast starts your month on the day the money arrives, not on a date.</Text>
          <View style={styles.stack}>
            <Button
              label="Yes, it arrived today"
              block
              loading={busy}
              onPress={() => run(() => moneyArrived(), 'New month started. You made it.')}
            />
            <Button label="No, it's late" variant="secondary" block onPress={() => setStep('late')} />
          </View>
        </>
      ) : (
        <>
          {lateUntil && daysLeft ? (
            <View style={styles.plan}>
              <Text style={styles.planTitle}>Your plan until {formatShortDate(isoDate(lateUntil))}</Text>
              <Text style={styles.body}>
                <Text style={styles.strong}>{formatRand(Math.max(left, 0))}</Text> has to last {daysLeft}{' '}
                {daysLeft === 1 ? 'day' : 'days'}. Keep{' '}
                <Text style={styles.strong}>{formatRand((Math.max(left, 0) * Math.min(7, daysLeft)) / daysLeft)}</Text> for the last week.
                {foodDays !== null
                  ? foodDays >= daysLeft
                    ? ' Your food covers it.'
                    : ` Your food covers ${foodDays} of those days, so food comes first.`
                  : ''}
              </Text>
            </View>
          ) : (
            <Text style={styles.body}>When do you expect it? Outlast will stretch your money and food until then.</Text>
          )}

          <Text style={styles.label}>{lateUntil ? 'New expected date' : 'Expected'}</Text>
          <View style={styles.chips}>
            {LATE_OPTIONS.map(o => (
              <Chip key={o.label} label={o.label} onPress={() => pickLate(o.days)} />
            ))}
          </View>

          <Text style={styles.label}>Get help</Text>
          <Text style={styles.body}>
            Salary late? Ask your employer or HR when it will land. Student funding late? NSFAS: call {NSFAS_HELP.phone} (free)
            or email {NSFAS_HELP.email}, and your campus financial aid office can point you to food support.
          </Text>
          <View style={styles.row}>
            <Button label="Call NSFAS" variant="secondary" size="sm" onPress={() => Linking.openURL(`tel:${NSFAS_HELP.phone.replace(/\s/g, '')}`)} />
            <Button label="Ask someone" variant="secondary" size="sm" onPress={askForHelp} />
          </View>

          {lateUntil ? (
            <View style={styles.stack}>
              <Button label="It arrived" block loading={busy} onPress={() => run(() => moneyArrived(), 'New month started. You made it.')} />
              <Button
                label="Back to normal payday"
                variant="ghost"
                size="md"
                style={{ alignSelf: 'center' }}
                onPress={() => run(() => clearLate(), 'Back to your normal payday.')}
              />
            </View>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

type MatchProps = {
  visible: boolean;
  left: number;
  onClose: () => void;
  onDone: (message: string) => void;
};

/** Missed a few days of logging? Type the bank balance and the gap is booked once. */
export function MatchBalanceSheet({ visible, left, onClose, onDone }: MatchProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'enter' | 'review'>('enter');

  useEffect(() => {
    if (visible) {
      setValue('');
      setError(null);
      setStep('enter');
    }
  }, [visible]);

  const bank = value.trim() ? parseRand(value) : NaN;
  const ok = Number.isFinite(bank) && bank >= 0;
  const diff = ok ? left - bank : 0;

  const save = async () => {
    if (!ok) return;
    setBusy(true);
    const res = await matchBalance(left, bank);
    setBusy(false);
    if (res.error) return setError(res.error);
    onDone(res.diff === 0 ? 'Already matching. Nice.' : `Matched. ${formatRand(Math.abs(res.diff))} booked as untracked.`);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={step === 'enter' ? 'Match your bank: step 1 of 2' : 'Match your bank: step 2 of 2'}
      footer={
        <View style={{ gap: space.xs, alignItems: 'center' }}>
          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          {step === 'enter' ? (
            <Button label="Next: check the difference" block disabled={!ok} onPress={() => setStep('review')} />
          ) : (
            <>
              <Button label={Math.abs(diff) < 1 ? 'Done' : 'Match it'} block loading={busy} onPress={save} />
              <Button label="Back" variant="ghost" size="md" onPress={() => setStep('enter')} />
            </>
          )}
        </View>
      }
    >
      {step === 'review' && ok ? (
        <>
          <View style={styles.compare}>
            <View style={{ flex: 1 }}>
              <Text style={styles.body}>Outlast says</Text>
              <Text style={styles.compareNum}>{formatRand(left)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.body}>Your bank says</Text>
              <Text style={styles.compareNum}>{formatRand(bank)}</Text>
            </View>
          </View>
          <Text style={[styles.body, { marginTop: space.md }]}>
            {Math.abs(diff) < 1
              ? 'They match. Nothing to fix.'
              : diff > 0
                ? `${formatRand(diff)} left your account without being logged. Outlast books it once as "Untracked spending", so you don't have to remember every spend.`
                : `${formatRand(-diff)} more is in your account than Outlast knew about. It's booked once as "Untracked money in".`}
          </Text>
          <Text style={[styles.body, { marginTop: space.xs }]}>Nothing else changes, and you can delete it later from Recent.</Text>
        </>
      ) : (
        <>
      <Text style={styles.body}>
        Missed a few days? No stress. Type what your bank app shows for your main account. Outlast books the gap
        once, so your numbers are right again.
      </Text>
      <Text style={styles.label}>Bank balance now</Text>
      <View style={styles.amountBox}>
        <Text style={styles.prefix}>R</Text>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={x => setValue(x.replace(/[^0-9.,]/g, ''))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Bank balance in rand"
          autoFocus
          maxLength={9}
        />
      </View>
        </>
      )}
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    body: { ...t.body, color: colors.textMedium },
    strong: { fontFamily: t.h3.fontFamily, color: colors.textDark },
    label: { ...t.label, color: colors.textDark, marginTop: space.md, marginBottom: space.xs },
    stack: { gap: space.xs, marginTop: space.md },
    row: { flexDirection: 'row', gap: space.xs, marginTop: space.sm, flexWrap: 'wrap' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    compare: { flexDirection: 'row', gap: space.sm },
    compareNum: { ...amountFont, fontSize: 24, color: colors.textDark, marginTop: 2 },
    plan: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.md, backgroundColor: colors.card },
    planTitle: { ...t.h3, color: colors.textDark, marginBottom: 4 },
    amountBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 56,
      paddingHorizontal: 18,
      borderRadius: radius.md + 2,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    prefix: { ...amountFont, fontSize: 24, color: colors.textMedium },
    input: { ...amountFont, fontSize: 24, flex: 1, minWidth: 0, color: colors.textDark, paddingVertical: 8 },
    error: { ...t.caption, color: colors.danger, textAlign: 'center' },
  });
}
