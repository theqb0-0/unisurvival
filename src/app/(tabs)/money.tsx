import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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

const mockDebts = [
  { id: '1', name: 'Nandi', detail: 'Borrowed for groceries · 8 days ago', amount: 150, direction: 'i_owe', settled: false },
  { id: '2', name: 'Payflex', detail: 'Woolworths order · Due 15 Dec', amount: 200, direction: 'i_owe', settled: false },
  { id: '3', name: 'Thabo', detail: 'Covered his lunch · 3 days ago', amount: 80, direction: 'owed_to_me', settled: false },
];

type Styles = ReturnType<typeof createStyles>;

function Avatar({
  name,
  isStore,
  styles,
  colors,
}: {
  name: string;
  isStore?: boolean;
  styles: Styles;
  colors: ThemeColors;
}) {
  return (
    <View style={[styles.avatar, isStore && styles.avatarStore]}>
      {isStore
        ? <Ionicons name="storefront-outline" size={14} color={colors.grey} />
        : <Text style={styles.avatarText}>{name[0]?.toUpperCase()}</Text>
      }
    </View>
  );
}

export default function DebtsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [debts, setDebts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDetail, setNewDetail] = useState('');
  const [newDirection, setNewDirection] = useState<'i_owe' | 'owed_to_me'>('i_owe');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadDebts = async () => {
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setDebts(DEV_MOCK ? mockDebts : []);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('debts')
      .select('*')
      .eq('user_id', user.id)
      .eq('settled', false)
      .order('created_at', { ascending: false });

    if (error) setToast("Couldn't load your debts. Check your connection.");
    setDebts(data || []);
    setLoading(false);
  };

  useFocusEffect(useCallback(() => { loadDebts(); }, []));

  const iOwe = debts.filter(d => d.direction === 'i_owe');
  const owedToMe = debts.filter(d => d.direction === 'owed_to_me');
  const totalIOwe = iOwe.reduce((sum, d) => sum + d.amount, 0);
  const totalOwed = owedToMe.reduce((sum, d) => sum + d.amount, 0);
  const net = totalOwed - totalIOwe;

  const handleSettle = async (debt: any) => {
    Alert.alert(
      'Settle up',
      `Mark ${formatRand(debt.amount)} with ${debt.name} as settled?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, settled',
          onPress: async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
              setDebts(prev => prev.filter(d => d.id !== debt.id));
              return;
            }
            const { error } = await supabase
              .from('debts')
              .update({ settled: true })
              .eq('id', debt.id);
            if (error) {
              setToast(`Couldn't settle that. ${error.message}`);
              return;
            }
            setToast(`Settled with ${debt.name}.`);
            loadDebts();
          },
        },
      ]
    );
  };

  const handleAddDebt = async () => {
    const amountValue = parseFloat(newAmount.replace(',', '.'));
    if (!newName.trim()) {
      setFormError('Add a name.');
      return;
    }
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setFormError('Add an amount above R0.');
      return;
    }
    setFormError(null);

    setSaving(true);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      const mock = {
        id: Date.now().toString(),
        name: newName,
        amount: amountValue,
        direction: newDirection,
        detail: newDetail || 'Just added',
        settled: false,
      };
      setDebts(prev => [...prev, mock]);
      resetModal();
      return;
    }

    const { error } = await supabase.from('debts').insert({
      user_id: user.id,
      name: newName.trim(),
      amount: amountValue,
      direction: newDirection,
      detail: newDetail.trim() || null,
      settled: false,
    });

    setSaving(false);
    if (error) {
      setFormError(`Couldn't save. ${error.message}`);
      return;
    }
    resetModal();
    loadDebts();
  };

  const resetModal = () => {
    setNewName('');
    setNewAmount('');
    setNewDetail('');
    setNewDirection('i_owe');
    setFormError(null);
    setSaving(false);
    setModalVisible(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator style={{ flex: 1 }} color={colors.green} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">Money</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Add a debt"
        >
          <Ionicons name="add" size={18} color={colors.greenText} />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryLabel}>I owe</Text>
              <Text style={[styles.summaryAmount, { color: colors.grey }]}>
                {formatRand(totalIOwe)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.summaryLabel}>Owed to me</Text>
              <Text style={[styles.summaryAmount, { color: colors.greenText }]}>
                {formatRand(totalOwed)}
              </Text>
            </View>
          </View>
          <View style={styles.summaryNet}>
            <Text style={styles.summaryNetLabel}>Net position</Text>
            <Text style={styles.summaryNetValue}>
              {net >= 0
                ? `${formatRand(net)} in your favour`
                : `${formatRand(Math.abs(net))} more owed than owing to you`
              }
            </Text>
          </View>
        </View>

        {iOwe.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>I owe</Text>
            {iOwe.map((debt, i) => (
              <View
                key={debt.id}
                style={[
                  styles.debtRow,
                  i === iOwe.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <Avatar name={debt.name} styles={styles} colors={colors} />
                <View style={styles.debtInfo}>
                  <Text style={styles.debtName}>{debt.name}</Text>
                  <Text style={styles.debtDetail}>{debt.detail}</Text>
                </View>
                <View style={styles.debtRight}>
                  <Text style={[styles.debtAmount, { color: colors.textDark }]}>
                    {formatRand(debt.amount)}
                  </Text>
                  <TouchableOpacity
                    style={styles.settleBtn}
                    onPress={() => handleSettle(debt)}
                    accessibilityRole="button"
                    accessibilityLabel={`Settle ${formatRand(debt.amount)} with ${debt.name}`}
                  >
                    <Text style={styles.settleBtnText}>Settle up</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {owedToMe.length > 0 && (
          <View style={[styles.section, { marginBottom: 32 }]}>
            <Text style={styles.sectionTitle}>Owed to me</Text>
            {owedToMe.map((debt, i) => (
              <View
                key={debt.id}
                style={[
                  styles.debtRow,
                  i === owedToMe.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <Avatar name={debt.name} styles={styles} colors={colors} />
                <View style={styles.debtInfo}>
                  <Text style={styles.debtName}>{debt.name}</Text>
                  <Text style={styles.debtDetail}>{debt.detail}</Text>
                </View>
                <View style={styles.debtRight}>
                  <Text style={[styles.debtAmount, { color: colors.greenText }]}>
                    {formatRand(debt.amount)}
                  </Text>
                  <TouchableOpacity
                    style={styles.settleBtn}
                    onPress={() => handleSettle(debt)}
                    accessibilityRole="button"
                    accessibilityLabel={`Mark ${formatRand(debt.amount)} from ${debt.name} as paid`}
                  >
                    <Text style={styles.settleBtnText}>Mark paid</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {debts.length === 0 && (
          <Text style={styles.emptyText}>
            No active debts. Tap Add to record one.
          </Text>
        )}

      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={resetModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add a debt</Text>
              <TouchableOpacity
                onPress={resetModal}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={24} color={colors.grey} />
              </TouchableOpacity>
            </View>

            <View style={styles.directionRow}>
              <TouchableOpacity
                style={[
                  styles.dirBtn,
                  newDirection === 'i_owe' && styles.dirBtnActive,
                ]}
                onPress={() => setNewDirection('i_owe')}
              >
                <Text style={[
                  styles.dirBtnText,
                  newDirection === 'i_owe' && styles.dirBtnTextActive,
                ]}>I owe someone</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.dirBtn,
                  newDirection === 'owed_to_me' && styles.dirBtnActive,
                ]}
                onPress={() => setNewDirection('owed_to_me')}
              >
                <Text style={[
                  styles.dirBtnText,
                  newDirection === 'owed_to_me' && styles.dirBtnTextActive,
                ]}>Someone owes me</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Name</Text>
            <View style={styles.modalInputRow}>
              <TextInput
                style={styles.modalInput}
                placeholder="Nandi"
                placeholderTextColor={colors.muted}
                value={newName}
                onChangeText={setNewName}
                autoCapitalize="words"
              />
            </View>

            <Text style={styles.modalLabel}>Amount</Text>
            <View style={styles.modalInputRow}>
              <Text style={styles.modalPrefix}>R</Text>
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="150"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                value={newAmount}
                onChangeText={setNewAmount}
              />
            </View>

            <Text style={styles.modalLabel}>What for? (optional)</Text>
            <View style={styles.modalInputRow}>
              <TextInput
                style={styles.modalInput}
                placeholder="Borrowed for groceries"
                placeholderTextColor={colors.muted}
                value={newDetail}
                onChangeText={setNewDetail}
              />
            </View>

            {formError && <Text style={styles.formError} accessibilityLiveRegion="polite">{formError}</Text>}
            <PrimaryButton
              label="Save debt"
              onPress={handleAddDebt}
              loading={saving}
              style={{ marginTop: 24 }}
            />

          </View>
        </View>
      </Modal>

      <Snackbar message={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.canvas },
    header: {
      flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', paddingHorizontal: 16,
      paddingTop: 16, paddingBottom: 8,
    },
    headerTitle: {
      fontSize: 22, fontFamily: 'Roboto_700Bold', color: colors.textDark,
    },
    addBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: colors.card, borderRadius: 16,
      paddingHorizontal: 14, minHeight: 40,
      borderWidth: 1, borderColor: colors.border,
    },
    addBtnText: {
      fontSize: 14, fontFamily: 'Roboto_500Medium', color: colors.greenText,
    },
    summaryCard: {
      backgroundColor: colors.card, borderRadius: 16, padding: 16,
      marginHorizontal: 16, marginTop: 16,
      borderWidth: 1, borderColor: colors.border,
    },
    summaryRow: {
      flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: {
      fontSize: 12, fontFamily: 'Roboto_400Regular',
      color: colors.grey, marginBottom: 4,
    },
    summaryAmount: {
      fontSize: 24, fontFamily: 'Roboto_700Bold', letterSpacing: -0.5,
    },
    summaryDivider: {
      width: 0.5, height: 40, backgroundColor: colors.softGreen,
    },
    summaryNet: {
      flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', marginTop: 12, paddingTop: 12,
      borderTopWidth: 0.5, borderTopColor: colors.softGreen,
    },
    summaryNetLabel: {
      fontSize: 12, fontFamily: 'Roboto_400Regular', color: colors.grey,
    },
    summaryNetValue: {
      fontSize: 13, fontFamily: 'Roboto_500Medium', color: colors.textDark,
    },
    section: { paddingHorizontal: 16, marginTop: 32 },
    sectionTitle: {
      fontSize: 15, fontFamily: 'Roboto_700Bold',
      color: colors.textDark, marginBottom: 16,
    },
    debtRow: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 16, borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    avatar: {
      width: 40, height: 40, borderRadius: 20,
      backgroundColor: colors.softGreen,
      borderWidth: 1, borderColor: colors.border,
      alignItems: 'center', justifyContent: 'center',
    },
    avatarStore: { backgroundColor: colors.hairline },
    avatarText: {
      fontSize: 15, fontFamily: 'Roboto_700Bold', color: colors.greenText,
    },
    debtInfo: { flex: 1 },
    debtName: {
      fontSize: 15, fontFamily: 'Roboto_500Medium', color: colors.textDark,
    },
    debtDetail: {
      fontSize: 12, fontFamily: 'Roboto_400Regular',
      color: colors.grey, marginTop: 2,
    },
    debtRight: { alignItems: 'flex-end', gap: 6 },
    debtAmount: {
      fontSize: 15, fontFamily: 'Roboto_700Bold',
    },
    settleBtn: {
      backgroundColor: colors.softGreen, borderRadius: 18,
      paddingHorizontal: 14, minHeight: 36, justifyContent: 'center',
    },
    settleBtnText: {
      fontSize: 13, fontFamily: 'Roboto_500Medium', color: colors.greenText,
    },
    formError: {
      fontSize: 13, fontFamily: 'Roboto_500Medium', color: colors.textDark,
      marginTop: 16, backgroundColor: colors.softGreen, borderRadius: 10,
      paddingHorizontal: 12, paddingVertical: 8,
    },
    emptyText: {
      fontSize: 13, fontFamily: 'Roboto_400Regular',
      color: colors.muted, textAlign: 'center',
      paddingVertical: 40, paddingHorizontal: 40, lineHeight: 20,
    },
    modalOverlay: {
      flex: 1, backgroundColor: colors.overlay,
      justifyContent: 'flex-end',
    },
    modalSheet: {
      backgroundColor: colors.card, borderTopLeftRadius: 24,
      borderTopRightRadius: 24, padding: 24, paddingBottom: 40,
    },
    modalHeader: {
      flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', marginBottom: 20,
    },
    modalTitle: {
      fontSize: 18, fontFamily: 'Roboto_700Bold', color: colors.textDark,
    },
    directionRow: {
      flexDirection: 'row', gap: 10, marginBottom: 20,
    },
    dirBtn: {
      flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: 12,
      borderWidth: 1, borderColor: colors.border,
      alignItems: 'center',
    },
    dirBtnActive: {
      backgroundColor: colors.softGreen, borderColor: colors.green,
    },
    dirBtnText: {
      fontSize: 14, fontFamily: 'Roboto_400Regular', color: colors.textMedium,
    },
    dirBtnTextActive: {
      color: colors.textDark, fontFamily: 'Roboto_500Medium',
    },
    modalLabel: {
      fontSize: 13, fontFamily: 'Roboto_400Regular',
      color: colors.grey, marginBottom: 4, marginTop: 12,
    },
    modalInputRow: {
      flexDirection: 'row', alignItems: 'center',
      borderBottomWidth: 1.5, borderBottomColor: colors.softGreen,
      paddingBottom: 10, gap: 6,
    },
    modalPrefix: {
      fontSize: 16, fontFamily: 'Roboto_500Medium', color: colors.greenText,
    },
    modalInput: {
      fontSize: 16, flex: 1, paddingVertical: 6, fontFamily: 'Roboto_400Regular', color: colors.textDark,
    },
  });
}
