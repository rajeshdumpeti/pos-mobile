import { Redirect } from 'expo-router';
import React from 'react';

import { View } from 'react-native';

import { Button, DayScreen, DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes } from '@/navigation/routes';

import { useVoiceDebug } from './useVoiceDebug';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <DayText variant="caption" color="textSecondary">
      {label}: {value}
    </DayText>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        gap: 6,
        padding: 16,
        borderRadius: daylight.radii.card,
        borderWidth: 1,
        borderColor: daylight.colors.border,
        backgroundColor: daylight.colors.surface,
      }}
    >
      {children}
    </View>
  );
}

function VoiceDebugPanel() {
  const d = useVoiceDebug();
  const active = d.state === 'starting' || d.state === 'listening' || d.state === 'finishing';
  const ms = (v: number | null) => (v === null ? '-' : `${v} ms`);

  return (
    <DayScreen testID="voice-debug-screen">
      <DayText variant="title">Voice debug (dev only)</DayText>

      <Panel>
        <Row label="Availability" value={d.availability ? d.availability.status : 'checking'} />
        <Row label="Detail" value={d.availability?.detail ?? '-'} />
        <Row label="Microphone" value={d.permissions?.microphone ?? 'not requested'} />
        <Row label="Speech" value={d.permissions?.speech ?? 'not requested'} />
        <Row label="Model install" value={d.installResult ?? '-'} />
      </Panel>

      <View style={{ gap: 10 }}>
        <Button label="Refresh availability" variant="secondary" onPress={d.refresh} />
        <Button label="Request permissions" variant="secondary" onPress={d.requestPermissions} />
        <Button
          label="Install model (investigation)"
          variant="secondary"
          loading={d.installResult === 'running'}
          onPress={d.installModel}
        />
        <Button label="Start" disabled={active} onPress={d.start} />
        <Button label="Stop" variant="secondary" disabled={!active} onPress={d.stop} />
        <Button label="Cancel" variant="text" disabled={!active} onPress={d.cancel} />
      </View>

      <Panel>
        <Row label="State" value={d.state} />
        <Row label="Start error" value={d.startError ?? '-'} />
        <Row label="End reason" value={d.end?.reason ?? '-'} />
        <Row label="End code" value={d.end?.code ?? '-'} />
        <Row label="Start → listening" value={ms(d.timings.startToListeningMs)} />
        <Row label="Last partial → final" value={ms(d.timings.lastPartialToFinalMs)} />
      </Panel>

      <Panel>
        <DayText variant="label">Partial</DayText>
        <DayText testID="voice-debug-partial">{d.partial || '-'}</DayText>
        <DayText variant="label">Final</DayText>
        <DayText testID="voice-debug-final">{d.finalText || '-'}</DayText>
      </Panel>
    </DayScreen>
  );
}

/** Hidden developer screen. Renders only in __DEV__; otherwise sends the user to Today. */
export function VoiceDebugScreen() {
  if (!__DEV__) return <Redirect href={routes.app.index} />;
  return <VoiceDebugPanel />;
}
