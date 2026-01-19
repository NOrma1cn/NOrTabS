import { useEffect, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import {
  SETTINGS_CHANGED_EVENT,
  getDefaultSettings,
  loadSettings,
  type SettingsValues,
} from './settingsManager';

export function useSettings() {
  const [settings, setSettings] = useState<SettingsValues>(getDefaultSettings());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const loaded = await loadSettings();
        if (mounted) setSettings(loaded);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    const sub = DeviceEventEmitter.addListener(SETTINGS_CHANGED_EVENT, (next: SettingsValues) => {
      setSettings(next);
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return { settings, loading };
}

