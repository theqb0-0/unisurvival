import { router } from 'expo-router';
import { HandCoins, NotebookPen, PiggyBank, Repeat, ScanLine, Users } from 'lucide-react-native';
import {
  ComponentRef,
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CATEGORIES, categoryFor } from '../lib/categories';
import { isMissingTable } from '../lib/debit-orders';
import { DEV_MOCK } from '../lib/dev';
import { formatRand } from '../lib/format';
import { dropPending, isNetworkError, queueTxn } from '../lib/offline';
import { recordLogTime } from '../lib/prefs';
import { supabase } from '../lib/supabase';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { amountFont, fonts, radius, space, type as t } from '../theme/tokens';
import { IncomeSheet } from './income-sheet';
import { ReceiptScanSheet } from './receipt-scan-sheet';
import { Snackbar } from './snackbar';
import { Button, Chip, IconTile, Sheet } from './ui';

type OpenOptions = { category?: string };

type LogSheetValue = {
  /** Open the Log sheet, optionally with a category picked. */
  openLog: (opts?: OpenOptions) => void;
  /** Open receipt scan straight away. */
  openScan: () => void;
  /** Add extra money that came in. */
  openIncome: () => void;
  /** Home tells the sheet what's available, so the toast can say what's left after a spend. */
  reportLeft: (available: number | null) => void;
  /** Goes up by one after every saved expense. Screens reload when it changes. */
  version: number;
};

const LogSheetContext = createContext<LogSheetValue | undefined>(undefined);

const DATA_SIZES = [500, 1024, 2048, 5120, 10240];
const sizeLabel = (mb: number) => (mb >= 1024 ? `${Math.round(mb / 1024)}GB` : `${mb}MB`);
/** Anything above this is almost certainly a typo for a student budget. */
const MAX_AMOUNT = 50000;
/** The same category and amount inside this window asks before logging again. */
const DUPLICATE_MS = 10 * 60 * 1000;

export function useLogSheet() {
  const ctx = useContext(LogSheetContext);
  if (!ctx) throw new Error('useLogSheet must be called inside LogSheetProvider');
  return ctx;
}

/** What a save hands back: a label for the toast, the amount, and how to undo it. */
export type Saved = { label: string; amount: number; undo: () => Promise<string | null> };

/** Holds the one Log sheet for the whole app. Wrap the app in this, inside ThemeProvider. */
export function LogSheetProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [initial, setInitial] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [income, setIncome] = useState(false);
  const leftRef = useRef<number | null>(null);

  const openLog = useCallback((opts?: OpenOptions) => {
    setInitial(opts?.category);
    setOpenCount(n => n + 1);
    setVisible(true);
  }, []);

  const openScan = useCallback(() => setScanning(true), []);
  const openIncome = useCallback(() => setIncome(true), []);
  const reportLeft = useCallback((available: number | null) => {
    leftRef.current = available;
  }, []);

  /** Close one sheet, then open the other once it has slid away. */
  const swap = (close: () => void, open: () => void) => {
    close();
    setTimeout(open, 320);
  };

  const saved = (s: Saved, offline = false) => {
    setVersion(v => v + 1);
    const left = leftRef.current;
    const after = left !== null ? Math.max(left - s.amount, 0) : null;
    // GoTyme lesson: always show what's left after a spend.
    setToast(
      offline
        ? `Saved ${s.label} on your phone. It syncs when you're back online.`
        : `Logged ${s.label}.${after !== null ? ` ${formatRand(after)} available until payday.` : ''}`,
    );
    setUndo(() => async () => {
      const err = await s.undo();
      setVersion(v => v + 1);
      setToast(err ?? 'Undone.');
      setUndo(null);
    });
  };

  const value = useMemo(
    () => ({ openLog, openScan, openIncome, reportLeft, version }),
    [openLog, openScan, openIncome, reportLeft, version],
  );

  return (
    <LogSheetContext.Provider value={value}>
      {children}
      <LogSheetBody
        key={openCount}
        visible={visible}
        initialCategory={initial}
        onClose={() => setVisible(false)}
        onScan={() => swap(() => setVisible(false), () => setScanning(true))}
        onIncome={() => swap(() => setVisible(false), () => setIncome(true))}
        onGo={path => {
          setVisible(false);
          setTimeout(() => router.push(path), 250);
        }}
        onSaved={(s, offline) => {
          setVisible(false);
          saved(s, offline);
        }}
      />
      <ReceiptScanSheet
        visible={scanning}
        onClose={() => setScanning(false)}
        onManual={() => swap(() => setScanning(false), () => openLog({ category: 'Food' }))}
        onSaved={label => {
          setScanning(false);
          setVersion(v => v + 1);
          setToast(`Logged ${label}.`);
          setUndo(null);
        }}
      />
      <IncomeSheet
        visible={income}
        onClose={() => setIncome(false)}
        onSaved={label => {
          setIncome(false);
          setVersion(v => v + 1);
          setToast(`Added ${label}.`);
          setUndo(null);
        }}
      />
      <Snackbar
        message={toast}
        onDismiss={() => {
          setToast(null);
          setUndo(null);
        }}
        bottom={110}
        action={undo ? { label: 'Undo', onPress: undo } : null}
      />
    </LogSheetContext.Provider>
  );
}

const QUICK_AMOUNTS = [10, 20, 50, 100];

type Txn = { category: string; amount: number; note: string | null; date?: string };
type Regular = { category: string; amount: number; note: string | null; count: number };

/** Keep digits and one dot, at most 2 decimals. */
function cleanAmount(text: string): string {
  let s = text.replace(',', '.').replace(/[^0-9.]/g, '');
  const firstDot = s.indexOf('.');
  if (firstDot !== -1) s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, '');
  const [whole, dec] = s.split('.');
  return dec !== undefined ? `${whole.slice(0, 6)}.${dec.slice(0, 2)}` : whole.slice(0, 6);
}

/** The most repeated category + amount pairs: your regulars. */
function findRegulars(txns: Txn[]): Regular[] {
  const map = new Map<string, Regular>();
  for (const x of txns) {
    const key = `${x.category}|${Math.round(x.amount)}`;
    const hit = map.get(key);
    if (hit) hit.count += 1;
    else map.set(key, { category: x.category, amount: Math.round(x.amount), note: x.note, count: 1 });
  }
  return [...map.values()].filter(r => r.count >= 2).sort((a, b) => b.count - a.count).slice(0, 3);
}

/**
 * The category you most likely mean right now: what you usually log at this time of day,
 * else your most common one. Shown as a hint, never picked for you.
 */
function likelyCategory(txns: Txn[], now = new Date()): string | null {
  const hour = now.getHours();
  const near = txns.filter(x => {
    if (!x.date) return false;
    const h = new Date(x.date).getHours();
    return Math.abs(h - hour) <= 2;
  });
  const pool = near.length >= 2 ? near : txns;
  if (!pool.length) return hour >= 11 && hour <= 14 ? 'Food' : null;
  const count = new Map<string, number>();
  for (const x of pool) count.set(x.category, (count.get(x.category) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

type BodyProps = {
  visible: boolean;
  initialCategory?: string;
  onClose: () => void;
  onScan: () => void;
  onIncome: () => void;
  onGo: (path: '/money' | '/tasks') => void;
  onSaved: (s: Saved, offline: boolean) => void;
};

function LogSheetBody({ visible, initialCategory, onClose, onScan, onIncome, onGo, onSaved }: BodyProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const openedAt = useRef(Date.now());
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string | null>(initialCategory ?? null);
  const [note, setNote] = useState('');
  const [dataMb, setDataMb] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dupKey, setDupKey] = useState<string | null>(null);
  const [recent, setRecent] = useState<Txn[]>([]);

  useEffect(() => {
    if (!visible) return;
    openedAt.current = Date.now();
    setDataMb(null);
    // Amount first: the keyboard is ready the moment the sheet opens.
    const focus = setTimeout(() => amountRef.current?.focus(), 350);
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (DEV_MOCK && !cancelled)
          setRecent([
            { category: 'Transport', amount: 18, note: 'Taxi', date: new Date(Date.now() - 86400000).toISOString() },
            { category: 'Transport', amount: 18, note: 'Taxi', date: new Date(Date.now() - 2 * 86400000).toISOString() },
            { category: 'Data', amount: 29, note: '1GB bundle', date: new Date(Date.now() - 3 * 86400000).toISOString() },
            { category: 'Data', amount: 29, note: '1GB bundle', date: new Date(Date.now() - 9 * 86400000).toISOString() },
            { category: 'Food', amount: 86, note: 'Checkers', date: new Date(Date.now() - 4 * 86400000).toISOString() },
          ]);
        return;
      }
      const { data, error: err } = await supabase
        .from('transactions')
        .select('category, amount, note, date')
        .eq('user_id', user.id)
        .eq('type', 'expense')
        .order('date', { ascending: false })
        .limit(40);
      if (cancelled) return;
      // No signal: the sheet still works, just without your regulars.
      if (err && !isNetworkError(err)) setError(`Couldn't load your regulars. ${err.message}`);
      else if (!err) setRecent((data as Txn[]) || []);
    })();
    return () => {
      cancelled = true;
      clearTimeout(focus);
    };
  }, [visible]);

  const regulars = useMemo(() => findRegulars(recent), [recent]);
  const likely = useMemo(() => likelyCategory(recent), [recent]);
  const last = useMemo(() => (category ? recent.find(x => x.category === category) : undefined), [recent, category]);

  const value = parseFloat(amount);
  const hasAmount = Number.isFinite(value) && value > 0;
  const ready = hasAmount && !!category;
  const money = hasAmount ? formatRand(value, { cents: !Number.isInteger(value) }) : '';
  const isData = category === 'Data';
  const perGb = isData && dataMb && hasAmount ? Math.round((value / dataMb) * 1024) : null;
  const buttonLabel = dupKey
    ? 'Yes, log it again'
    : !category
      ? 'Pick a category'
      : !hasAmount
        ? 'Enter an amount'
        : `Log ${money} to ${category}`;

  /** Save one spend. Taps on a category, a regular or the button all end up here. */
  const save = async (cat: string, amt: number, noteText: string) => {
    if (!(amt > 0)) {
      setCategory(cat);
      setError(null);
      setTimeout(() => amountRef.current?.focus(), 60);
      return;
    }
    if (amt > MAX_AMOUNT) {
      setError(`That's more than ${formatRand(MAX_AMOUNT)}. Check the amount.`);
      return;
    }
    // Same spend twice in ten minutes? Ask once, so a double tap doesn't count twice.
    const key = `${cat}|${Math.round(amt)}`;
    const twin = recent.find(
      x => x.category === cat && Math.round(x.amount) === Math.round(amt) && x.date && Date.now() - new Date(x.date).getTime() < DUPLICATE_MS,
    );
    if (twin && dupKey !== key) {
      const mins = Math.max(1, Math.round((Date.now() - new Date(twin.date as string).getTime()) / 60000));
      setCategory(cat);
      setDupKey(key);
      setError(`You logged ${formatRand(amt)} to ${cat} ${mins} min ago. Log it again?`);
      return;
    }

    setSaving(true);
    setError(null);
    const label = `${formatRand(amt, { cents: !Number.isInteger(amt) })} to ${cat}`;
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      if (!DEV_MOCK) {
        setError('Sign in to save spending.');
        return;
      }
      recordLogTime(Date.now() - openedAt.current);
      onSaved({ label, amount: amt, undo: async () => null }, false);
      return;
    }

    const withData = cat === 'Data' && dataMb;
    const row: Record<string, unknown> = {
      user_id: user.id,
      amount: amt,
      category: cat,
      note: noteText.trim() || (withData ? sizeLabel(dataMb as number) : null),
      type: 'expense',
      date: new Date().toISOString(),
    };
    const insert = (r: Record<string, unknown>) => supabase.from('transactions').insert(r).select('id').single();
    let { data: ins, error: err } = await insert(withData ? { ...row, data_mb: dataMb } : row);
    // Older databases have no data_mb column; save the spend anyway.
    if (err && withData && isMissingTable(err)) ({ data: ins, error: err } = await insert(row));
    recordLogTime(Date.now() - openedAt.current);

    if (err && isNetworkError(err)) {
      // No signal: keep it on the phone and send it later. Logging never fails for lack of data.
      const localId = await queueTxn(row);
      setSaving(false);
      onSaved({ label, amount: amt, undo: async () => (await dropPending(localId), null) }, true);
      return;
    }
    setSaving(false);
    if (err) {
      setError(`Couldn't save that. ${err.message}`);
      return;
    }
    const id = (ins as { id: string } | null)?.id;
    onSaved(
      {
        label,
        amount: amt,
        undo: async () => {
          if (!id) return "Couldn't undo. Tap the spend on Home to delete it.";
          const { error: e } = await supabase.from('transactions').delete().eq('id', id);
          return e ? `Couldn't undo. ${e.message}` : null;
        },
      },
      false,
    );
  };

  /** Tap a category: with an amount it logs straight away (3 taps in all). Data asks for the bundle size first. */
  const tapCategory = (label: string) => {
    setDupKey(null);
    if (label === 'Data' || !hasAmount) {
      setCategory(label);
      setError(null);
      if (!hasAmount) setTimeout(() => amountRef.current?.focus(), 60);
      return;
    }
    save(label, value, note);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Log spending"
      footer={
        <View style={{ gap: space.xs }}>
          {error ? (
            <View style={styles.errorRow} accessibilityRole="alert">
              <View style={[styles.dot, { backgroundColor: dupKey ? colors.warn : colors.danger }]} />
              <Text style={[styles.error, dupKey && { color: colors.textDark }]}>{error}</Text>
            </View>
          ) : null}
          <Button
            label={buttonLabel}
            block
            onPress={() => category && save(category, value, note)}
            disabled={!ready}
            loading={saving}
          />
        </View>
      }
    >
      <Text style={styles.labelFirst}>How much?</Text>
      <Pressable style={styles.amountBox} onPress={() => amountRef.current?.focus()}>
        <Text style={styles.amountPrefix}>R</Text>
        <TextInput
          ref={amountRef}
          style={styles.amountInput}
          value={amount}
          onChangeText={x => {
            setAmount(cleanAmount(x));
            setDupKey(null);
            setError(null);
          }}
          placeholder="0"
          placeholderTextColor={colors.muted}
          keyboardType="decimal-pad"
          returnKeyType="done"
          accessibilityLabel="Amount in rand"
          maxLength={9}
        />
      </Pressable>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chipRow}
      >
        {last ? (
          <Chip
            label={`Last ${formatRand(last.amount)}`}
            Icon={Repeat}
            onPress={() => setAmount(String(last.amount))}
            accessibilityLabel={`Use your last ${category} amount, ${formatRand(last.amount)}`}
          />
        ) : null}
        {QUICK_AMOUNTS.map(q => (
          <Chip
            key={q}
            label={formatRand(q)}
            selected={amount === String(q)}
            onPress={() => setAmount(String(q))}
            accessibilityLabel={`Set amount to ${formatRand(q)}`}
          />
        ))}
      </ScrollView>

      <Text style={styles.label}>{hasAmount ? 'Tap a category to log it' : 'What was it for?'}</Text>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {CATEGORIES.map(c => {
          const active = category === c.label;
          const hint = likely === c.label && !active;
          return (
            <Pressable
              key={c.key}
              onPress={() => tapCategory(c.label)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={hasAmount && c.label !== 'Data' ? `Log ${money} to ${c.label}` : c.label}
              accessibilityHint={hint ? 'What you usually log at this time' : undefined}
              disabled={saving}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            >
              <IconTile Icon={c.Icon} tone="lime" fill={active ? 'solid' : 'soft'} size={46} />
              <Text style={[styles.tileLabel, (active || hint) && styles.tileLabelActive]} numberOfLines={1}>
                {c.label}
              </Text>
              <View style={[styles.likelyDot, hint && { backgroundColor: colors.greenText }]} />
            </Pressable>
          );
        })}
      </View>

      {isData ? (
        <>
          <Text style={styles.label}>How much data?</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chipRow}>
            {DATA_SIZES.map(mb => (
              <Chip
                key={mb}
                label={sizeLabel(mb)}
                selected={dataMb === mb}
                onPress={() => setDataMb(dataMb === mb ? null : mb)}
                accessibilityLabel={`Bundle size ${sizeLabel(mb)}`}
              />
            ))}
          </ScrollView>
          {perGb ? (
            <Text style={styles.hintLine}>
              That's {formatRand(perGb)} a GB.{perGb > 60 ? ' Monthly or night bundles usually cost less per GB.' : ' A good price.'}
            </Text>
          ) : null}
        </>
      ) : null}

      {regulars.length > 0 ? (
        <>
          <Text style={styles.label}>Your regulars</Text>
          <Text style={styles.hintLine}>One tap logs it.</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.chipRow, { marginTop: space.xs }]}
          >
            {regulars.map(r => {
              const c = categoryFor(r.category);
              return (
                <Chip
                  key={`${r.category}-${r.amount}`}
                  label={`${r.note || r.category} ${formatRand(r.amount)}`}
                  Icon={c.Icon}
                  category={c.key}
                  onPress={() => save(r.category, r.amount, r.note ?? '')}
                  accessibilityLabel={`Log ${r.note || r.category}, ${formatRand(r.amount)}`}
                />
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <View style={styles.noteRow}>
        <NotebookPen size={18} color={colors.textMedium} />
        <TextInput
          style={styles.noteInput}
          placeholder="Note, like Checkers or taxi to campus"
          placeholderTextColor={colors.muted}
          value={note}
          onChangeText={setNote}
          returnKeyType="done"
          accessibilityLabel="Note, optional"
          maxLength={60}
        />
      </View>

      <Text style={styles.label}>Something else?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Button label="Scan a slip" icon={ScanLine} variant="secondary" size="sm" onPress={onScan} />
        <Button label="Money in" icon={HandCoins} variant="secondary" size="sm" onPress={onIncome} />
        <Button label="Pay someone back" icon={Users} variant="secondary" size="sm" onPress={() => onGo('/money')} />
        <Button label="Plan or save" icon={PiggyBank} variant="secondary" size="sm" onPress={() => onGo('/tasks')} />
      </ScrollView>
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    labelFirst: { ...t.h3, color: colors.textDark, marginBottom: space.xs },
    label: { ...t.h3, color: colors.textDark, marginTop: space.md, marginBottom: space.xs },
    likelyDot: { width: 5, height: 5, borderRadius: 3, marginTop: -2 },
    errorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    chipRow: { gap: space.xs, paddingRight: space.md },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
    tile: { width: '25%', alignItems: 'center', gap: 6, paddingVertical: 2 },
    pressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
    tileLabel: { ...t.caption, color: colors.textMedium },
    tileLabelActive: { fontFamily: fonts.bold, color: colors.textDark },
    amountBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: space.md,
      minHeight: 72,
    },
    amountPrefix: { ...amountFont, fontSize: 28, color: colors.textMedium, marginRight: 4 },
    amountInput: { ...amountFont, flex: 1, minWidth: 0, fontSize: 28, color: colors.textDark, paddingVertical: space.xs },
    hintLine: { ...t.caption, color: colors.textMedium, marginTop: 4 },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.xs,
      marginTop: space.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    noteInput: { ...t.body, flex: 1, minWidth: 0, color: colors.textDark, paddingVertical: space.sm },
    error: { ...t.label, color: colors.danger, flex: 1 },
  });
}
