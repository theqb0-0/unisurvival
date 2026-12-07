import { StyleProp, ViewStyle } from 'react-native';
import { Button } from './ui/button';

type Props = {
  label: string;
  onPress: () => void;
  /** 'primary' = the one main action on a screen. 'secondary' = outline pill. */
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

/** Full-width pill for onboarding forms. A thin wrapper over the kit Button. */
export function PrimaryButton({ variant = 'primary', ...rest }: Props) {
  return <Button {...rest} variant={variant} size="lg" block />;
}
