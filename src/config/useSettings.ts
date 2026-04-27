import { useSyncExternalStore } from 'react';
import { DeviceEventEmitter } from 'react-native';
import {
  SETTINGS_CHANGED_EVENT,
  getDefaultSettings,
  loadSettings,
  type SettingsValues,
} from './settingsManager';

type SettingsSnapshot = {
  settings: SettingsValues;
  loading: boolean;
};

let started = false;
let snapshot: SettingsSnapshot = { settings: getDefaultSettings(), loading: true };
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((l) => l());
}

function start() {
  if (started) return;
  started = true;

  (async () => {
    try {
      const loaded = await loadSettings();
      snapshot = { settings: loaded, loading: false };
      emitChange();
    } catch {
      snapshot = { settings: getDefaultSettings(), loading: false };
      emitChange();
    }
  })();

  // Single global subscription; avoids N subscriptions when used in list items (e.g. SmartImage).
  DeviceEventEmitter.addListener(SETTINGS_CHANGED_EVENT, (next: SettingsValues) => {
    snapshot = { settings: next, loading: false };
    emitChange();
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): SettingsSnapshot {
  start();
  return snapshot;
}

function getServerSnapshot(): SettingsSnapshot {
  return snapshot;
}

export function useSettings() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return snap;
}

export function useSettingsSelector<T>(selector: (settings: SettingsValues) => T): T {
  // Return a selected snapshot so components only re-render when that slice changes.
  return useSyncExternalStore(
    subscribe,
    () => selector(getSnapshot().settings),
    () => selector(getServerSnapshot().settings)
  );
}
