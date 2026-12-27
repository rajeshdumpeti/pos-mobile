import type { HabitKind, HabitUnit, Mood } from '../types';

/**
 * Turns "Did my workout and read ten pages. Eggs for breakfast. Feeling good." into answers.
 * Fixed rules, on the phone, no network. When the words are not clear the habit stays unanswered
 * and the screen asks, because a wrong "done" is worse than one more question.
 */
export type SpokenHabit = {
  id: string;
  name: string;
  kind: HabitKind;
  unit: HabitUnit | null;
  /** This week's amount, when the habit has one. */
  amount: number | null;
  hasTime: boolean;
};
export type UnderstoodDay = {
  answers: Record<string, boolean>;
  foodNote?: string;
  mood?: Mood;
};

const kindWords: Record<HabitKind, RegExp | null> = {
  sleep: /\b(sle(?:ep|pt)|asleep|(?:in|to|into) bed|bedtime)\b/,
  workout: /\b(work(?:ed)?[ -]?out|gym|training|trained|lift(?:ed|ing)?|exercised?)\b/,
  food: /\bprotein\b/,
  walk: /\b(walk(?:ed|ing)?|steps?)\b/,
  read: /\b(read(?:ing)?|pages?|book)\b/,
  calm: /\b(meditat(?:e|ed|ion|ing)|breath(?:ing|ed)|pray(?:ed|er)?|chant(?:ed|ing)?|yoga)\b/,
  phone: /\b(phone|screens?|scroll(?:ed|ing)?)\b/,
  water: /\bwater\b/,
  other: null,
};
const meal = /\b(breakfast|lunch|dinner|supper|snack(?:s|ed)?|ate|eaten|eating|meals?)\b/;
const negative =
  /\b(no|not|never|didn['’]?t|did not|haven['’]?t|couldn['’]?t|wasn['’]?t|don['’]?t|skip(?:ped)?|miss(?:ed)?|forgot|without|failed)\b/;
const unsure =
  /\b(almost|nearly|half|part|some of|maybe|later|will|going to|gonna|tomorrow|yesterday|plan(?:ning)? to)\b/;
/** "I did not. (pause) Meditate.": a pause left the "not" at the end, away from its habit. */
const leftHanging =
  /\b(?:no|not|never|\w+n['’]?t|skip(?:ped)?|miss(?:ed)?|forgot|without|failed|almost|nearly|half|part of|some of|maybe|will|going|gonna|plan(?:ning)?)(?: (?:my|the|a|an|any|to|do|did|even|really|actually|i|um|uh))*$/;
const filler = /^(?:um+|uh+|so|well|i|my|the|to|like|also)(?: (?:um+|uh+|so|i|my|the|to|like))*$/;
const feeling = /\b(feel(?:ing|s)?|felt|mood|i['’]?m|i am|today was|day was)\b/;
const low =
  /\b(bad|low|sad|awful|terrible|stressed|anxious|tired|exhausted|sick|down|rough|not\b.*\b(?:good|great|well))\b/;
const okay = /\b(ok|okay|fine|alright|all right|so-so|average|normal)\b/;
const good =
  /\b(good|great|amazing|happy|strong|excellent|fantastic|energetic|awesome|well|proud)\b/;

const small: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const unitWords: Record<HabitUnit, string> = {
  min: '(?:min(?:ute)?s?)',
  hours: '(?:hours?|hrs?)',
  pages: '(?:pages?)',
  g: '(?:g|grams?)',
  glasses: '(?:glass(?:es)?|cups?)',
  steps: '(?:steps?)',
  times: '(?:times?)',
};

/** "one hundred and twenty" becomes "120"; everything else is left as it was. */
export function wordsToNumbers(text: string): string {
  const word = Object.keys(small).join('|');
  const pattern = new RegExp(
    `\\b(?:(?:${word}|a)[ -]hundred(?:(?: and)?[ -](?:${word}))*|(?:${word})(?:[ -](?:${word}))*)\\b`,
    'g',
  );
  return text.replace(pattern, (match) => {
    let total = 0;
    for (const part of match.split(/[ -]+/)) {
      if (part === 'hundred') total = Math.max(total, 1) * 100;
      else if (part !== 'and' && part !== 'a') total += small[part] ?? 0;
    }
    return String(total || match);
  });
}

function amountIn(clause: string, unit: HabitUnit): number | undefined {
  const match = new RegExp(`(\\d[\\d,]*) ?${unitWords[unit]}\\b`).exec(clause);
  return match ? Number(match[1]!.replace(/,/g, '')) : undefined;
}

const nameOf = (habit: SpokenHabit) => habit.name.toLowerCase().trim();

/** Habits this clause is about. A full name wins over the general words for its kind. */
function about(clause: string, habits: readonly SpokenHabit[]): SpokenHabit[] {
  const named = habits.filter(
    (habit) => nameOf(habit).length > 2 && clause.includes(nameOf(habit)),
  );
  if (named.length > 0) return named;
  const matched = habits.filter((habit) => kindWords[habit.kind]?.test(clause));
  // "Read in bed" is about reading.
  return matched.length > 1 ? matched.filter((habit) => habit.kind !== 'sleep') : matched;
}

function answer(clause: string, habit: SpokenHabit): boolean | undefined {
  // A name may hold a "no" of its own, for example "No coffee after lunch".
  const rest = clause.replace(nameOf(habit), ' ');
  if (unsure.test(rest)) return undefined;
  // "No phone" and "didn't scroll" are the good outcome for a phone habit: ask instead.
  if (negative.test(rest)) return habit.kind === 'phone' ? undefined : false;
  if (habit.unit && habit.amount && /\d/.test(rest)) {
    // Less than the target, or a number in another unit, is not a clear yes.
    const said = amountIn(rest, habit.unit);
    return said !== undefined && said >= habit.amount ? true : undefined;
  }
  // A spoken clock time may be too late for the target.
  if (habit.hasTime && /\b(?:at|by|around|until|till) \d/.test(rest)) return undefined;
  return true;
}

export function understandDay(text: string, habits: readonly SpokenHabit[]): UnderstoodDay {
  const answers: Record<string, boolean> = {};
  const conflicted = new Set<string>();
  const food: string[] = [];
  let mood: Mood | undefined;
  let hanging = false;
  for (const sentence of text.split(/[.!?;\n]+/)) {
    const kept: string[] = [];
    for (const part of sentence.split(',')) {
      let plain = false;
      let used = false;
      const spoken = wordsToNumbers(part.toLowerCase().replace(/\s+/g, ' '));
      let aboutFood = spoken;
      for (const raw of spoken.split(/\b(?:and then|but|then|and)\b/)) {
        const clause = raw.trim();
        if (!clause) continue;
        let matched = false;
        for (const habit of about(clause, habits)) {
          matched = true;
          aboutFood = aboutFood.replace(nameOf(habit), ' ');
          const heard = answer(clause, habit);
          // What came before the pause may change this "yes", so the screen asks.
          const result = hanging && heard ? undefined : heard;
          if (result === undefined || (habit.id in answers && answers[habit.id] !== result))
            conflicted.add(habit.id);
          else answers[habit.id] = result;
        }
        if (feeling.test(clause)) {
          const heard = low.test(clause)
            ? 'low'
            : okay.test(clause)
              ? 'okay'
              : good.test(clause)
                ? 'good'
                : undefined;
          if (heard) {
            mood = heard;
            matched = true;
          }
        }
        if (!filler.test(clause)) hanging = leftHanging.test(clause);
        if (matched) used = true;
        else plain = true;
      }
      if (plain && !used) kept.push(part.trim());
      else if (meal.test(aboutFood)) kept.push(part.trim());
    }
    if (meal.test(kept.join(', ').toLowerCase())) food.push(kept.join(', '));
  }
  for (const id of conflicted) delete answers[id];
  const note = food
    .join('. ')
    .replace(/^i (?:had|ate) /i, '')
    .slice(0, 500)
    .trim();
  return {
    answers,
    ...(note ? { foodNote: note.charAt(0).toUpperCase() + note.slice(1) } : {}),
    ...(mood ? { mood } : {}),
  };
}
