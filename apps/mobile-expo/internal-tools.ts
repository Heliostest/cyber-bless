import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { INTERNAL_TOOLS_ENABLED } from '@wbr/app/internal-tools-config';

export const internalUpdatesEnabled = INTERNAL_TOOLS_ENABLED && Updates.isEnabled;

// iOS release builds use the native update setting baked in at packaging time.
export const internalToolsEnabled = INTERNAL_TOOLS_ENABLED &&
  (Platform.OS !== 'ios' || __DEV__ || internalUpdatesEnabled);

// Android feedback also runs on store builds. Keep the console restricted to
// development and the same update-enabled internal binaries on both platforms.
export const debugConsoleEnabled = internalToolsEnabled && (__DEV__ || internalUpdatesEnabled);
