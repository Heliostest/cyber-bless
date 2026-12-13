import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { INTERNAL_TOOLS_ENABLED } from '@wbr/app/internal-tools-config';

export const internalUpdatesEnabled = INTERNAL_TOOLS_ENABLED && Updates.isEnabled;

// Keep invitation-based feedback and the settings catalog on their existing gate.
export const internalToolsEnabled = INTERNAL_TOOLS_ENABLED &&
  (Platform.OS !== 'ios' || __DEV__ || internalUpdatesEnabled);

// Android store feedback alone never grants console access. TestFlight can
// enable just the A/B console without opting into the native update service.
export const debugConsoleEnabled = INTERNAL_TOOLS_ENABLED &&
  (__DEV__ || internalUpdatesEnabled || process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE === '1');
