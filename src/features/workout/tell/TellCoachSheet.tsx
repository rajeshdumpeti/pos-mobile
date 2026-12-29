import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Linking, View } from 'react-native';
import {
  BottomSheet,
  Chip,
  DayText,
  Icon,
  RoundButton,
  TextField,
  WorkingMark,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useVoiceAvailability } from '@/features/voice/availability';
import { voiceCopy } from '@/features/voice/copy';
import { ListeningView } from '@/features/voice/sheet/ListeningView';
import { useVoiceEntry } from '@/features/voice/VoiceEntryProvider';
import { randomId } from '@/lib/ids/randomId';
import { NumbersOfDay } from '../components/NumbersOfDay';
import { Action, FailureBanner, Row, RowCard } from '../components/parts';
import type { WorkoutFailure } from '../data/failure';
import { clockLabel } from '../logic/clock';
import { capital, onDay } from '../logic/dates';
import { exercises } from '../logic/exercises';
import {
  answerRow,
  answerTime,
  canStaySame,
  changesNothing,
  dayOf,
  dayWord,
  hear,
  isAnswered,
  isTalkEmpty,
  nowOn,
  plannedFor,
  sessionFor,
  silence,
  talkProblem,
  timeQuestion,
  type Planned,
  type Talk,
  type TalkFacts,
} from '../logic/talk';
import { loadLabel } from '../logic/units';
import { amountsLabel } from '../logic/words';
import { promiseWords, type ReminderPromise } from './useReminderPromise';

const EXAMPLES = ['Gym this evening', 'Dumbbell curl 20 lb, 3 sets of 10', 'Same as last time'];
const ANOTHER_DAY = ['Gym at 6 PM', 'Walk 6,000 steps', 'Same as last time'];
const AT_THE_GYM = ['Dumbbell curl 20 lb, 3 sets of 10', 'Add plank, 60 seconds'];

type Step = 'listen' | 'type' | 'review' | 'nothing';

/** Say it, check it, add it. Rows appear while someone speaks; only Add saves something. */
export function TellCoachSheet({
  visible,
  words,
  facts: read,
  promise,
  busy,
  failure,
  onAdd,
  onClose,
}: {
  visible: boolean;
  /** Heard by the task mic already. */
  words?: string;
  facts: () => TalkFacts;
  promise: ReminderPromise;
  busy: boolean;
  failure?: WorkoutFailure;
  onAdd: (talk: Talk) => void;
  onClose: () => void;
}) {
  const voice = useVoiceEntry();
  const canListen = useVoiceAvailability().enabled && Boolean(voice);
  const [listener] = useState(() =>
    canListen
      ? voice?.createListener('Listening. Say when, which workout or which exercises.')
      : undefined,
  );
  const [talk, setTalk] = useState<Talk>(() => (words ? hear(silence, words, read()) : silence));
  const [step, setStep] = useState<Step>(words ? 'review' : listener ? 'listen' : 'type');
  const [typed, setTyped] = useState('');
  const [editing, setEditing] = useState<string>();
  const facts = read();
  const day = dayWord(talk, facts);
  const examples = facts.training ? AT_THE_GYM : day === 'today' ? EXAMPLES : ANOTHER_DAY;

  const take = (heard: string) => {
    const next = heard ? hear(talk, heard, read()) : talk;
    // What was there before stays, also when the new words meant nothing.
    if (next !== talk) setTalk(next);
    const empty = isTalkEmpty(next) && !next.part;
    setStep(empty || (facts.training && changesNothing(next, facts)) ? 'nothing' : 'review');
  };
  const latest = useRef(take);
  latest.current = take;
  const listen = () => {
    if (!listener) return setStep('type');
    setStep('listen');
    const { mine, plan } = read();
    listener.start({
      onHeard: (heard) => latest.current(heard),
      hints: [
        ...mine.map((one) => one.name),
        ...(plan?.sessions ?? []).map((session) => session.name),
        ...exercises.map((one) => one.name),
      ].slice(0, 100),
    });
  };
  const write = () => {
    listener?.cancel();
    setStep('type');
  };
  const close = () => {
    listener?.cancel();
    onClose();
  };
  // Opens the microphone once. Leaving POS or the page closes it again.
  useEffect(() => {
    if (listener && !words) listen();
    return () => listener?.cancel();
  }, []);

  const row = talk.rows.find((one) => one.id === editing);
  const planned = row && plannedFor(row, talk, facts);
  const reviewing = step === 'review';
  const problem = reviewing ? talkProblem(talk, facts) : undefined;
  const nothingToAdd = isTalkEmpty(talk) && !talk.part;
  const answered = isAnswered(talk, nowOn(talk, facts));
  const ready = answered && !problem && !changesNothing(talk, facts);
  const title = planned ? planned.exercise_name : reviewing ? 'Is this right?' : 'Tell your coach';
  return (
    <BottomSheet
      visible={visible}
      glass
      accessibilityLabel="Tell your coach"
      onRequestClose={busy ? undefined : close}
      header={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
          <RoundButton
            icon={planned ? 'back' : 'close'}
            tone="soft"
            accessibilityLabel={planned ? 'Back' : 'Close'}
            onPress={planned ? () => setEditing(undefined) : close}
          />
          <DayText
            variant="heading"
            accessibilityRole="header"
            style={{ flex: 1, textAlign: 'center' }}
          >
            {title}
          </DayText>
          <View style={{ width: 44 }} />
        </View>
      }
      footer={
        planned ? undefined : reviewing ? (
          <View style={{ gap: 10 }}>
            <FailureBanner failure={failure} />
            {nothingToAdd ? null : (
              <Action
                kind="primary"
                label={
                  ready
                    ? facts.starts
                      ? 'Start workout'
                      : 'Add'
                    : (problem ?? (answered ? 'Nothing new to add' : 'Answer the question first'))
                }
                disabled={!ready}
                busy={busy}
                onPress={() => onAdd(talk)}
              />
            )}
            {busy ? null : (
              <Action
                icon={listener ? 'mic' : 'type'}
                label={listener ? 'Say more' : 'Write more'}
                onPress={listen}
              />
            )}
          </View>
        ) : step === 'type' ? (
          <Action
            kind="primary"
            label="Next"
            disabled={typed.trim().length < 2}
            onPress={() => {
              take(typed.trim());
              setTyped('');
            }}
          />
        ) : undefined
      }
    >
      {planned && row ? (
        <NumbersOfDay
          key={row.id}
          exercise={planned}
          unit={facts.unit}
          saveLabel="Done"
          removeLabel="Leave it out"
          onSave={(numbers) => {
            setTalk({
              ...talk,
              rows: talk.rows.map((one) => (one.id === row.id ? { ...one, numbers } : one)),
            });
            setEditing(undefined);
          }}
          onRemove={() => {
            setTalk(answerRow(talk, row.id, 'none', ''));
            setEditing(undefined);
          }}
        />
      ) : reviewing ? (
        <Review
          talk={talk}
          facts={facts}
          promise={promise}
          disabled={busy}
          onTalk={setTalk}
          onEdit={setEditing}
        />
      ) : step === 'type' ? (
        <View style={{ gap: 12 }}>
          <TextField
            label={
              facts.training
                ? 'What do you want to train?'
                : `What do you want to train ${onDay(dayOf(talk, facts), facts.today)}?`
            }
            formField
            autoGrow={4}
            autoFocus
            value={typed}
            maxLength={300}
            returnKeyType="done"
            onChangeText={setTyped}
          />
          <Examples words={examples} onPick={setTyped} />
        </View>
      ) : step === 'nothing' ? (
        <View style={{ gap: 14 }}>
          <DayText accessibilityRole="alert">{nothingWords(talk, facts)}</DayText>
          {talk.heard ? <YouSaid words={talk.heard} /> : null}
          <Action
            kind="primary"
            icon={listener ? 'mic' : undefined}
            label={voiceCopy.tryAgain}
            onPress={() => {
              setTalk({ ...silence, rows: talk.rows });
              listen();
            }}
          />
          {listener ? <Action icon="type" label="Type it" onPress={write} /> : null}
        </View>
      ) : listener ? (
        <Listening
          listener={listener}
          talk={talk}
          read={read}
          examples={examples}
          onType={write}
          onAgain={listen}
          onClose={close}
        />
      ) : null}
    </BottomSheet>
  );
}

function nothingWords(talk: Talk, facts: TalkFacts): string {
  if (facts.training && talk.heard)
    return facts.starts
      ? 'You have no plan yet, so tell me an exercise to start with.'
      : 'You are training already, so tell me an exercise to add.';
  if (talk.cannot === 'otherDay')
    return 'To move this workout, use “Not today” on the Workout page.';
  if (talk.cannot === 'shorter')
    return 'I can’t make the workout shorter yet. You can take out exercises by tapping them.';
  if (talk.same) return 'Nothing goes up anyway. It is the same as last time already.';
  return talk.heard
    ? 'I did not find a time, a workout or an exercise in that.'
    : 'I did not catch that.';
}

function YouSaid({ words }: { words: string }) {
  return (
    <DayText variant="support" color="textSecondary">
      {`You said: “${words}”`}
    </DayText>
  );
}

function Examples({ words, onPick }: { words: string[]; onPick?: (text: string) => void }) {
  return (
    <View style={{ gap: 8, alignItems: 'flex-start' }}>
      <DayText variant="support" color="textSecondary">
        For example
      </DayText>
      {words.map((one) =>
        onPick ? (
          <Chip key={one} label={one} onPress={() => onPick(one)} />
        ) : (
          <DayText key={one} variant="support" color="textSecondary">
            {`“${one}”`}
          </DayText>
        ),
      )}
    </View>
  );
}

type Listener = NonNullable<
  ReturnType<NonNullable<ReturnType<typeof useVoiceEntry>>['createListener']>
>;
function Listening({
  listener,
  talk,
  read,
  examples,
  onType,
  onAgain,
  onClose,
}: {
  listener: Listener;
  talk: Talk;
  read: () => TalkFacts;
  examples: string[];
  onType: () => void;
  onAgain: () => void;
  onClose: () => void;
}) {
  const { phase, words, started } = useSyncExternalStore(listener.subscribe, listener.getState);
  // What it means until now. Read again only when a new word arrives.
  const until = useMemo(() => (words ? hear(talk, words, read()) : talk), [talk, words]);
  if (phase === 'consent')
    return (
      <View style={{ gap: 16 }}>
        <DayText color="textSecondary">
          Your iPhone turns your words into text on the device. POS never records or keeps your
          audio. Only what you check and add is saved. The next screen shows Apple’s standard notice
          for speech access.
        </DayText>
        <Action
          kind="primary"
          label={voiceCopy.consent.continue}
          onPress={() => listener.agree()}
        />
        <Action label="Type it" onPress={onType} />
      </View>
    );
  if (phase === 'denied' || phase === 'failed')
    return (
      <View style={{ gap: 14 }}>
        <DayText accessibilityRole="alert">
          {phase === 'denied'
            ? 'Voice needs microphone and speech access. Turn them on in Settings, or type it.'
            : 'Voice stopped. Try again, or type it.'}
        </DayText>
        {phase === 'denied' ? (
          <Action
            kind="primary"
            label={voiceCopy.openSettings}
            onPress={() => void Linking.openSettings().catch(() => undefined)}
          />
        ) : (
          <Action kind="primary" icon="mic" label={voiceCopy.tryAgain} onPress={onAgain} />
        )}
        <Action icon="type" label="Type it" onPress={onType} />
      </View>
    );
  if (phase !== 'listening')
    return (
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Starting the microphone"
        style={{ alignItems: 'center', paddingVertical: 24 }}
      >
        <WorkingMark />
      </View>
    );
  const facts = read();
  return (
    <ListeningView
      started={started}
      words={words}
      hint={
        facts.training
          ? 'Which exercise, how heavy, how many'
          : facts.schedule && dayWord(until, facts) !== 'today'
            ? `For ${dayWord(until, facts)}: when, which workout, which exercises`
            : 'When, which workout, which exercises'
      }
      onStop={() => listener.stop()}
      onCancel={onClose}
    >
      {isTalkEmpty(until) && !until.part ? (
        words ? null : (
          <Examples words={examples} />
        )
      ) : (
        <View style={{ alignSelf: 'stretch' }}>
          <Rows talk={until} facts={facts} />
        </View>
      )}
    </ListeningView>
  );
}

/** Everything that will be added. Without `onEdit` it only shows what was understood. */
function Rows({
  talk,
  facts,
  promise = 'none',
  onTalk,
  onEdit,
}: {
  talk: Talk;
  facts: TalkFacts;
  promise?: ReminderPromise;
  onTalk?: (talk: Talk) => void;
  onEdit?: (id: string) => void;
}) {
  const { training, schedule, plan } = facts;
  const day = dayOf(talk, facts);
  const word = dayWord(talk, facts);
  const on = onDay(day, facts.today);
  const question = timeQuestion(talk, nowOn(talk, facts));
  const session = training ? undefined : sessionFor(talk, facts);
  const isRest = !training && schedule && !schedule.sessionOn(day);
  const rows = [
    ...(talk.time && !question
      ? [
          <Row
            key="time"
            icon="clock"
            title={`${capital(word)} at ${clockLabel(talk.time)}`}
            line={promiseWords[promise]}
            last
            trailing={
              onTalk ? (
                <Take what="the time" onPress={() => onTalk(answerTime(talk, undefined))} />
              ) : (
                'none'
              )
            }
          />,
        ]
      : []),
    ...(question && !onTalk ? [<Row key="time" icon="clock" title={question.title} last />] : []),
    // A time on a rest day brings the workout whose turn it is, so it says which.
    ...(session && (talk.sessionId || (isRest && !isTalkEmpty(talk)))
      ? [
          <Row
            key="session"
            areas={session.exercises.map((item) => item.area)}
            title={`${session.name} ${on}`}
            line={
              schedule?.turn && schedule.turn.id !== session.id
                ? `${schedule.turn.name} comes next`
                : isRest
                  ? 'It is a rest day in your plan. This is what comes next'
                  : 'As in your plan'
            }
            last
            trailing={
              onTalk && talk.sessionId && plan ? (
                <Take
                  what={session.name}
                  onPress={() => onTalk({ ...talk, sessionId: undefined })}
                />
              ) : (
                'none'
              )
            }
          />,
        ]
      : []),
    ...(canStaySame(talk, facts)
      ? [
          <Row
            key="same"
            icon="check"
            title="Same as last time"
            line="No exercise goes up"
            last
            trailing={
              onTalk ? (
                <Take
                  what="same as last time"
                  onPress={() => onTalk({ ...talk, same: undefined })}
                />
              ) : (
                'none'
              )
            }
          />,
        ]
      : []),
    ...talk.rows.flatMap((row) => {
      const planned = plannedFor(row, talk, facts);
      if (!planned) return onTalk ? [] : [<Row key={row.id} icon="info" title="Which one?" last />];
      return [
        <Row
          key={row.id}
          {...looks[planned.what]}
          {...rowWords(planned, facts)}
          last
          onPress={onEdit && (() => onEdit(row.id))}
        />,
      ];
    }),
  ];
  return rows.length ? <RowCard>{rows}</RowCard> : null;
}
const looks = {
  new: { icon: 'plus', tone: 'success' },
  changed: { icon: 'edit', tone: 'accent' },
  same: { icon: 'check', tone: 'quiet' },
} as const;

function rowWords(planned: Planned, { unit }: TalkFacts) {
  const { load_grams: grams, noWeight, saidLoad, what } = planned;
  const sets = amountsLabel(
    planned.measure,
    planned.set_count,
    planned.target_amount,
    planned.set_amounts,
  );
  const line = [
    what === 'same' ? 'Already in this workout' : what === 'changed' ? 'New numbers' : undefined,
    noWeight ? 'No weight yet. Set it now or at the gym' : undefined,
    saidLoad && `You said ${saidLoad}`,
  ]
    .filter(Boolean)
    .join('. ');
  return {
    title: planned.exercise_name,
    line: line || undefined,
    value: grams ? loadLabel(grams, unit) : sets,
    valueLine: grams ? sets : undefined,
  };
}

function Take({ what, onPress }: { what: string; onPress: () => void }) {
  return (
    <RoundButton
      icon="close"
      tone="soft"
      accessibilityLabel={`Leave out ${what}`}
      onPress={onPress}
    />
  );
}

function Question({
  title,
  line,
  children,
}: {
  title: string;
  line?: string;
  children: React.ReactNode;
}) {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        gap: 10,
        padding: 14,
        borderRadius: daylight.radii.banner,
        backgroundColor: daylight.colors.accentSoft,
      }}
    >
      <View style={{ gap: 2 }}>
        <DayText accessibilityRole="alert" variant="label" color="accentStrong">
          {title}
        </DayText>
        {line ? <DayText variant="support">{line}</DayText> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );
}

function Review({
  talk,
  facts,
  promise,
  disabled,
  onTalk,
  onEdit,
}: {
  talk: Talk;
  facts: TalkFacts;
  promise: ReminderPromise;
  disabled: boolean;
  onTalk: (talk: Talk) => void;
  onEdit: (id: string) => void;
}) {
  const when = timeQuestion(talk, nowOn(talk, facts));
  const word = dayWord(talk, facts);
  const open = talk.rows.filter((row) => !row.exercise);
  return (
    <View style={{ gap: 14 }} pointerEvents={disabled ? 'none' : 'auto'}>
      <YouSaid words={talk.heard} />
      {when ? (
        <Question title={when.title} line={when.line}>
          {when.times.map((time) => (
            <Chip
              key={time}
              label={clockLabel(time)}
              onPress={() => onTalk(answerTime(talk, time))}
            />
          ))}
          <Chip label="No time" onPress={() => onTalk(answerTime(talk, undefined))} />
        </Question>
      ) : null}
      {open.map((row) => (
        <Question
          key={row.id}
          title="Which one?"
          line={row.said.name ? `POS does not know “${row.said.name}” yet.` : undefined}
        >
          {row.said.name ? (
            <Chip
              label={row.said.name}
              onPress={() => onTalk(answerRow(talk, row.id, 'own', randomId()))}
            />
          ) : null}
          {row.said.choices.map((choice) => (
            <Chip
              key={choice.key}
              label={choice.name}
              onPress={() => onTalk(answerRow(talk, row.id, choice, ''))}
            />
          ))}
          <Chip label="None" onPress={() => onTalk(answerRow(talk, row.id, 'none', ''))} />
        </Question>
      ))}
      <Rows talk={talk} facts={facts} promise={promise} onTalk={onTalk} onEdit={onEdit} />
      {talk.cannot ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Icon name="info" size={18} color="textSecondary" />
          <DayText variant="support" color="textSecondary" style={{ flex: 1 }}>
            {talk.cannot === 'otherDay'
              ? `This is for ${word}. To move a workout, use “Not today” on the Workout page.`
              : 'I can’t make the workout shorter yet. Tap an exercise there to take it out.'}
          </DayText>
        </View>
      ) : null}
      {isTalkEmpty(talk) && !talk.part ? (
        <DayText color="textSecondary">Nothing is left to add. Say more, or close this.</DayText>
      ) : (
        <DayText variant="support" color="textSecondary">
          {facts.training
            ? 'Nothing is marked as done.'
            : `Only for ${word}. Your plan stays the same.`}
        </DayText>
      )}
    </View>
  );
}
