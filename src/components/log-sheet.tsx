import { HandCoins, NotebookPen, Repeat, ScanLine } from 'lucide-react-native';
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
  /** Goes up by one after every saved expense. Screens reload when it changes. */
  version: number;
};

const LogSheetContext = createContext<LogSheetValue | undefined>(undefined);

const DATA_SIZES = [500, 1024, 2048, 5120, 10240];
const sizeLabel = (mb: number) => (mb >= 1024 ? `${Math.round(mb / 1024)}GB` : `${mb}MB`);

export function useLogSheet() {
  const ctx = useContext(LogSheetContext);
  if (!ctx) throw new Error('useLogSheet must be called inside LogSheetProvider');
  return ctx;
}

/** Holds the one Log sheet for the whole app. Wrap the app in this, inside ThemeProvider. */
export function LogSheetProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [initial, setInitial] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [income, setIncome] = useState(false);

  const openLog = useCallback((opts?: OpenOptions) => {
    setInitial(opts?.category);
    setOpenCount(n => n + 1);
    setVisible(true);
  }, []);

  const openScan = useCallback(() => setScanning(true), []);
  const openIncome = useCallback(() => setIncome(true), []);

  /** Close one sheet, then open the other once it has slid away. */
  const swap = (close: () => void, open: () => void) => {
    close();
    setTimeout(open, 320);
  };

  const saved = (label: string) => {
    setVersion(v => v + 1);
    setToast(`Logged ${label}.`);
  };

  const value = useMemo(() => ({ openLog, openScan, openIncome, version }), [openLog, openScan, openIncome, version]);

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
        onSaved={label => {
          setVisible(false);
          saved(label);
        }}
      />
      <ReceiptScanSheet
        visible={scanning}
        onClose={() => setScanning(false)}
        onManual={() => swap(() => setScanning(false), () => openLog({ category: 'Food' }))}
        onSaved={label => {
          setScanning(false);
          saved(label);
        }}
      />
      <IncomeSheet
        visible={income}
        onClose={() => setIncome(false)}
        onSaved={label => {
          setIncome(false);
          setVersion(v => v + 1);
          setToast(`Added ${label}.`);
        }}
      />
      <Snackbar message={toast} onDismiss={() => setToast(null)} bottom={110} />
    </LogSheetContext.Provider>
  );
}

const QUICK_AMOUNTS = [10, 20, 50, 100];

type Txn = { category: string; amount: number; note: string | null };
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

type BodyProps = {
  visible: boolean;
  initialCategory?: string;
  onClose: () => void;
  onScan: () => void;
  onIncome: () => void;
  onSaved: (label: string) => void;
};

function LogSheetBody({ visible, initialCategory, onClose, onScan, onIncome, onSaved }: BodyProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string | null>(initialCategory ?? null);
  const [note, setNote] = useState('');
  const [dataMb, setDataMb] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<Txn[]>([]);

  useEffect(() => {
    if (!visible) return;
    setDataMb(null);
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (DEV_MOCK && !cancelled)
          setRecent([
            { category: 'Transport', amount: 18, note: 'Taxi' },
            { category: 'Transport', amount: 18, note: 'Taxi' },
            { category: 'Data', amount: 29, note: '1GB bundle' },
            { category: 'Data', amount: 29, note: '1GB bundle' },
            { category: 'Food', amount: 86, note: 'Checkers' },
          ]);
        return;
      }
      const { data, error: err } = await supabase
        .from('transactions')
        .select('category, amount, note')
        .eq('user_id', user.id)
        .eq('type', 'expense')
        .order('date', { ascending: false })
        .limit(40);
      if (cancelled) return;
      if (err) setError(`Couldn't load your regulars. ${err.message}`);
      else setRecent((data as Txn[]) || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const regulars = useMemo(() => findRegulars(recent), [recent]);
  const last = useMemo(() => (category ? recent.find(x => x.category === category) : undefined), [recent, category]);

  const value = parseFloat(amount);
  const hasAmount = Number.isFinite(value) && value > 0;
  const ready = hasAmount && !!category;
  const money = hasAmount ? formatRand(value, { cents: !Number.isInteger(value) }) : '';
  const buttonLabel = !category ? 'Pick a category' : !hasAmount ? 'Enter an amount' : `Log ${money} to ${category}`;

  const isData = category === 'Data';
  const perGb = isData && dataMb && hasAmount ? Math.round((value / dataMb) * 1024) : null;

  const pick = (label: string) => {
    setCategory(label);
    setError(null);
    if (!hasAmount) setTimeout(() => amountRef.current?.focus(), 60);
  };

  const applyRegular = (r: Regular) => {
    setCategory(r.category);
    setAmount(String(r.amount));
    if (r.note) setNote(r.note);
  };

  const save = async () => {
    if (!ready || !category) return;
    setSaving(true);
    setError(null);
    const label = `${money} to ${category}`;
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      if (!DEV_MOCK) {
        setError('Sign in to save spending.');
        return;
      }
      onSaved(label);
      return;
    }

    const row: Record<string, unknown> = {
      user_id: user.id,
      amount: value,
      category,
      note: note.trim() || (isData && dataMb ? sizeLabel(dataMb) : null),
      type: 'expense',
      date: new Date().toISOString(),
    };
    let { error: err } = await supabase.from('transactions').insert(isData && dataMb ? { ...row, data_mb: dataMb } : row);
    // Older databases have no data_mb column; save the spend anyway.
    if (err && isData && dataMb && isMissingTable(err)) ({ error: err } = await supabase.from('transactions').insert(row));
    setSaving(false);
    if (err) {
      setError(`Couldn't save that. ${err.message}`);
      return;
    }
    onSaved(label);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Log spending"
      footer={
        <View style={{ gap: space.xs }}>
          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Button label={buttonLabel} block onPress={save} disabled={!ready} loading={saving} />
        </View>
      }
    >
      <View style={styles.topRow}>
        <Button label="Scan a slip" icon={ScanLine} variant="secondary" size="md" onPress={onScan} style={{ flex: 1 }} />
        <Button label="Money in" icon={HandCoins} variant="secondary" size="md" onPress={onIncome} style={{ flex: 1 }} />
      </View>
      {regulars.length > 0 ? (
        <>
          <Text style={styles.label}>Your regulars</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipRow}
          >
            {regulars.map(r => {
              const c = categoryFor(r.category);
              return (
                <Chip
                  key={`${r.category}-${r.amount}`}
                  label={`${r.note || r.category} ${formatRand(r.amount)}`}
                  Icon={c.Icon}
                  category={c.key}
                  onPress={() => applyRegular(r)}
                  accessibilityLabel={`Fill in ${r.note || r.category}, ${formatRand(r.amount)}`}
                />
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <Text style={styles.label}>What was it for?</Text>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {CATEGORIES.map(c => {
          const active = category === c.label;
          return (
            <Pressable
              key={c.key}
              onPress={() => pick(c.label)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={c.label}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            >
              <IconTile Icon={c.Icon} tone="lime" fill={active ? 'solid' : 'soft'} size={46} />
              <Text style={[styles.tileLabel, active && styles.tileLabelActive]} numberOfLines={1}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>How much?</Text>
      <Pressable style={styles.amountBox} onPress={() => amountRef.current?.focus()}>
        <Text style={styles.amountPrefix}>R</Text>
        <TextInput
          ref={amountRef}
          style={styles.amountInput}
          value={amount}
          onChangeText={x => setAmount(cleanAmount(x))}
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
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    topRow: { flexDirection: 'row', gap: space.sm },
    label: { ...t.h3, color: colors.textDark, marginTop: space.md, marginBottom: space.xs },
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
    error: { ...t.label, color: colors.danger },
  });
}
