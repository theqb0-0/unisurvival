import { Camera, ChevronDown, ChevronUp, Image as ImageIcon, TriangleAlert } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES } from '../lib/categories';
import { parseLocal } from '../lib/cycle';
import { DEV_MOCK } from '../lib/dev';
import { formatRand, formatShortDate, parseRand } from '../lib/format';
import { getDataSaver } from '../lib/prefs';
import { categoryForStore, ParsedReceipt, pickReceipt, readReceipt } from '../lib/receipt';
import { supabase } from '../lib/supabase';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { space, type as t } from '../theme/tokens';
import { Button, Chip, Field, Sheet } from './ui';

type Step = 'pick' | 'confirm' | 'reading' | 'review' | 'error';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSaved: (label: string) => void;
  /** Open the normal Log sheet instead (manual entry). */
  onManual: () => void;
};

/** Photo of a till slip becomes one expense the person checks and saves. */
export function ReceiptScanSheet({ visible, onClose, onSaved, onManual }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [step, setStep] = useState<Step>('pick');
  const [message, setMessage] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ParsedReceipt | null>(null);
  const [store, setStore] = useState('');
  const [total, setTotal] = useState('');
  const [category, setCategory] = useState('Food');
  const [showItems, setShowItems] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState<{ base64: string; mimeType: string } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setStep('pick');
    setMessage(null);
    setReceipt(null);
    setShowItems(false);
  }, [visible]);

  const scan = async (source: 'camera' | 'gallery') => {
    setMessage(null);
    const picked = await pickReceipt(source);
    if (!picked.ok) {
      if (picked.message) setMessage(picked.message);
      return;
    }
    // Data saver: say how much data the upload costs and ask first.
    if (await getDataSaver()) {
      setPhoto({ base64: picked.base64, mimeType: picked.mimeType });
      setStep('confirm');
      return;
    }
    send(picked.base64, picked.mimeType);
  };

  const send = async (base64: string, mimeType: string) => {
    setStep('reading');
    const { receipt: r, error } = await readReceipt(base64, mimeType);
    if (!r) {
      setMessage(error);
      setStep('error');
      return;
    }
    setReceipt(r);
    setStore(r.store);
    setTotal(String(r.total));
    setCategory(categoryForStore(r.store) === 'Other' ? 'Food' : categoryForStore(r.store));
    setStep('review');
  };

  const save = async () => {
    const value = parseRand(total);
    if (!Number.isFinite(value) || value <= 0) return setMessage('Check the total: it needs to be more than R0.');
    setSaving(true);
    setMessage(null);
    const day = parseLocal(receipt?.date ?? '') ?? new Date();
    const date = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12).toISOString();
    const label = `${formatRand(value, { cents: !Number.isInteger(value) })} to ${category}`;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      if (DEV_MOCK) return onSaved(label);
      return setMessage('Sign in to save spending.');
    }
    const { error } = await supabase.from('transactions').insert({
      user_id: user.id,
      amount: value,
      category,
      note: store.trim() || null,
      type: 'expense',
      date,
    });
    setSaving(false);
    if (error) return setMessage(`Couldn't save that. ${error.message}`);
    onSaved(label);
  };

  const value = parseRand(total);
  const footer =
    step === 'review' ? (
      <View style={{ gap: space.xs }}>
        <Button
          label={Number.isFinite(value) && value > 0 ? `Save ${formatRand(value, { cents: !Number.isInteger(value) })} to ${category}` : 'Check the total'}
          block
          loading={saving}
          disabled={!(Number.isFinite(value) && value > 0)}
          onPress={save}
        />
        <Button label="Discard" variant="ghost" block onPress={onClose} />
      </View>
    ) : step === 'confirm' && photo ? (
      <View style={{ gap: space.xs }}>
        <Button label="Send it" block onPress={() => send(photo.base64, photo.mimeType)} />
        <Button label="Enter it by hand instead" variant="ghost" block onPress={onManual} />
      </View>
    ) : step === 'error' ? (
      <View style={{ gap: space.xs }}>
        <Button label="Try another photo" block onPress={() => setStep('pick')} />
        <Button label="Enter it by hand" variant="ghost" block onPress={onManual} />
      </View>
    ) : null;

  return (
    <Sheet visible={visible} onClose={onClose} title={step === 'review' ? 'Check and save' : 'Scan a receipt'} footer={footer}>
      {step === 'pick' ? (
        <>
          <Text style={styles.body}>Take a photo of the whole till slip, flat and in good light.</Text>
          <View style={styles.choices}>
            <Choice Icon={Camera} label="Take a photo" onPress={() => scan('camera')} styles={styles} colors={colors} />
            <Choice Icon={ImageIcon} label="From gallery" onPress={() => scan('gallery')} styles={styles} colors={colors} />
          </View>
          {message ? <Text style={styles.error}>{message}</Text> : null}
          <Text style={styles.fine}>
            Google's Gemini reads the photo to fill in the amount. Outlast doesn't keep the photo, only the expense you save.
          </Text>
        </>
      ) : null}

      {step === 'confirm' && photo ? (
        <Text style={styles.body}>
          Data saver is on. Reading this slip sends about {Math.max(1, Math.round((photo.base64.length * 0.75) / 1024))}KB of data. Send it?
        </Text>
      ) : null}

      {step === 'reading' ? (
        <View style={styles.reading}>
          <ActivityIndicator color={colors.green} size="large" />
          <Text style={styles.body}>Reading your slip...</Text>
        </View>
      ) : null}

      {step === 'error' ? (
        <View style={styles.reading}>
          <TriangleAlert size={32} color={colors.statusTight} />
          <Text style={[styles.body, { textAlign: 'center' }]}>{message}</Text>
        </View>
      ) : null}

      {step === 'review' && receipt ? (
        <>
          {receipt.needsReview ? (
            <View style={styles.note}>
              <TriangleAlert size={16} color={colors.textDark} />
              <Text style={styles.noteText}>Check the total, the slip was hard to read.</Text>
            </View>
          ) : null}
          <Field label="Total" money value={total} onChangeText={setTotal} maxLength={10} />
          <Field label="Store" value={store} onChangeText={setStore} maxLength={60} hint={`Dated ${formatShortDate(receipt.date)}`} />
          <Text style={styles.label}>Category</Text>
          <View style={styles.chips}>
            {CATEGORIES.map(c => (
              <Chip key={c.key} label={c.label} Icon={c.Icon} category={c.key} role="radio" selected={category === c.label} onPress={() => setCategory(c.label)} />
            ))}
          </View>
          {receipt.items.length > 0 ? (
            <>
              <Pressable onPress={() => setShowItems(s => !s)} style={styles.itemsHead} accessibilityRole="button">
                <Text style={styles.label}>{receipt.items.length} items on the slip</Text>
                {showItems ? <ChevronUp size={18} color={colors.textMedium} /> : <ChevronDown size={18} color={colors.textMedium} />}
              </Pressable>
              {showItems
                ? receipt.items.map((it, i) => (
                    <View key={i} style={styles.itemRow}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {it.qty && it.qty > 1 ? `${it.qty} x ` : ''}
                        {it.name}
                      </Text>
                      {it.price != null ? <Text style={styles.itemPrice}>{formatRand(it.price * (it.qty ?? 1), { cents: true })}</Text> : null}
                    </View>
                  ))
                : null}
            </>
          ) : null}
          {message ? <Text style={styles.error}>{message}</Text> : null}
        </>
      ) : null}
    </Sheet>
  );
}

function Choice({
  Icon,
  label,
  onPress,
  styles,
  colors,
}: {
  Icon: typeof Camera;
  label: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  colors: ThemeColors;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.choice, pressed && { opacity: 0.85 }]}>
      <Icon size={28} color={colors.greenText} />
      <Text style={styles.choiceLabel}>{label}</Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    body: { ...t.body, color: colors.textMedium },
    fine: { ...t.caption, color: colors.textMedium, marginTop: space.md },
    error: { ...t.caption, color: colors.danger, marginTop: space.sm },
    choices: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
    choice: {
      flex: 1,
      alignItems: 'center',
      gap: space.xs,
      paddingVertical: space.lg,
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    choiceLabel: { ...t.bodyStrong, color: colors.textDark },
    reading: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
    note: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.xs,
      backgroundColor: colors.statusTightSoft,
      borderRadius: 12,
      padding: space.sm,
    },
    noteText: { ...t.label, color: colors.textDark, flex: 1 },
    label: { ...t.label, color: colors.textDark, marginTop: space.sm, marginBottom: 6 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    itemsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginTop: space.xs },
    itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
    itemName: { ...t.body, color: colors.textDark, flex: 1, marginRight: space.sm },
    itemPrice: { ...t.body, color: colors.textMedium },
  });
}
