import { X } from 'lucide-react-native';
import { ComponentRef, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { radius, space, type as t } from '../../theme/tokens';
import { IconButton } from './header';

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Sticky area at the bottom, e.g. the main button. */
  footer?: ReactNode;
};

/** Bottom sheet. Slides up over a dimmed screen. Tap outside, the X or Android back to close. */
export function Sheet({ visible, onClose, title, children, footer }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  // Lift the sheet above the keyboard on both platforms, so the field you type in stays in view.
  const [keyboard, setKeyboard] = useState(0);
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const footerH = useRef(0);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', e =>
    {
      const kb = e.endCoordinates.height;
      setKeyboard(kb);
      // Once the sheet has lifted, scroll the field being typed in above the keyboard and the footer.
      setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput() as unknown as {
          measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
        } | null;
        input?.measureInWindow?.((_x, y, _w, h) => {
          const visibleBottom = windowHeight - kb - footerH.current - 16;
          const overflow = y + h - visibleBottom;
          if (overflow > 0) scrollRef.current?.scrollTo({ y: scrollY.current + overflow, animated: true });
        });
      }, 120);
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: visible ? 260 : 200,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, anim]);

  if (!mounted) return null;

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [480, 0] });

  return (
    <Modal transparent visible={mounted} animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.fill, { paddingBottom: keyboard }]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, { opacity: anim }]}>
          <Pressable style={styles.fill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[
            styles.panel,
            {
              paddingBottom: keyboard ? space.sm : insets.bottom + space.md,
              maxHeight: windowHeight - keyboard - insets.top - 16,
              transform: [{ translateY }],
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />
          {title ? (
            <View style={styles.head}>
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              <IconButton Icon={X} label="Close" onPress={onClose} variant="plain" />
            </View>
          ) : null}
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
            bounces={false}
            scrollEventThrottle={16}
            onScroll={e => {
              scrollY.current = e.nativeEvent.contentOffset.y;
            }}
          >
            {children}
          </ScrollView>
          {footer ? (
            <View style={styles.footer} onLayout={e => (footerH.current = e.nativeEvent.layout.height)}>
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    fill: { flex: 1, justifyContent: 'flex-end' },
    overlay: { backgroundColor: colors.overlay },
    panel: {
      backgroundColor: colors.canvas,
      borderTopLeftRadius: radius.xl + 4,
      borderTopRightRadius: radius.xl + 4,
      paddingTop: space.xs,
    },
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.inputLine,
      marginBottom: space.xs,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingLeft: space.md + 4,
      paddingRight: space.xs,
    },
    title: { ...t.h2, color: colors.textDark },
    body: { paddingHorizontal: space.md + 4, paddingTop: space.xs, paddingBottom: space.md },
    footer: { paddingHorizontal: space.md + 4, paddingTop: space.xs },
  });
}
