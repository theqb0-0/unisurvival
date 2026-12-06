import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/primary-button';
import { Snackbar } from '../../components/snackbar';
import { DEV_MOCK } from '../../lib/dev';
import { formatRand } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';

const categories = [
  { label: 'Food', icon: 'basket-outline' },
  { label: 'Transport', icon: 'bus-outline' },
  { label: 'Data', icon: 'wifi-outline' },
  { label: 'Personal', icon: 'shirt-outline' },
  { label: 'Social', icon: 'heart-outline' },
  { label: 'Emergency', icon: 'alert-circle-outline' },
  { label: 'Textbooks', icon: 'book-outline' },
  { label: 'Other', icon: 'ellipsis-horizontal-outline' },
];

const QUICK_AMOUNTS = [10, 20, 50, 100];

type Txn = { category: string; amount: number; note: string | null };
type Regular = { category: string; amount: number; note: string | null; count: number };

/** Keep digits and one dot, at most 2 decimals. */
function cleanAmount(text: string): string {
  let t = text.replace(',', '.').replace(/[^0-9.]/g, '');
  const firstDot = t.indexOf('.');
  if (firstDot !== -1) t = t.slice(0, firstDot + 1) + t.slice(firstDot + 1).replace(/\./g, '');
  const [whole, dec] = t.split('.');
  return dec !== undefined ? `${whole.slice(0, 6)}.${dec.slice(0, 2)}` : whole.slice(0, 6);
}

/** The most repeated category + amount pairs: your regulars. */
function findRegulars(txns: Txn[]): Regular[] {
  const map = new Map<string, Regular>();
  for (const t of txns) {
    const key = `${t.category}|${Math.round(t.amount)}`;
    const hit = map.get(key);
    if (hit) hit.count += 1;
    else map.set(key, { category: t.category, amount: Math.round(t.amount), note: t.note, count: 1 });
  }
  return [...map.values()].filter(r => r.count >= 2).sort((a, b) => b.count - a.count).slice(0, 3);
}

export default function LogScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [amount, setAmount] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [recent, setRecent] = useState<Txn[]>([]);

  const loadRecent = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (DEV_MOCK) {
        setRecent([
          { category: 'Transport', amount: 18, note: 'Taxi' },
          { category: 'Transport', amount: 18, note: 'Taxi' },
          { category: 'Data', amount: 29, note: '1GB bundle' },
          { category: 'Data', amount: 29, note: '1GB bundle' },
          { category: 'Food', amount: 86, note: 'Checkers' },
        ]);
      }
      return;
    }
    const { data, error } = await supabase
      .from('transactions')
      .select('category, amount, note')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .order('date', { ascending: false })
      .limit(40);
    if (error) {
      setToast("Couldn't load your recent spending.");
      return;
    }
    setRecent((data as Txn[]) || []);
  };

  useFocusEffect(useCallback(() => { loadRecent(); }, []));

  const regulars = useMemo(() => findRegulars(recent), [recent]);
  const lastForCategory = useMemo(
    () => (selectedCategory ? recent.find(t => t.category === selectedCategory) : undefined),
    [recent, selectedCategory],
  );

  const value = parseFloat(amount);
  const hasAmount = Number.isFinite(value) && value > 0;
  const ready = hasAmount && !!selectedCategory;

  const buttonLabel = !selectedCategory
    ? 'Pick a category'
    : !hasAmount
      ? 'Enter an amount'
      : `Log ${formatRand(value, { cents: !Number.isInteger(value) })} to ${selectedCategory}`;

  const pickCategory = (label: string) => {
    setSelectedCategory(label);
    if (!hasAmount) setTimeout(() => amountRef.current?.focus(), 50);
  };

  const useRegular = (r: Regular) => {
    setSelectedCategory(r.category);
    setAmount(String(r.amount));
    if (r.note) setNote(r.note);
  };

  const reset = () => {
    setAmount('');
    setSelectedCategory(null);
    setNote('');
  };

  const handleLog = async () => {
    if (!ready || !selectedCategory) return;
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    const label = `${formatRand(value, { cents: !Number.isInteger(value) })} to ${selectedCategory}`;

    if (!user) {
      setLoading(false);
      if (!DEV_MOCK) {
        setToast('Sign in to save expenses.');
        return;
      }
      setToast(`Logged ${label}.`);
      reset();
      return;
    }

    const { error } = await supabase.from('transactions').insert({
      user_id: user.id,
      amount: value,
      category: selectedCategory,
      note: note.trim() || null,
      type: 'expense',
      date: new Date().toISOString(),
    });

    setLoading(false);
    if (error) {
      setToast(`Couldn't save that. ${error.message}`);
      return;
    }
    setToast(`Logged ${label}.`);
    setRecent(prev => [{ category: selectedCategory, amount: value, note: note.trim() || null }, ...prev]);
    reset();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">Log expense</Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          {regulars.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Your regulars</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {regulars.map(r => (
                  <Pressable
                    key={`${r.category}-${r.amount}`}
                    style={({ pressed }) => [styles.regular, pressed && styles.pressed]}
                    onPress={() => useRegular(r)}
                    accessibilityRole="button"
                    accessibilityLabel={`Fill in ${r.note || r.category}, ${formatRand(r.amount)}`}
                  >
                    <Ionicons
                      name={(categories.find(c => c.label === r.category)?.icon || 'repeat-outline') as any}
                      size={16}
                      color={colors.greenText}
                    />
                    <Text style={styles.regularText}>
                      {r.note || r.category} {formatRand(r.amount)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>What was it for?</Text>
            <View style={styles.categoryGrid} accessibilityRole="radiogroup">
              {categories.map((cat) => {
                const active = selectedCategory === cat.label;
                return (
                  <View key={cat.label} style={styles.categoryCell}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.categoryBtn,
                      active && styles.categoryBtnActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => pickCategory(cat.label)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={cat.label}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={24}
                      color={active ? colors.greenText : colors.textMedium}
                    />
                    <Text style={[styles.categoryLabel, active && styles.categoryLabelActive]}>
                      {cat.label}
                    </Text>
                  </Pressable>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>How much?</Text>
            <Pressable style={styles.amountCard} onPress={() => amountRef.current?.focus()}>
              <Text style={styles.amountPrefix}>R</Text>
              <TextInput
                ref={amountRef}
                style={styles.amountInput}
                value={amount}
                onChangeText={(t) => setAmount(cleanAmount(t))}
                placeholder="0"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                returnKeyType="done"
                accessibilityLabel="Amount in rand"
                maxLength={9}
              />
            </Pressable>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {lastForCategory && (
                <Pressable
                  style={({ pressed }) => [styles.quick, styles.quickLast, pressed && styles.pressed]}
                  onPress={() => setAmount(String(lastForCategory.amount))}
                  accessibilityRole="button"
                  accessibilityLabel={`Use your last ${selectedCategory} amount, ${formatRand(lastForCategory.amount)}`}
                >
                  <Text style={styles.quickText}>Last {formatRand(lastForCategory.amount)}</Text>
                </Pressable>
              )}
              {QUICK_AMOUNTS.map(q => (
                <Pressable
                  key={q}
                  style={({ pressed }) => [styles.quick, pressed && styles.pressed]}
                  onPress={() => setAmount(String(q))}
                  accessibilityRole="button"
                  accessibilityLabel={`Set amount to ${formatRand(q)}`}
                >
                  <Text style={styles.quickText}>{formatRand(q)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.section}>
            <View style={styles.noteRow}>
              <Ionicons name="create-outline" size={18} color={colors.textMedium} />
              <TextInput
                style={styles.noteInput}
                placeholder="Add a note, like Checkers or taxi to campus"
                placeholderTextColor={colors.muted}
                value={note}
                onChangeText={setNote}
                returnKeyType="done"
                accessibilityLabel="Note, optional"
                maxLength={60}
              />
            </View>
            <View style={styles.dateRow}>
              <Ionicons name="calendar-outline" size={18} color={colors.textMedium} />
              <Text style={styles.dateLabel}>Today</Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.ctaWrap}>
          <PrimaryButton
            label={buttonLabel}
            onPress={handleLog}
            disabled={!ready}
            loading={loading}
          />
        </View>
      </KeyboardAvoidingView>

      <Snackbar message={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.canvas },
    header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
    headerTitle: { fontSize: 22, fontFamily: 'Roboto_700Bold', color: colors.textDark },
    section: { paddingHorizontal: 16, marginTop: 24 },
    sectionTitle: {
      fontSize: 15,
      fontFamily: 'Roboto_700Bold',
      color: colors.textDark,
      marginBottom: 12,
    },
    pressed: { opacity: 0.7 },
    chipRow: { gap: 8, paddingRight: 16 },
    regular: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    regularText: { fontSize: 14, fontFamily: 'Roboto_500Medium', color: colors.textDark },
    categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
    categoryCell: { width: '25%', padding: 4 },
    categoryBtn: {
      alignItems: 'center',
      gap: 6,
      paddingVertical: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    categoryBtnActive: {
      backgroundColor: colors.softGreen,
      borderColor: colors.green,
    },
    categoryLabel: {
      fontSize: 12,
      fontFamily: 'Roboto_400Regular',
      color: colors.textMedium,
    },
    categoryLabelActive: {
      color: colors.textDark,
      fontFamily: 'Roboto_500Medium',
    },
    amountCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 20,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
    },
    amountPrefix: { fontSize: 28, fontFamily: 'Roboto_300Light', color: colors.textMedium },
    amountInput: {
      flex: 1,
      fontSize: 40,
      fontFamily: 'Roboto_700Bold',
      color: colors.textDark,
      paddingVertical: 8,
      letterSpacing: -1,
    },
    quick: {
      minHeight: 40,
      minWidth: 64,
      paddingHorizontal: 14,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    quickLast: { backgroundColor: colors.softGreen, borderColor: colors.softGreen },
    quickText: { fontSize: 14, fontFamily: 'Roboto_500Medium', color: colors.textDark },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 52,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    noteInput: {
      flex: 1,
      fontSize: 15,
      fontFamily: 'Roboto_400Regular',
      color: colors.textDark,
      paddingVertical: 12,
    },
    dateRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
    dateLabel: { fontSize: 15, fontFamily: 'Roboto_400Regular', color: colors.textDark },
    ctaWrap: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
      backgroundColor: colors.canvas,
    },
  });
}
