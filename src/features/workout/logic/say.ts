import type { PlanSession, WeightUnit } from '../types';
import { MAX_SETS } from './draft';
import { exercises as knownExercises, type Exercise } from './exercises';
import { timeOf } from './clock';
import { AMOUNT_LIMITS, MAX_LOAD_GRAMS, toGrams } from './units';

/**
 * What a sentence about training means. Fixed rules on the phone, no AI, nothing kept. It hears
 * three things only: when, which workout, and which exercises. What it does not know for sure comes
 * back as a question, never as a guess.
 */
export type DayPart = 'morning' | 'afternoon' | 'evening';
export type Numbers = {
  sets?: number;
  amount?: number;
  /** "12, 10 and 8 reps": one for each set. */
  amounts?: number[];
  /** The unit is missing when nobody said one. */
  load?: { value: number; unit?: WeightUnit };
  /** Said as time, not as reps. */
  counted?: 'seconds' | 'minutes' | 'steps';
};
export type SaidExercise = Numbers & {
  /** One is sure. More, or a name POS does not know, is a question. */
  choices: Exercise[];
  /** The words that were said, when they may be an exercise POS does not know. */
  name?: string;
};
export type Said = {
  /** "18:30" */
  time?: string;
  /** "At 6" on another day than today: morning or evening, nobody can know. */
  times?: string[];
  /** "This evening" without a time. */
  part?: DayPart;
  /** Only when a day was said. */
  day?: 'today' | 'tomorrow';
  /** "Same as last time": no exercise goes up. */
  same?: boolean;
  sessionId?: string;
  exercises: SaidExercise[];
  /** Heard, but voice can't do it yet. */
  cannot?: 'otherDay' | 'shorter';
};

/* ---------- words for exercises ---------- */

/** How people say them. The longest words count first. Several keys: ask which one. */
const spoken: [words: string, ...keys: string[]][] = [
  ['bench press(?:es)?|benchpress|bench', 'bench_press'],
  ['machine (?:chest )?press|chest press machine', 'machine_chest_press'],
  ['dumbbell (?:chest |bench )?press', 'dumbbell_press'],
  ['pike push ?ups?', 'pike_push_up'],
  ['push ?ups?|press ?ups?', 'push_up'],
  ['seated rows?|cable rows?', 'seated_row'],
  ['lat pull ?downs?|pull ?downs?', 'lat_pulldown'],
  ['(?:1 arm )?dumbbell rows?|1 arm rows?', 'dumbbell_row'],
  ['back raises?(?: on the floor)?', 'floor_back_raise'],
  ['bodyweight squats?|air squats?', 'bodyweight_squat'],
  ['goblet squats?', 'goblet_squat'],
  ['squats?', 'squat'],
  ['leg press(?:es)?', 'leg_press'],
  ['romanian deadlifts?|rdls?', 'romanian_deadlift'],
  ['leg curls?', 'leg_curl'],
  ['dumbbell lunges?', 'dumbbell_lunge'],
  ['lunges?', 'lunge'],
  ['glute bridges?|hip bridges?', 'glute_bridge'],
  ['dumbbell shoulder press', 'dumbbell_shoulder_press'],
  ['shoulder press|overhead press|military press', 'shoulder_press'],
  ['(?:dumbbell )?(?:side|lateral) raises?', 'side_raise'],
  ['(?:dumbbell )?biceps? curls?|dumbbell curls?|curls?|biceps?', 'biceps_curl'],
  ['triceps? push ?downs?|rope push ?downs?|push ?downs?', 'triceps_pushdown'],
  ['chair dips?|triceps? dips?', 'chair_dip'],
  ['planks?', 'plank'],
  ['crunch(?:es)?', 'crunch'],
  ['exercise bike|stationary bike|bike|cycling', 'exercise_bike'],
  ['brisk walk|walk(?:ing)?', 'brisk_walk'],
  ['easy run|run(?:ning)?|treadmill|jog(?:ging)?', 'easy_run'],
  ['dumbbells?', 'biceps_curl', 'dumbbell_press', 'dumbbell_row', 'side_raise'],
  ['triceps?', 'triceps_pushdown', 'chair_dip'],
  ['chest', 'bench_press', 'machine_chest_press', 'dumbbell_press', 'push_up'],
  ['shoulders?', 'shoulder_press', 'dumbbell_shoulder_press', 'side_raise'],
  ['rows?', 'seated_row', 'dumbbell_row'],
  ['press', 'bench_press', 'shoulder_press', 'leg_press'],
  ['deadlifts?', 'romanian_deadlift'],
];
/** POS knows only a relative of these, so it asks. */
const relatives = /^deadlifts?$/;

/* ---------- words for numbers ---------- */

const ones =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const digit = ones.slice(1, 10).join('|');
const loadUnit = '(kgs?|kilos?|kilograms?|lbs?|pounds?)';

/** Small letters, digits instead of number words, and a comma wherever a thought ends. */
function plain(text: string): string {
  return (
    ` ${text.toLowerCase()} `
      .replace(/[’']/g, '')
      .replace(/\bdumb ?bells?\b|\bdumbells?\b/g, 'dumbbell')
      .replace(/-/g, ' ')
      // "5,000" is one number, not two thoughts.
      .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
      .replace(/[.!?](?!\d)|[,;]/g, ' , ')
      .replace(/×/g, ' x ')
      .replace(/(\d)(kg|lb|x|am|pm|min|sec)/g, '$1 $2')
      .replace(/\bx(\d)/g, 'x $1')
      .replace(/\b(a|p) ?m\b/g, '$1m')
      .replace(new RegExp(`\\b(${tens.join('|')}) (${digit})\\b`, 'g'), (_, ten, one) =>
        String((tens.indexOf(ten) + 2) * 10 + ones.indexOf(one)),
      )
      .replace(new RegExp(`\\b(${tens.join('|')})\\b`, 'g'), (ten) =>
        String((tens.indexOf(ten) + 2) * 10),
      )
      .replace(new RegExp(`\\b(${ones.join('|')})\\b`, 'g'), (one) => String(ones.indexOf(one)))
      .replace(/\b(?:a|1) hundred(?: and)? (\d{1,2})\b/g, (_, rest) => String(100 + Number(rest)))
      .replace(/\b(?:a|1) hundred\b/g, '100')
      .replace(/\b(\d{1,2}) thousand(?: (\d{3}))?\b/g, (_, many, rest) =>
        String(Number(many) * 1000 + Number(rest ?? 0)),
      )
      .replace(/ +/g, ' ')
  );
}
const blank = (text: string) => ' '.repeat(text.length);
const cover = (text: string) => '#'.repeat(text.length);

/** The numbers that belong to one exercise. */
function numbersIn(clause: string): Numbers {
  const found: Numbers = {};
  let text = clause
    .replace(new RegExp(`(\\d+(?:\\.\\d+)?) ?${loadUnit}\\b`, 'g'), (_, value, unit) => {
      found.load ??= { value: Number(value), unit: unit.startsWith('k') ? 'kg' : 'lb' };
      return ' ';
    })
    .replace(/(\d+) ?(sec|min|step)(?:ond|ute)?s?\b(?! ?ups?\b)/, (_, value, unit) => {
      found.amount = Number(value);
      found.counted = unit === 'sec' ? 'seconds' : unit === 'min' ? 'minutes' : 'steps';
      return ' ';
    })
    .replace(/(\d+) ?(?:sets? (?:of|with|x)|x|by|of) (\d+)/, (_, sets, amount) => {
      found.sets = Number(sets);
      found.amount ??= Number(amount);
      return ' ';
    })
    .replace(/(\d+) ?sets?\b/, (_, sets) => {
      found.sets ??= Number(sets);
      return ' ';
    });
  const list = text.match(/\d+(?: ?(?:,|and|, and) ?\d+)+/);
  if (list && found.amount === undefined) {
    const amounts = list[0].match(/\d+/g)!.map(Number);
    if (amounts.every((value) => value > 0 && value <= 50)) {
      found.amounts = amounts;
      found.sets = amounts.length;
      found.amount = Math.min(...amounts);
      text = text.replace(list[0], ' ');
    }
  }
  text = text.replace(/(\d+) ?(?:reps?|repetitions?|times|each)\b/, (_, amount) => {
    found.amount ??= Number(amount);
    return ' ';
  });
  // "Bench press 100, 3 sets of 10": what is left is the weight, but only next to sets or reps.
  const left = text.match(/\d+(?:\.\d+)?/);
  if (left && !found.load && (found.sets || found.amount)) found.load = { value: Number(left[0]) };
  return possible(found);
}
/** Numbers nobody means are left out, so the person sees and fills in what is missing. */
function possible({ sets, amount, amounts, load, counted }: Numbers): Numbers {
  const same = amounts && new Set(amounts).size === 1;
  const isLoad = load && load.value > 0 && toGrams(load.value, load.unit ?? 'kg') <= MAX_LOAD_GRAMS;
  return {
    ...(sets && sets <= MAX_SETS && { sets }),
    ...(amount && amount <= AMOUNT_LIMITS[counted ?? 'reps'] && { amount }),
    ...(amounts && !same && amounts.length <= MAX_SETS && { amounts }),
    ...(isLoad && { load }),
    ...(counted && { counted }),
  };
}
const counted = (before: string): Numbers =>
  possible({ amount: Number(before.match(/ (\d+) $/)?.[1] ?? 0) });
const hasNumbers = (numbers: Numbers) => Boolean(numbers.sets || numbers.amount || numbers.load);

/* ---------- small words ---------- */

/** Around an exercise these change nothing. Any other word may belong to another exercise. */
const small =
  'a|add|adding|again|also|and|another|at|be|by|can|did|do|doing|each|extra|final|finally|first|for|go|going|gym|have|heavy|i|id|ill|im|in|is|it|just|lets?|light|like|maybe|me|min\\w*|more|my|need|next|not|now|of|on|or|plus|please|put|reps?|repetitions?|sec\\w*|session|sets?|should|some|start|steps|the|then|there|this|times|to|today|training|try|want|we|will|with|workout|would|x|you|kgs?|kilos?|kilograms?|lbs?|pounds?|day';
const isSmall = new RegExp(`^(?:${small})$`);
const joint = /,|\b(?:and then|then|and|also|plus|next)\b/g;

/* ---------- when ---------- */

function findTime(text: string, part: DayPart | undefined, now: number) {
  let minutes: number | undefined;
  let either: number | undefined;
  const notANumber = `(?! ?(?:\\d|\\.\\d|${loadUnit.slice(1, -1)}|reps?|sets?|times|x\\b|by\\b|of\\b|min|sec))`;
  const rest = text
    .replace(/\b(\d{1,2})(?::(\d\d))? ?(am|pm)\b/, (said, hour, minute, half) => {
      if (Number(hour) < 1 || Number(hour) > 12 || Number(minute ?? 0) > 59) return said;
      minutes = ((Number(hour) % 12) + (half === 'pm' ? 12 : 0)) * 60 + Number(minute ?? 0);
      return ' , ';
    })
    // Not "3 sets of 10 at 60": that is a weight.
    .replace(
      new RegExp(
        `(\\d )?\\b(at|around|by) (\\d{1,2})(?::(\\d\\d))?(?!\\d)( ?oclock)?${notANumber}`,
      ),
      (said, before, _word, hour, minute) => {
        let at = Number(hour);
        if (minutes !== undefined || before || at > 23 || Number(minute ?? 0) > 59) return said;
        // "At 6": in the evening, unless it was called morning or 6 AM is still to come.
        if (at > 0 && at < 12) {
          const early = part === 'morning' || (!part && at >= 5 && at * 60 > now);
          if (!part && now < 0 && at >= 5) either = at * 60 + Number(minute ?? 0);
          if (!early) at += 12;
        }
        minutes = at * 60 + Number(minute ?? 0);
        return ' , ';
      },
    );
  return { rest, minutes, either };
}

/* ---------- which workout ---------- */

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "Legs" is also "leg day", "Push" also "push day". */
const sayings = (name: string) => {
  const words = plain(name).replace(/ , /g, ' ').trim();
  return words ? `${escape(words).replace(/s$/, 's?')}(?: day| workout| session)?` : undefined;
};

/* ---------- all of it ---------- */

export type Hearing = {
  sessions: readonly Pick<PlanSession, 'id' | 'name'>[];
  /** The person's own exercises. */
  mine: readonly Exercise[];
  /** Exercises of today's workout come first in a question. */
  here: readonly string[];
  /** Minutes since midnight. */
  now: number;
  /** Without a day in the words: is it about today? */
  isToday?: boolean;
};

export function understand(
  words: string,
  { sessions, mine, here, now: clock, isToday = true }: Hearing,
): Said {
  // "6,000 steps" can only be a walk.
  let text = plain(words).replace(
    /^(?!.*\b(?:walk|run|jog)).*? (?=\d+ ?steps?\b(?! ?ups?\b))/,
    '$&walk ',
  );
  const said: Said = { exercises: [] };

  const part: DayPart | undefined =
    /\b(evening|tonight|night|after (?:work|office|the office))\b/.test(text)
      ? 'evening'
      : /\bafternoon\b/.test(text)
        ? 'afternoon'
        : /\bmorning\b/.test(text)
          ? 'morning'
          : undefined;
  if (/\bnot today\b|\bskip today\b/.test(text)) said.cannot = 'otherDay';
  else if (/\btomorrow\b/.test(text)) said.day = 'tomorrow';
  else if (/\b(?:today|tonight|this (?:morning|afternoon|evening))\b/.test(text))
    said.day = 'today';
  const isAboutToday = said.day ? said.day === 'today' : isToday;
  // On another day no hour has passed yet.
  const now = isAboutToday ? clock : -1;
  text = text.replace(
    /\b(?:the )?same(?: numbers?| weights?)?(?: as)?(?: the)? last (?:time|week|workout|[a-z]+day)\b/,
    () => {
      said.same = true;
      return ' , ';
    },
  );
  const when = findTime(text, part, now);
  text = when.rest;
  if (when.either) said.times = [when.either, when.either + 12 * 60].map(timeOf);
  else if (when.minutes !== undefined) said.time = timeOf(when.minutes);
  else if (part) said.part = part;
  text = text
    .replace(/\b(?:not today|skip today|tomorrow)\b/g, ' , ')
    .replace(
      /\b(?:(?:this|in the|after) )?(?:evening|tonight|night|afternoon|morning|the office|office|work)\b/g,
      ' , ',
    )
    .replace(/\b(?:only|just|i (?:only )?have) (?:only |just )?\d+ ?min(?:ute)?s?\b/, () => {
      said.cannot ??= 'shorter';
      return ' , ';
    });

  // Exercises are covered with #, so no other rule reads their words again.
  type Found = { at: number; length: number; choices: Exercise[]; name?: string };
  const found: Found[] = [];
  const byKey = new Map(knownExercises.map((exercise) => [exercise.key, exercise]));
  const own = mine
    .map((exercise) => [escape(plain(exercise.name).trim()), exercise] as const)
    .filter(([name]) => name.length > 1)
    .sort((a, b) => b[0].length - a[0].length);
  const find = (pattern: string, choices: Exercise[]) => {
    text = text.replace(new RegExp(`\\b(?:${pattern})\\b`, 'g'), (match, ...rest) => {
      const at = rest.find((item): item is number => typeof item === 'number')!;
      const before = text.slice(0, at).match(/([a-z]+) $/)?.[1];
      const strange = before && !isSmall.test(before) && !sessionWord.test(before);
      const name = strange ? `${before} ${match}` : relatives.test(match) ? match : undefined;
      found.push({
        at,
        length: match.length,
        choices,
        // "Hammer curl" may not be the curl POS knows.
        ...(name && { name: capital(name) }),
      });
      return cover(match);
    });
  };
  const sessionWord = new RegExp(
    `^(?:push|pull|legs?|upper|lower|full|body|${sessions
      .map(({ name }) => escape(plain(name).trim().split(' ').at(-1) || 'x'))
      .join('|')})$`,
  );
  for (const [name, exercise] of own) find(`${name.replace(/s$/, '')}s?`, [exercise]);
  for (const [pattern, ...keys] of spoken) {
    const all = keys.map((key) => byKey.get(key)!);
    find(pattern, [
      ...all.filter((one) => here.includes(one.key)),
      ...all.filter((one) => !here.includes(one.key)),
    ]);
  }

  // "Legs" is a workout. "Face pull" is not Pull, so new exercises are read before workouts.
  const named = sessions
    .flatMap(({ id, name }) => {
      const pattern = sayings(name);
      return pattern ? [{ id, pattern }] : [];
    })
    .sort((a, b) => b.pattern.length - a.pattern.length);
  const isWorkout = new RegExp(`^(?:${named.map(({ pattern }) => pattern).join('|') || 'x'})$`);

  // A name POS does not know, with numbers in or right after it: an exercise of the person's own.
  const parts: [from: number, to: number][] = [];
  let from = 0;
  for (const match of text.matchAll(joint)) {
    parts.push([from, match.index]);
    from = match.index + match[0].length;
  }
  parts.push([from, text.length]);
  const about = (range: readonly [number, number]) => {
    const clause = text.slice(...range);
    return {
      known: clause.includes('#'),
      number: /\d/.test(clause),
      name: clause
        .replace(/[#\d.:]+/g, ' ')
        .split(' ')
        .filter((word) => word && !isSmall.test(word))
        .join(' '),
    };
  };
  const strangers: { at: number; item: SaidExercise }[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const start = about(parts[index]!);
    if (start.known || !start.name || isWorkout.test(start.name)) continue;
    let end = index;
    for (let next = parts[end + 1]; next; next = parts[end + 1]) {
      const more = about(next);
      if (more.known || more.name || !more.number) break;
      end += 1;
    }
    const range = [parts[index]![0], parts[end]![1]] as const;
    const numbers = numbersIn(text.slice(...range));
    if (hasNumbers(numbers) && start.name.split(' ').length <= 4) {
      strangers.push({
        at: range[0],
        item: { ...numbers, choices: [], name: capital(start.name).slice(0, 40) },
      });
      text = text.slice(0, range[0]) + ' '.repeat(range[1] - range[0]) + text.slice(range[1]);
    }
    index = end;
  }

  // Which workout. "Not push" is not Push. The longest name counts.
  for (const { pattern } of named)
    text = text.replace(new RegExp(`\\b(?:not|instead of|no) (?:the )?${pattern}\\b`, 'g'), blank);
  for (const { id, pattern } of named)
    text = text.replace(new RegExp(`\\b${pattern}\\b`), (match) => {
      said.sessionId ??= id;
      return blank(match);
    });

  // Numbers stand after their exercise, or before it: "3 sets of 10 squats".
  found.sort((a, b) => a.at - b.at);
  const starts = found.map((one, index) => {
    if (index === 0) return 0;
    const last = found[index - 1]!;
    const begins = last.at + last.length;
    const between = text.slice(begins, one.at);
    let best: number | undefined;
    for (const match of between.matchAll(joint)) {
      const rest = between.slice(match.index);
      const before = between.slice(0, match.index);
      const isNextOnes =
        /\d/.test(rest) &&
        /\d/.test(before) &&
        /sets?|x \d|by \d|\d of/.test(before) &&
        /sets?|reps?/.test(rest);
      if (!/\d/.test(rest) || (isNextOnes && best === undefined)) best = match.index;
    }
    return best === undefined ? one.at : begins + best;
  });
  const items = found.map((one, index) => ({
    at: one.at,
    item: {
      // "10 push-ups": the number right in front counts them.
      ...counted(text.slice(0, one.at)),
      ...numbersIn(text.slice(starts[index], starts[index + 1] ?? text.length)),
      choices: one.choices,
      ...(one.name && { name: one.name }),
    } satisfies SaidExercise,
  }));
  said.exercises = [...items, ...strangers]
    .sort((a, b) => a.at - b.at)
    .map(({ item }) =>
      // A walk counted in steps is its own exercise.
      item.counted === 'steps' && item.choices[0]?.key === 'brisk_walk'
        ? { ...item, choices: [byKey.get('walk_steps')!] }
        : item,
    );
  return said;
}
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const heardNothing = (said: Said) =>
  !said.time &&
  !said.times &&
  !said.part &&
  !said.sessionId &&
  !said.same &&
  said.exercises.length === 0;

/** The task mic heard something like "Bench press 40 kg, 3 sets of 10". A chore never sounds so. */
export const soundsLikeTraining = (said: Said) =>
  said.exercises.some(
    (item) => item.choices.length > 0 && Boolean(item.load || item.sets || item.counted),
  );
