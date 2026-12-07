import { ExternalLink } from 'lucide-react-native';
import { useMemo } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import type { Deal } from '../../lib/deals';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';
import { Button } from './button';
import { Card } from './card';
import { Pill } from './chip';

/** A partner deal. Always labelled Partner so it never passes for Outlast's own advice. */
export function DealCard({ deal, onError }: { deal: Deal; onError?: (message: string) => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const open = async () => {
    if (!deal.url) return;
    try {
      await Linking.openURL(deal.url);
    } catch {
      onError?.("Couldn't open that link.");
    }
  };
  return (
    <Card>
      <View style={styles.head}>
        <Pill label="Partner" tone="neutral" />
        <Text style={styles.partner} numberOfLines={1}>
          {deal.partner}
        </Text>
      </View>
      <Text style={styles.title}>{deal.title}</Text>
      {deal.body ? <Text style={styles.body}>{deal.body}</Text> : null}
      {deal.url ? (
        <Button label="See the deal" icon={ExternalLink} size="sm" variant="secondary" style={{ marginTop: space.sm }} onPress={open} />
      ) : null}
    </Card>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    partner: { ...t.caption, color: colors.textMedium, flexShrink: 1 },
    title: { ...t.bodyStrong, color: colors.textDark, marginTop: space.xs },
    body: { ...t.body, color: colors.textMedium, marginTop: 2 },
  });
}
