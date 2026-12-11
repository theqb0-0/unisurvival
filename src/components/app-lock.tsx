import * as LocalAuthentication from 'expo-local-authentication';
import { Lock } from 'lucide-react-native';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { getAppLock } from '../lib/prefs';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { space, type as t } from '../theme/tokens';
import { Button, LogoMark } from './ui';

/** Lock again after the app has been in the background this long. */
const RELOCK_MS = 60 * 1000;

/** Can this phone lock the app (fingerprint, face or the phone's own PIN)? */
export async function canLock(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return hasHardware || level !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

export async function unlock(): Promise<{ ok: boolean; message: string | null }> {
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Outlast',
      cancelLabel: 'Not now',
      disableDeviceFallback: false,
    });
    if (res.success) return { ok: true, message: null };
    return { ok: false, message: res.error === 'user_cancel' || res.error === 'system_cancel' ? null : "That didn't work. Try again." };
  } catch {
    return { ok: false, message: "Couldn't open the lock. Try again." };
  }
}

/**
 * App lock (opt-in in Me). Covers the app until the person unlocks with fingerprint, face or phone PIN.
 * Locks on open and after a minute in the background.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [locked, setLocked] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const backgroundAt = useRef<number | null>(null);

  const tryUnlock = useCallback(async () => {
    const r = await unlock();
    if (r.ok) {
      setLocked(false);
      setMessage(null);
    } else setMessage(r.message);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    getAppLock().then(on => {
      if (on) {
        setLocked(true);
        tryUnlock();
      }
    });
    const sub = AppState.addEventListener('change', async state => {
      if (state === 'background') backgroundAt.current = Date.now();
      if (state === 'active' && backgroundAt.current && Date.now() - backgroundAt.current > RELOCK_MS && (await getAppLock())) {
        setLocked(true);
        tryUnlock();
      }
    });
    return () => sub.remove();
  }, [tryUnlock]);

  return (
    <>
      {children}
      {locked ? (
        <View style={styles.cover} accessibilityViewIsModal>
          <LogoMark size={56} />
          <View style={styles.row}>
            <Lock size={18} color={colors.heroText} />
            <Text style={styles.title}>Outlast is locked</Text>
          </View>
          {message ? <Text style={styles.body}>{message}</Text> : null}
          <Button label="Unlock" variant="lime" onPress={tryUnlock} style={{ marginTop: space.lg, minWidth: 200 }} />
        </View>
      ) : null}
    </>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    cover: {
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: colors.deep,
      alignItems: 'center',
      justifyContent: 'center',
      padding: space.lg,
      zIndex: 1000,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.lg },
    title: { ...t.h2, color: colors.heroText },
    body: { ...t.body, color: colors.heroMuted, marginTop: space.xs, textAlign: 'center' },
  });
}
