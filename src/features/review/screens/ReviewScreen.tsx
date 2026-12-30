import { useRef, useState } from 'react';
import { RefreshControl, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  DayText,
  Icon,
  RoundButton,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  StateCard,
  floatingChromeLayout,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ComingSoonScreen } from '@/features/app-shell/ShellScreens';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { TabScreen } from '@/features/app-shell/TabScreen';
import { foodRoutes } from '@/features/food/routes';
import { usePlanAction } from '@/features/today/usePlanAction';
import { Appear } from '@/features/workout/components/Appear';
import { Touch } from '@/features/workout/components/Touch';
import { useAfterSheet } from '@/features/workout/components/useAfterSheet';
import { addDays, longDate, shortDate } from '@/features/workout/logic/dates';
import { workoutRoutes } from '@/features/workout/routes';
import { DayBoard, WeekBoard, cardTitles, type Box, type CardKind } from '../components/Board';
import { CardDetails, type DetailActions } from '../components/Details';
import { OpenedCard } from '../components/OpenedCard';
import { Choice, Choices, CoachLine } from '../components/parts';
import { About, DayRecords, SheetHost, WaterRecord, Words, canCorrect } from '../components/Sheets';
import { useNote } from '../data/useNote';
import { useReviewActions } from '../data/useReviewActions';
import { thisWeek, useReviewWeek } from '../data/useReviewWeek';
import { wins } from '../logic/coach';
import { finishedOn, isEmpty, isQuiet, workoutsOn } from '../logic/facts';
import { weekLine } from '../logic/line';
import { reviewRoutes } from '../routes';

type Sheet =
  | { kind: 'day'; date: string }
  | { kind: 'water'; date: string }
  | { kind: 'note' }
  | { kind: 'dayNote' }
  | { kind: 'good' }
  | { kind: 'reason' }
  | { kind: 'about' };
type Period = 'day' | 'week';
export const NOTE_LIMIT = 400;
export const DAY_NOTE_LIMIT = 300;
export const REASON_LIMIT = 160;
const TITLE_LIMIT = 200;
const MEASURE_MS = 120;
const SOMEWHERE: Box = { x: 40, y: 240, width: 280, height: 190 };

const SOON = 'Your evening review will live here. Today already shows what you finished.';

/**
 * Review: a board of pictures, two side by side. A tap opens one big with the records inside, and
 * the coach tells the week in four pictures. A part that is off or hidden is simply not there.
 */
export function ReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const { colors } = useTheme().daylight;
  const openItem = usePlanAction();
  const afterSheet = useAfterSheet();
  const [view, setView] = useState<Period>('week');
  const [back, setBack] = useState(0);
  const [sheet, setSheet] = useState<Sheet>();
  const [card, setCard] = useState<{ kind: CardKind; from: Box }>();
  const [pulling, setPulling] = useState(false);
  const cover = useRef<View>(null);

  const current = thisWeek();
  const start = view === 'day' ? current : addDays(current, -7 * back);
  const state = useReviewWeek(start);
  const { week, facts, unit, zone, offline, failure, loading, refresh } = state;
  const actions = useReviewActions(start, zone, offline);
  const { say, report, toast } = useNote();
  // On Monday the week before may still wait for a look.
  const askLast = Boolean(
    back === 0 && facts?.going && week?.has_earlier && !week.before.review?.reviewed_at,
  );
  const last = useReviewWeek(addDays(current, -7), askLast);
  const lastIsReady = Boolean(askLast && last.facts && !isQuiet(last.facts));

  if (state.off) return <ComingSoonScreen title="Review" icon="moon" body={SOON} />;

  const close = () => setSheet(undefined);
  const see = (monday: string) =>
    router.navigate({ pathname: reviewRoutes.pictures, params: { week: monday } });
  const go = (open: () => void) => {
    if (!sheet) return open();
    close();
    afterSheet(open);
  };
  const openWorkout = (id: string) =>
    go(() => router.navigate({ pathname: workoutRoutes.details, params: { id } }));
  /** The card grows from where it is on the screen. */
  const open = (kind: CardKind, tile: View | null) => {
    let opened = false;
    const from = (box: Box) => {
      if (opened) return;
      opened = true;
      setCard({ kind, from: box });
    };
    cover.current?.measureInWindow((x0, y0) =>
      tile?.measureInWindow((x, y, width, height) => {
        if ([x, y, width, height, x0, y0].every(Number.isFinite) && width > 0)
          from({ x: x - x0, y: y - y0, width, height });
      }),
    );
    // Without an answer about its place, the card still opens.
    setTimeout(() => from(SOMEWHERE), MEASURE_MS);
  };
  const details: DetailActions = {
    openDay: (date) => setSheet({ kind: 'day', date }),
    openWater: (date) =>
      setSheet(
        facts && canCorrect(date, facts.today) ? { kind: 'water', date } : { kind: 'day', date },
      ),
    openFood: () => router.navigate(foodRoutes.home),
    openWorkout,
    openExercise: (key) => router.navigate({ pathname: workoutRoutes.exercise, params: { key } }),
    openWin: (win) =>
      win.open.type === 'day'
        ? setSheet({ kind: 'day', date: win.open.date })
        : win.open.type === 'exercise'
          ? router.navigate({ pathname: workoutRoutes.exercise, params: { key: win.open.key } })
          : setCard((one) => one && { ...one, kind: 'focus' }),
    leaveOut: (code, isLeftOut) =>
      void actions
        .leaveOut(code, isLeftOut)
        .then((outcome) =>
          report(outcome, () =>
            say(
              isLeftOut ? 'Left out. I won’t say it again' : 'It is back',
              isLeftOut ? () => details.leaveOut(code, false) : undefined,
            ),
          ),
        ),
    setReason: (code) =>
      void actions
        .answer({
          reason: {
            code,
            text: week?.review?.reason?.text ?? null,
            plan_item_id: facts?.putOff[0]?.item.id ?? null,
          },
        })
        .then((outcome) => report(outcome)),
    ownWords: () => setSheet({ kind: 'reason' }),
  };

  const line = week && facts ? weekLine(facts, week, lastIsReady) : undefined;
  const today = facts?.today;
  const answersToday = week?.days.find((day) => day.local_date === today);
  const goodThings =
    facts && today
      ? [
          ...finishedOn(facts, today).map(({ item }) => item.title),
          ...workoutsOn(facts, today).map((workout) => workout.name),
        ].slice(0, 5)
      : [];
  const setGood = (good_title: string | null) => {
    close();
    void actions
      .answerDay(today!, { good_title })
      .then((outcome) =>
        report(outcome, () =>
          good_title ? say('Good. Sleep well', () => setGood(null)) : undefined,
        ),
      );
  };
  const note = view === 'day' ? (answersToday?.note ?? null) : (week?.review?.note ?? null);
  const pull = async () => {
    setPulling(true);
    try {
      await refresh();
    } finally {
      setPulling(false);
    }
  };
  const chrome = floatingChromeLayout(insets.bottom);

  return (
    <TabScreen
      testID="review-screen"
      headerOrnament
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => void pull()}
          tintColor={colors.accent}
        />
      }
      overlay={
        <View
          ref={cover}
          collapsable={false}
          pointerEvents="box-none"
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        >
          {card && facts && week ? (
            <OpenedCard
              title={cardTitles[card.kind]}
              from={card.from}
              onClosed={() => setCard(undefined)}
              message={sheet ? null : toast(chrome.contentBottom - 6)}
            >
              <CardDetails
                kind={card.kind}
                facts={facts}
                unit={unit}
                wins={wins(facts, unit, week.before.review?.change?.plan_item_id)}
                answers={week.review}
                leftOut={week.left_out}
                actions={details}
              />
            </OpenedCard>
          ) : null}
          {sheet || card ? null : toast(chrome.actionsBottom + 66)}
        </View>
      }
    >
      <ShellHeader title="Review" />
      <SegmentedControl
        options={[
          { key: 'day', label: 'Today' },
          { key: 'week', label: 'Week' },
        ]}
        selectedKey={view}
        onSelect={setView}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
        <DayText
          variant="label"
          numberOfLines={fontScale > 1.3 ? 2 : 1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{ flex: 1, paddingLeft: 4 }}
        >
          {view === 'day'
            ? longDate(today ?? start)
            : `${shortDate(start)} to ${shortDate(addDays(start, 6))}`}
        </DayText>
        {view === 'week' ? (
          <>
            <RoundButton
              icon="back"
              accessibilityLabel="Week before"
              disabled={!week?.has_earlier}
              onPress={() => setBack(back + 1)}
            />
            <RoundButton
              icon="chev"
              accessibilityLabel="Next week"
              disabled={back === 0}
              onPress={() => setBack(back - 1)}
            />
          </>
        ) : null}
        <RoundButton
          icon="info"
          accessibilityLabel="What is in this review"
          disabled={!facts}
          onPress={() => setSheet({ kind: 'about' })}
        />
      </View>
      {facts && (offline || failure) ? (
        <Banner
          variant={offline ? 'offline' : 'notice'}
          message={
            offline
              ? 'No signal. You see it as it was last loaded.'
              : 'Couldn’t get the newest. You see it as it was.'
          }
          actionLabel={offline ? undefined : 'Try again'}
          onAction={offline ? undefined : () => void refresh()}
        />
      ) : null}
      {!facts && !loading ? (
        <StateCard
          tone={offline || !zone ? 'notice' : undefined}
          icon={offline ? 'wifi' : undefined}
          title={offline ? 'No signal' : zone ? 'Your week couldn’t load' : 'Timezone unavailable'}
          body={
            offline
              ? 'Your week comes as soon as you’re connected.'
              : zone
                ? 'Nothing is lost. Please try again.'
                : 'POS needs your phone’s timezone to know which week it is.'
          }
          actionLabel="Try again"
          onAction={() => void refresh()}
          referenceText={failure?.requestId ? `Support ID: ${failure.requestId}` : undefined}
        />
      ) : null}
      {!facts && loading ? (
        <SkeletonGroup accessibilityLabel="Loading your week" style={{ gap: 14 }}>
          <Skeleton height={84} radius="coach" />
          <Skeleton height={320} radius="coach" />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Skeleton height={190} radius="coach" />
            </View>
            <View style={{ flex: 1 }}>
              <Skeleton height={190} radius="coach" />
            </View>
          </View>
        </SkeletonGroup>
      ) : null}
      {facts && week && view === 'week' ? (
        <View key={start} style={{ gap: 14 }}>
          <Appear>
            <CoachLine
              line={line!}
              onPress={() => {
                const action = line!.button?.action;
                if (action === 'plan') openItem('plan_item.create');
                else see(action === 'see_last' ? addDays(current, -7) : start);
              }}
            />
          </Appear>
          <WeekBoard
            facts={facts}
            leftOut={week.left_out}
            letGo={
              week.review?.change?.kind === 'let_go'
                ? (week.review.change.title ?? undefined)
                : undefined
            }
            onOpen={open}
          />
          {isEmpty(facts) ? null : (
            <NoteButton note={note} onPress={() => setSheet({ kind: 'note' })} />
          )}
        </View>
      ) : null}
      {facts && week && view === 'day' ? (
        <View key="day" style={{ gap: 14 }}>
          <Appear>
            <CoachLine
              line={
                answersToday?.good_title
                  ? {
                      small: 'Good today',
                      title: answersToday.good_title,
                      calm: true,
                      button: { label: 'Change', spoken: 'Change what was good', action: 'change' },
                    }
                  : {
                      small: 'Today',
                      title: goodThings.length ? 'What was good today?' : 'A quiet day so far',
                    }
              }
              onPress={() => setGood(null)}
            />
          </Appear>
          {goodThings.length && !answersToday?.good_title ? (
            <Appear order={1}>
              <Choices>
                {goodThings.map((title, index) => (
                  <Choice
                    key={`${title}-${index}`}
                    label={title}
                    disabled={actions.busy || offline}
                    onPress={() => setGood(title)}
                  />
                ))}
                <Choice
                  label="Something else"
                  disabled={actions.busy || offline}
                  onPress={() => setSheet({ kind: 'good' })}
                />
              </Choices>
            </Appear>
          ) : null}
          <DayBoard
            facts={facts}
            onTasks={() => setSheet({ kind: 'day', date: facts.today })}
            onWater={() => setSheet({ kind: 'water', date: facts.today })}
            onFood={details.openFood}
            onWorkout={openWorkout}
          />
          <NoteButton note={note} onPress={() => setSheet({ kind: 'dayNote' })} />
        </View>
      ) : null}
      <SheetHost sheet={sheet} onClose={close}>
        {(one) => {
          if (!facts || !week) return null;
          switch (one.kind) {
            case 'day':
              return (
                <DayRecords
                  key={one.date}
                  date={one.date}
                  facts={facts}
                  busy={actions.busy}
                  onDone={(item, clock) => {
                    close();
                    void actions
                      .done(item, one.date, clock)
                      .then((outcome) =>
                        report(outcome, () => say('Corrected. The review follows')),
                      );
                  }}
                  onNotDone={(item) => {
                    close();
                    void actions
                      .notDone(item)
                      .then((outcome) => report(outcome, () => say(`${item.title} is open again`)));
                  }}
                  onWater={() => setSheet({ kind: 'water', date: one.date })}
                  onWorkout={openWorkout}
                  onClose={close}
                />
              );
            case 'water':
              return (
                <WaterRecord
                  key={one.date}
                  date={one.date}
                  facts={facts}
                  busy={actions.busy}
                  onSave={(count) => {
                    close();
                    void actions
                      .correctWater(one.date, count)
                      .then((outcome) => report(outcome, () => say('Saved. The review follows')));
                  }}
                  onClose={close}
                />
              );
            case 'about':
              return (
                <About
                  facts={facts}
                  taskCount={week.task_count}
                  listed={week.tasks.length}
                  onClose={close}
                />
              );
            case 'good':
              return (
                <Words
                  key="good"
                  label="What was good today?"
                  value={null}
                  limit={TITLE_LIMIT}
                  required
                  busy={actions.busy}
                  onSave={setGood}
                />
              );
            case 'reason':
              return (
                <Words
                  key="reason"
                  label="What got in the way?"
                  value={week.review?.reason?.text ?? null}
                  limit={REASON_LIMIT}
                  busy={actions.busy}
                  onSave={(text) => {
                    close();
                    void actions
                      .answer({
                        reason: {
                          text,
                          code: week.review?.reason?.code ?? null,
                          plan_item_id: facts.putOff[0]?.item.id ?? null,
                        },
                      })
                      .then((outcome) => report(outcome));
                  }}
                />
              );
            default:
              return (
                <Words
                  key={one.kind}
                  label={one.kind === 'note' ? 'Your week in your words' : 'Anything to remember?'}
                  value={note}
                  limit={one.kind === 'note' ? NOTE_LIMIT : DAY_NOTE_LIMIT}
                  busy={actions.busy}
                  onSave={(text) => {
                    close();
                    void (
                      one.kind === 'note'
                        ? actions.answer({ note: text })
                        : actions.answerDay(facts.today, { note: text })
                    ).then((outcome) => report(outcome));
                  }}
                />
              );
          }
        }}
      </SheetHost>
    </TabScreen>
  );
}

function NoteButton({ note, onPress }: { note: string | null; onPress: () => void }) {
  const { colors } = useTheme().daylight;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={note ? `Your note: ${note}. Change it` : 'Add a note'}
      onPress={onPress}
      radius={27}
      style={{
        minHeight: 54,
        paddingVertical: 12,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: note ? 'flex-start' : 'center',
        gap: 10,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Icon name="edit" size={18} />
      <DayText variant={note ? 'body' : 'button'} style={{ flexShrink: 1 }}>
        {note ?? 'Add a note'}
      </DayText>
    </Touch>
  );
}
