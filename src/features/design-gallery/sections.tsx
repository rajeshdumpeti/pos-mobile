import RNDateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/design-system/components/BottomSheet';
import {
  Banner,
  Button,
  Chip,
  CoachCard,
  CompletionCircle,
  DateStrip,
  DateTimePickerSheet,
  EmptyState,
  ListGroup,
  ListRow,
  ProgressBar,
  ScreenHeader,
  StateCard,
  TextField,
  type DateStripDay,
  DaySummary,
  DayText,
  daylightDuration,
  daylightIconNames,
  daylightSpring,
  daylightType,
  FloatingActions,
  FloatingTabBar,
  Icon,
  PlanCard,
  PlanRow,
  Skeleton,
  SkeletonGroup,
  Toast,
  type DaylightColorToken,
  type DaylightTypeToken,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

export type GallerySection = { id: string; title: string; render: () => ReactNode };

/** A labelled block inside a section. */
function Block({ title, children }: { title: string; children: ReactNode }) {
  const { daylight } = useTheme();
  return (
    <View style={{ gap: daylight.spacing.xs }}>
      <DayText variant="overline" color="textSecondary">
        {title.toUpperCase()}
      </DayText>
      {children}
    </View>
  );
}

/** A phone-width stage that positions absolute children (tab bar, toast, actions). */
function Stage({ height, children }: { height: number; children: ReactNode }) {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        height,
        overflow: 'hidden',
        borderRadius: daylight.radii.card,
        borderWidth: 1,
        borderColor: daylight.colors.border,
        backgroundColor: daylight.colors.background,
      }}
    >
      {children}
    </View>
  );
}

/** Colored stripes behind a glass bar so the blur is visible. */
function Wallpaper() {
  const { daylight } = useTheme();
  const bands = [
    daylight.colors.accent,
    daylight.colors.dusk,
    daylight.colors.success,
    daylight.colors.accentSoft,
  ];
  return (
    <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
      {bands.map((color, index) => (
        <View key={index} style={{ flex: 1, backgroundColor: color, opacity: 0.55 }} />
      ))}
    </View>
  );
}

const swatchTokens: DaylightColorToken[] = [
  'background',
  'surface',
  'surfaceMuted',
  'border',
  'textPrimary',
  'textSecondary',
  'textTertiary',
  'ink',
  'onInk',
  'onInkAccent',
  'coach',
  'coachBorder',
  'accent',
  'onAccent',
  'accentStrong',
  'accentSoft',
  'dusk',
  'duskSoft',
  'success',
  'onSuccess',
  'successSoft',
  'danger',
  'dangerSoft',
  'circleRing',
  'track',
  'glass',
  'glassBorder',
  'scrim',
];

function TokensSection() {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  const samples: Partial<Record<DaylightTypeToken, string>> = {
    display: 'Good afternoon, Razz',
    title: 'What do you want to improve?',
    heading: 'Today',
    body: 'Speak one task. Your iPhone turns it into text.',
    label: 'Deep work block',
    caption: '2:00 PM · 90 min',
    overline: 'NOW',
    metric: '25%',
  };
  return (
    <View style={{ gap: spacing.md }}>
      <Block title="Color">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {swatchTokens.map((token) => (
            <View key={token} style={{ width: '31%', gap: 4 }}>
              <View
                style={{
                  height: 36,
                  borderRadius: radii.banner,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors[token],
                }}
              />
              <DayText variant="caption" style={{ fontSize: 10, lineHeight: 12 }} numberOfLines={1}>
                {token}
              </DayText>
              <DayText
                variant="caption"
                color="textSecondary"
                style={{ fontSize: 9, lineHeight: 11 }}
                numberOfLines={1}
              >
                {colors[token]}
              </DayText>
            </View>
          ))}
        </View>
      </Block>
      <Block title="Type">
        <View style={{ gap: spacing.xs }}>
          {(Object.keys(samples) as DaylightTypeToken[]).map((variant) => (
            <View key={variant} style={{ gap: 2 }}>
              <DayText variant="caption" color="textTertiary" style={{ fontSize: 10 }}>
                {`${variant} · ${daylightType[variant].fontFamily} ${daylightType[variant].fontSize}/${daylightType[variant].lineHeight}`}
              </DayText>
              <DayText variant={variant}>{samples[variant]}</DayText>
            </View>
          ))}
        </View>
      </Block>
      <Block title="Radii and spacing">
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: spacing.xs,
            alignItems: 'flex-end',
          }}
        >
          {(['chip', 'field', 'row', 'card', 'sheet'] as const).map((token) => (
            <View key={token} style={{ alignItems: 'center', gap: 4 }}>
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: radii[token],
                  borderWidth: 1.5,
                  borderColor: colors.textPrimary,
                  backgroundColor: colors.surface,
                }}
              />
              <DayText variant="caption" style={{ fontSize: 10 }}>
                {`${token} ${radii[token]}`}
              </DayText>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-end' }}>
          {[4, 8, 12, 16, 20, 24, 32].map((n) => (
            <View key={n} style={{ alignItems: 'center', gap: 4 }}>
              <View
                style={{ width: n, height: n, borderRadius: 2, backgroundColor: colors.accent }}
              />
              <DayText variant="caption" style={{ fontSize: 10 }}>
                {n}
              </DayText>
            </View>
          ))}
        </View>
      </Block>
      <Block title="Elevation">
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {(['flat', 'card', 'float', 'sheet'] as const).map((level) => (
            <View
              key={level}
              style={[
                {
                  flex: 1,
                  height: 64,
                  borderRadius: radii.card,
                  backgroundColor: colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                daylight.elevation[level],
              ]}
            >
              <DayText variant="caption" color="textSecondary">
                {level}
              </DayText>
            </View>
          ))}
        </View>
      </Block>
      <Block title="Motion tokens">
        <DayText variant="caption" color="textSecondary">
          {`quick ${daylightDuration.quick} ms · standard ${daylightDuration.standard} ms · gentle ${daylightDuration.gentle} ms · reduced ${daylightDuration.reduced} ms`}
        </DayText>
        <DayText variant="caption" color="textSecondary">
          {`snappy spring ${daylightSpring.snappy.damping}/${daylightSpring.snappy.stiffness} · soft spring ${daylightSpring.soft.damping}/${daylightSpring.soft.stiffness}`}
        </DayText>
      </Block>
    </View>
  );
}

function ButtonsSection() {
  const { daylight } = useTheme();
  const [chip, setChip] = useState('All');
  const [period, setPeriod] = useState('PM');
  return (
    <View style={{ gap: daylight.spacing.md }}>
      <Block title="Button · large">
        <Button label="Add to Today" />
        <Button label="Speak a task" variant="accent" leadingIcon="mic" />
        <Button label="Not now" variant="secondary" />
        <Button label="Back" variant="text" />
        <Button label="Disabled" disabled />
        <Button label="Saving" loading />
      </Block>
      <Block title="Button · compact">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: daylight.spacing.xs }}>
          <Button label="Start" size="compact" variant="accent" />
          <Button label="Open item" size="compact" />
          <Button label="Not now" size="compact" variant="secondary" />
          <Button label="Block time" size="compact" variant="accent" disabled />
        </View>
      </Block>
      <Block title="Chip · filter">
        <View style={{ flexDirection: 'row', gap: daylight.spacing.xs }}>
          {['All', 'Today', 'Plan'].map((label) => (
            <Chip
              key={label}
              label={label}
              selected={chip === label}
              role="tab"
              onPress={() => setChip(label)}
            />
          ))}
        </View>
      </Block>
      <Block title="Chip · choice">
        <View style={{ flexDirection: 'row', gap: daylight.spacing.xs }}>
          {['AM', 'PM'].map((label) => (
            <Chip
              key={label}
              label={label}
              selected={period === label}
              role="radio"
              onPress={() => setPeriod(label)}
            />
          ))}
          <Chip label="Disabled" disabled />
        </View>
      </Block>
    </View>
  );
}

function CoachSection() {
  const { daylight } = useTheme();
  const [step, setStep] = useState(0);
  const suggestions = [
    {
      headline: 'Start deep work',
      reason: 'It’s first on your plan and you’re free until 2 PM.',
      actionLabel: 'Start',
    },
    {
      headline: 'Protect 2–3 PM to prepare for your design review.',
      reason: 'It’s your only priority today, and nothing is planned before it.',
      actionLabel: 'Block 2–3 PM',
    },
  ];
  const current = suggestions[step % suggestions.length]!;
  return (
    <View style={{ gap: daylight.spacing.md }}>
      <Block title="Coach card · tap Start to crossfade">
        <CoachCard
          {...current}
          label="COACH · NEXT BEST ACTION"
          onAction={() => setStep((n) => n + 1)}
          onWhy={() => undefined}
          onNotNow={() => undefined}
          sourceLine="From your plan"
        />
      </Block>
      <Block title="Coach card · action dimmed (offline)">
        <CoachCard
          {...suggestions[1]!}
          actionDisabled
          onWhy={() => undefined}
          sourceLine="From your plan"
        />
      </Block>
      <Block title="Coach card · still learning">
        <CoachCard
          variant="learning"
          headline="Still learning your day"
          reason="Add one more item with a time, and I can start suggesting your next move."
          actionLabel="Add"
          onAction={() => undefined}
        />
      </Block>
      <Block title="Day summary · afternoon">
        <DaySummary
          scorePercent={25}
          nowMinutes={14 * 60 + 41}
          items={[
            { minutes: 8 * 60, state: 'done' },
            { minutes: 15 * 60, state: 'priority' },
            { minutes: 18 * 60, state: 'upcoming' },
          ]}
          winText="Win: Deep work done"
          winCount="1 of 4"
          onPress={() => undefined}
        />
      </Block>
      <Block title="Day summary · evening, all done">
        <DaySummary
          scorePercent={100}
          nowMinutes={19 * 60 + 30}
          items={[
            { minutes: 8 * 60, state: 'done' },
            { minutes: 15 * 60, state: 'done' },
            { minutes: 18 * 60, state: 'done' },
          ]}
          winText="Win: Everything done"
          winCount="4 of 4"
          onPress={() => undefined}
        />
      </Block>
      <Block title="Day summary · early morning">
        <DaySummary
          scorePercent={0}
          nowMinutes={6 * 60 + 20}
          items={[{ minutes: 9 * 60, state: 'upcoming' }]}
        />
      </Block>
    </View>
  );
}

function RowsSection() {
  const { daylight } = useTheme();
  const [done, setDone] = useState<Record<string, boolean>>({ run: false, call: false });
  const [glow, setGlow] = useState(false);
  return (
    <View style={{ gap: daylight.spacing.md }}>
      <Block title="Plan rows · tap a circle to complete">
        <View>
          <PlanRow
            title="Design review"
            meta="3:00 PM · in 40 min · Priority"
            when="now"
            priority
          />
          <PlanRow
            title="Run"
            meta="6:00–6:45 PM"
            when="next"
            done={done.run}
            onComplete={() => setDone((d) => ({ ...d, run: true }))}
          />
          <PlanRow
            title="Call mom"
            meta="Anytime today"
            when="later"
            done={done.call}
            onComplete={() => setDone((d) => ({ ...d, call: true }))}
            divider={false}
          />
        </View>
        <Button
          label="Reset rows"
          variant="text"
          size="compact"
          onPress={() => setDone({ run: false, call: false })}
        />
      </Block>
      <Block title="Plan row · done">
        <PlanRow title="Gym" meta="Done" done divider={false} />
      </Block>
      <Block title="Plan row · new item highlight">
        <PlanRow
          title="Buy groceries"
          meta="Today · 6:00 PM"
          when="later"
          highlighted={glow}
          divider={false}
        />
        <Button
          label="Glow the new row"
          variant="secondary"
          size="compact"
          onPress={() => {
            setGlow(false);
            setTimeout(() => setGlow(true), 0);
          }}
        />
      </Block>
      <Block title="Plan cards">
        <View style={{ gap: daylight.spacing.xs }}>
          <PlanCard title="Workout" time="7:00–7:45 AM" kind="timed" onPress={() => undefined} />
          <PlanCard
            title="Client call"
            time="1:00–1:30 PM"
            kind="priority"
            onPress={() => undefined}
          />
          <PlanCard title="Buy groceries" time="Anytime" kind="untimed" onPress={() => undefined} />
        </View>
      </Block>
    </View>
  );
}

const tabs = [
  { key: 'today', label: 'Today' },
  { key: 'plan', label: 'Plan' },
  { key: 'focus', label: 'Focus' },
  { key: 'review', label: 'Review' },
] as const;

function NavigationSection() {
  const { daylight } = useTheme();
  const [tab, setTab] = useState('today');
  const [withCenter, setWithCenter] = useState(false);
  return (
    <View style={{ gap: daylight.spacing.md }}>
      <Block title="Floating tab bar · glass (solid under Reduce Transparency)">
        <Stage height={150}>
          <Wallpaper />
          <FloatingTabBar tabs={tabs} selectedKey={tab} onSelect={setTab} bottom={44} />
        </Stage>
      </Block>
      <Block title="Floating tab bar · with optional centre slot">
        <Stage height={150}>
          <Wallpaper />
          <FloatingTabBar
            tabs={tabs}
            selectedKey={tab}
            onSelect={setTab}
            bottom={44}
            center={
              withCenter ? (
                <View
                  accessibilityElementsHidden
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: daylight.colors.ink,
                  }}
                />
              ) : undefined
            }
          />
        </Stage>
        <Button
          label={withCenter ? 'Remove centre slot' : 'Show centre slot'}
          variant="text"
          size="compact"
          onPress={() => setWithCenter((v) => !v)}
        />
      </Block>
      <Block title="Floating actions · voice and add">
        <Stage height={110}>
          <FloatingActions bottom={26} />
        </Stage>
      </Block>
      <Block title="Floating actions · voice unavailable">
        <Stage height={110}>
          <FloatingActions showVoice={false} bottom={26} addLabel="Add plan item to Thursday" />
        </Stage>
      </Block>
    </View>
  );
}

function FeedbackSection() {
  const { daylight } = useTheme();
  const [live, setLive] = useState(false);
  return (
    <View style={{ gap: daylight.spacing.md }}>
      <Block title="Banners">
        <View style={{ gap: daylight.spacing.xs }}>
          <Banner
            variant="offline"
            message="You’re offline. Showing your plan from 2:41 PM."
            announce={false}
          />
          <Banner variant="success" message="Plan item saved." announce={false} />
          <Banner
            variant="notice"
            message="Some times were left out. Check the highlighted fields."
            announce={false}
          />
          <Banner
            variant="error"
            message="We couldn’t sign you out. Try again."
            actionLabel="Try again"
            onAction={() => undefined}
            announce={false}
          />
        </View>
      </Block>
      <Block title="Toast · static">
        <Stage height={86}>
          <Toast
            visible
            duration={null}
            message="Added to Today"
            actionLabel="View"
            onAction={() => undefined}
            bottom={17}
          />
        </Stage>
      </Block>
      <Block title="Toast · live (4 s)">
        <Stage height={86}>
          <Toast
            visible={live}
            message="Added to Today"
            actionLabel="View"
            onAction={() => setLive(false)}
            onDismiss={() => setLive(false)}
            bottom={17}
          />
        </Stage>
        <Button
          label="Show toast"
          variant="secondary"
          size="compact"
          onPress={() => setLive(true)}
        />
      </Block>
      <Block title="Skeleton · Today loading">
        <SkeletonGroup accessibilityLabel="Loading Today" style={{ gap: daylight.spacing.sm }}>
          <Skeleton height={150} radius="coach" />
          <Skeleton height={96} radius="summary" />
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={{ flexDirection: 'row', alignItems: 'center', gap: daylight.spacing.sm }}
            >
              <Skeleton circle height={26} />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton height={14} width="60%" radius="chip" />
                <Skeleton height={11} width="35%" radius="chip" />
              </View>
            </View>
          ))}
        </SkeletonGroup>
      </Block>
    </View>
  );
}

function HeaderSection() {
  const { daylight } = useTheme();
  return (
    <View style={{ gap: daylight.spacing.lg }}>
      <Block title="Screen header · status and unread">
        <ScreenHeader
          dateText="Wednesday, Dec 16"
          greeting="Good afternoon, Razz"
          statusText="On track"
          bellLabel="Open Notifications, 2 unread"
          hasUnread
          profileLabel="Open Profile"
          initial="R"
          onBellPress={() => undefined}
          onProfilePress={() => undefined}
        />
      </Block>
      <Block title="Screen header · nothing unread, no status">
        <ScreenHeader
          dateText="Wednesday, Dec 16"
          greeting="Good afternoon, Razz"
          bellLabel="Open Notifications"
          profileLabel="Open Profile"
          initial="R"
          onBellPress={() => undefined}
          onProfilePress={() => undefined}
        />
      </Block>
      <Block title="Screen header · short greeting">
        <ScreenHeader
          dateText="Wednesday, Dec 16"
          greeting="Good evening"
          statusText="On track"
          bellLabel="Open Notifications, 1 unread"
          hasUnread
          profileLabel="Open Profile"
          initial="Q"
        />
      </Block>
    </View>
  );
}

function addDays(base: Date, days: number) {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}
const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function FormsSection() {
  const { daylight } = useTheme();
  const params = useLocalSearchParams<{ focus?: string; open?: string }>();
  const [title, setTitle] = useState('Client call');
  const [empty, setEmpty] = useState('');
  const [weekStart, setWeekStart] = useState(16);
  const [selected, setSelected] = useState('17');
  const [pickerOpen, setPickerOpen] = useState(params.open === 'picker');
  // The URL can ask for the picker while this section is already showing.
  useEffect(() => {
    if (params.open === 'picker') setPickerOpen(true);
  }, [params.open]);
  const [pickerDate, setPickerDate] = useState(new Date(2026, 11, 17));

  const base = new Date(2026, 11, weekStart);
  const days: DateStripDay[] = [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(base, offset);
    const dayNumber = String(date.getDate());
    return {
      key: dayNumber,
      weekday: weekdayNames[date.getDay()]!,
      day: dayNumber,
      hasItems: dayNumber === '18',
      accessibilityLabel: `${weekdayNames[date.getDay()]}, December ${dayNumber}`,
    };
  });
  return (
    <View style={{ gap: daylight.spacing.lg }}>
      <Block title="Text field · focused (2 pt sunrise ring)">
        <TextField
          label="Title"
          value={empty}
          onChangeText={setEmpty}
          autoFocus={params.focus === '1'}
          placeholder="What do you want to do?"
        />
      </Block>
      <Block title="Text field · filled">
        <TextField label="Title" value={title} onChangeText={setTitle} />
      </Block>
      <Block title="Text field · error under the field">
        <TextField label="Title" value="" onChangeText={() => undefined} error="Add a title." />
      </Block>
      <Block title="Date strip · tap a day or an arrow">
        <DateStrip
          days={days}
          selectedKey={selected}
          onSelect={setSelected}
          onPrevious={() => setWeekStart((n) => n - 1)}
          onNext={() => setWeekStart((n) => n + 1)}
        />
      </Block>
      <Block title="Date picker container (native picker inside)">
        <Button label="Choose Plan date" variant="secondary" onPress={() => setPickerOpen(true)} />
      </Block>
      <DateTimePickerSheet
        visible={pickerOpen}
        title="Choose Plan date"
        onClose={() => setPickerOpen(false)}
        confirmLabel={`Show ${weekdayNames[pickerDate.getDay()]}, Dec ${pickerDate.getDate()}`}
        onConfirm={() => setPickerOpen(false)}
      >
        <RNDateTimePicker
          value={pickerDate}
          mode="date"
          display="inline"
          themeVariant={daylight.mode}
          accentColor={daylight.colors.accent}
          onValueChange={(_event, date) => setPickerDate(date)}
        />
      </DateTimePickerSheet>
    </View>
  );
}

function ListsSection() {
  const { daylight } = useTheme();
  const { colors, spacing } = daylight;
  return (
    <View style={{ gap: spacing.lg }}>
      <Block title="Inbox rows · unread dots">
        <View>
          <ListRow
            title="Design review starts in 15 min"
            subtitle="It’s your priority for today."
            meta="Today · 2:45 PM"
            leadingIcon="sun"
            leadingTone="accent"
            unread
            divider
            onPress={() => undefined}
          />
          <ListRow
            title="2 items left today"
            subtitle="Run and Call mom are still open."
            meta="Plan · 1:00 PM"
            leadingIcon="cal"
            leadingTone="dusk"
            unread
            onPress={() => undefined}
          />
          <ListRow
            title="Tomorrow has 3 items"
            subtitle="Workout is first, at 7:00 AM."
            meta="Plan · Yesterday"
            leadingIcon="cal"
            leadingTone="dusk"
            onPress={() => undefined}
          />
        </View>
      </Block>
      <Block title="Profile rows · chevron and destructive">
        <ListGroup>
          <ListRow
            title="Privacy & data"
            leadingIcon="shield"
            size="compact"
            trailing="chevron"
            divider
            onPress={() => undefined}
          />
          <ListRow
            title="Terms of Service"
            leadingIcon="doc"
            size="compact"
            trailing="chevron"
            divider
            onPress={() => undefined}
          />
          <ListRow
            title="Privacy Policy"
            leadingIcon="doc"
            size="compact"
            trailing="chevron"
            onPress={() => undefined}
          />
        </ListGroup>
        <ListGroup>
          <ListRow
            title="Log out"
            leadingIcon="out"
            size="compact"
            trailing="chevron"
            destructive
            onPress={() => undefined}
          />
        </ListGroup>
      </Block>
      <Block title="Score breakdown · progress bar and rows">
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
              <DayText variant="display" style={{ fontSize: 48, lineHeight: 52 }}>
                25
              </DayText>
              <DayText variant="heading" style={{ lineHeight: 36, fontSize: 24 }}>
                %
              </DayText>
            </View>
            <DayText variant="body" color="textSecondary" style={{ flex: 1, paddingBottom: 4 }}>
              1 of 4 eligible items done. Untimed items count too.
            </DayText>
          </View>
          <ProgressBar
            value={0.25}
            accessibilityLabel="Score"
            valueText="1 of 4 eligible items done"
          />
          <View style={{ marginTop: spacing.xs }}>
            <ListRow
              title="Design review"
              leading={
                <View style={{ width: 26, height: 44, justifyContent: 'center' }}>
                  <CompletionCircle done accessibilityLabel="Design review, completed" />
                </View>
              }
              trailingText="Completed"
              trailingTextTone="success"
              divider
            />
            {['Run', 'Call mom', 'Groceries'].map((name, index) => (
              <ListRow
                key={name}
                title={name}
                leading={
                  <View style={{ width: 26, height: 44, justifyContent: 'center' }}>
                    <CompletionCircle done={false} accessibilityLabel={`${name}, not completed`} />
                  </View>
                }
                trailingText="Incomplete"
                divider={index < 2}
              />
            ))}
          </View>
          <DayText variant="link" color="textSecondary">
            Show item identifiers
          </DayText>
        </View>
      </Block>
      <View style={{ height: 1, backgroundColor: colors.border }} />
    </View>
  );
}

function StatesSection() {
  const { daylight } = useTheme();
  return (
    <View style={{ gap: daylight.spacing.lg }}>
      <Block title="Empty state · all caught up">
        <EmptyState
          title="You’re all caught up"
          body="Notifications from Today and Plan will appear here."
        />
      </Block>
      <Block title="State card · error with a support ID">
        <StateCard
          title="Today is unavailable"
          body="Today hasn’t loaded yet. Connect and try again. Your plan is safe; nothing was changed."
          actionLabel="Retry Today"
          onAction={() => undefined}
          referenceText="Support ID: 7f3a-91c2"
        />
      </Block>
      <Block title="State card · notice, outlined action">
        <StateCard
          tone="notice"
          title="Timezone unavailable"
          body="POS needs a valid device timezone to load Today. Turn on Set Automatically in Settings › General › Date & Time, then come back."
          actionLabel="Try again"
          onAction={() => undefined}
        />
      </Block>
    </View>
  );
}

const previews = [
  ['Offline screen', '/dev/auth-states-preview?state=offline'],
  ['Security screen', '/dev/auth-states-preview?state=security'],
  ['Too many attempts screen', '/dev/auth-states-preview?state=too-many-attempts'],
  ['Notification permission screen', '/dev/notification-permission-preview?state=not-asked'],
] as const;

/** Dev only: opens the screens that have no entry point in the app. */
function PreviewsSection() {
  const router = useRouter();
  return (
    <Block title="Screens with no entry point">
      <DayText variant="body" color="textSecondary">
        Auth states and notification permission cannot be opened in the app. These links are only
        here in development builds.
      </DayText>
      {previews.map(([label, href]) => (
        <Button
          key={href}
          label={label}
          variant="secondary"
          onPress={() => router.push(href as never)}
        />
      ))}
    </Block>
  );
}

function SheetSection() {
  const { daylight } = useTheme();
  // `open=1` starts with the sheet open, for the screenshot script. Use it with a single mode.
  const params = useLocalSearchParams<{ open?: string }>();
  const [open, setOpen] = useState(params.open === '1');
  useEffect(() => {
    if (params.open === '1') setOpen(true);
  }, [params.open]);
  return (
    <View style={{ gap: daylight.spacing.md }}>
      <Block title="Bottom sheet">
        <DayText variant="body" color="textSecondary">
          Used by Voice and the date and time picker.
        </DayText>
        <Button label="Open sheet" variant="secondary" onPress={() => setOpen(true)} />
      </Block>
      <BottomSheet
        visible={open}
        accessibilityLabel="Example sheet"
        onRequestClose={() => setOpen(false)}
        dismissOnBackdrop
      >
        <DayText variant="headline">Add a task by voice</DayText>
        <DayText variant="body" color="textSecondary">
          Example content. Sheet radius 28, grab handle, Pro scrim, soft shadow.
        </DayText>
        <Button label="Continue" onPress={() => setOpen(false)} />
        <Button label="Not now" variant="text" onPress={() => setOpen(false)} />
      </BottomSheet>
    </View>
  );
}

function IconsSection() {
  const { daylight } = useTheme();
  return (
    <Block title={`Icons · ${daylightIconNames.length}`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {daylightIconNames.map((name) => (
          <View
            key={name}
            style={{
              width: 58,
              height: 58,
              borderRadius: daylight.radii.banner - 2,
              backgroundColor: daylight.colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
            }}
          >
            <Icon name={name} />
            <DayText
              variant="caption"
              color="textSecondary"
              style={{ fontSize: 9, lineHeight: 11 }}
            >
              {name}
            </DayText>
          </View>
        ))}
      </View>
    </Block>
  );
}

export const gallerySections: GallerySection[] = [
  { id: 'tokens', title: 'Tokens', render: () => <TokensSection /> },
  { id: 'buttons', title: 'Buttons', render: () => <ButtonsSection /> },
  { id: 'forms', title: 'Forms', render: () => <FormsSection /> },
  { id: 'header', title: 'Header', render: () => <HeaderSection /> },
  { id: 'lists', title: 'Lists', render: () => <ListsSection /> },
  { id: 'coach', title: 'Coach', render: () => <CoachSection /> },
  { id: 'rows', title: 'Rows', render: () => <RowsSection /> },
  { id: 'states', title: 'States', render: () => <StatesSection /> },
  { id: 'navigation', title: 'Navigation', render: () => <NavigationSection /> },
  { id: 'feedback', title: 'Feedback', render: () => <FeedbackSection /> },
  { id: 'sheet', title: 'Sheet', render: () => <SheetSection /> },
  { id: 'icons', title: 'Icons', render: () => <IconsSection /> },
  { id: 'previews', title: 'Previews', render: () => <PreviewsSection /> },
];
