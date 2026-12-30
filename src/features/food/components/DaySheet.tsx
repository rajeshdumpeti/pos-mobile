import { useState } from 'react';
import { View } from 'react-native';
import { BottomSheet, DayText, TextField } from '@/design-system/daylight';
import { Action, Row, RowCard } from '@/features/workout/components/parts';
import { mealNames, minuteLabel, ofMeal } from '../logic/day';
import {
  allNutrients,
  amountLabel,
  nutrientWords,
  portionsOf,
  totalLabel,
  totalOf,
  valueOf,
  wholeNumber,
} from '../logic/numbers';
import type { FoodEntry, FoodSettings, Meal, Nutrient } from '../types';
import { goalOf } from './DayNumbers';
import { Facts } from './Facts';
import { FoodRow } from './FoodRow';
import { Plate } from './Plate';
import { SheetTop } from './SheetTop';
import { Bars } from './WeekChart';
import { about } from './words';

export type DaySheetPage =
  | { kind: 'nutrient'; nutrient: Nutrient; fromMore?: boolean }
  | { kind: 'more' }
  | { kind: 'meal'; meal: Meal }
  | { kind: 'name'; meal: Meal }
  | { kind: 'about' };

/** Everything that is one tap behind the Food page. */
export function DaySheet({
  page,
  onPage,
  entries,
  week,
  days,
  settings,
  onAddTo,
  onSaveMeal,
  onClose,
}: {
  page?: DaySheetPage;
  onPage: (page: DaySheetPage) => void;
  /** Of the day that is shown. */
  entries: readonly FoodEntry[];
  week: readonly FoodEntry[];
  days: readonly string[];
  settings: FoodSettings;
  onAddTo: (meal: Meal) => void;
  /** Answers with what went wrong, or nothing. */
  onSaveMeal: (name: string, meal: Meal) => Promise<string | undefined>;
  onClose: () => void;
}) {
  const [kept, setKept] = useState(page);
  if (page && page !== kept) setKept(page);
  if (!kept) return null;
  const title =
    kept.kind === 'nutrient'
      ? nutrientWords[kept.nutrient].name
      : kept.kind === 'more'
        ? 'All numbers'
        : kept.kind === 'about'
          ? 'About these numbers'
          : kept.kind === 'name'
            ? 'Name your meal'
            : mealNames[kept.meal];
  const back =
    kept.kind === 'nutrient' && kept.fromMore
      ? () => onPage({ kind: 'more' })
      : kept.kind === 'name'
        ? () => onPage({ kind: 'meal', meal: kept.meal })
        : undefined;
  return (
    <BottomSheet
      visible={Boolean(page)}
      glass
      dismissOnBackdrop
      accessibilityLabel={title}
      onRequestClose={onClose}
      header={<SheetTop title={title} onClose={onClose} onBack={back} />}
    >
      {kept.kind === 'nutrient' ? (
        <OneNutrient {...{ entries, week, days, settings }} nutrient={kept.nutrient} />
      ) : kept.kind === 'more' ? (
        <AllNumbers
          entries={entries}
          settings={settings}
          onNutrient={(nutrient) => onPage({ kind: 'nutrient', nutrient, fromMore: true })}
        />
      ) : kept.kind === 'about' ? (
        about.map(([name, text]) => (
          <View key={name} style={{ gap: 2 }}>
            <DayText variant="label" accessibilityRole="header">
              {name}
            </DayText>
            <DayText color="textSecondary">{text}</DayText>
          </View>
        ))
      ) : kept.kind === 'name' ? (
        <NameMeal meal={kept.meal} onSave={onSaveMeal} />
      ) : (
        <>
          <Facts
            portions={portionsOf(ofMeal(entries, kept.meal))}
            hideCalories={settings.are_calories_hidden}
          />
          <Action
            label={`Add food to ${mealNames[kept.meal].toLowerCase()}`}
            icon="plus"
            onPress={() => onAddTo(kept.meal)}
          />
          <Action
            label="Save as my meal"
            icon="star"
            onPress={() => onPage({ kind: 'name', meal: kept.meal })}
          />
          <DayText variant="support" color="textSecondary">
            A saved meal is added with one tap next time.
          </DayText>
        </>
      )}
    </BottomSheet>
  );
}

function OneNutrient({
  nutrient,
  entries,
  week,
  days,
  settings,
}: {
  nutrient: Nutrient;
  entries: readonly FoodEntry[];
  week: readonly FoodEntry[];
  days: readonly string[];
  settings: FoodSettings;
}) {
  const goal = goalOf(settings, nutrient);
  const { unit } = nutrientWords[nutrient];
  const total = totalOf(portionsOf(entries), nutrient);
  const sorted = [...entries].sort(
    (a, b) => (valueOf(b.portion, nutrient) ?? 0) - (valueOf(a.portion, nutrient) ?? 0),
  );
  return (
    <>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Plate
          size={180}
          goal={goal}
          slices={entries.map((entry) => ({
            id: entry.id,
            picture: entry.portion.picture,
            value: valueOf(entry.portion, nutrient) ?? 0,
          }))}
        />
        <DayText variant="cardTitle">
          {goal
            ? `${totalLabel(total)} of ${wholeNumber(goal)} ${unit}`
            : `${totalLabel(total)} ${unit}`}
        </DayText>
        <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
          {!entries.length
            ? 'Every food becomes a piece of this plate.'
            : !goal
              ? 'No goal, so the plate only shows which foods it came from.'
              : total.value < goal
                ? 'The empty part is what is left.'
                : 'Your plate is full.'}
        </DayText>
      </View>
      <View>
        {sorted.map((entry, index) => {
          const value = valueOf(entry.portion, nutrient);
          return (
            <FoodRow
              key={entry.id}
              first={index === 0}
              picture={entry.portion.picture}
              title={entry.portion.name}
              lines={[`${minuteLabel(entry.eaten_minute)} · ${amountLabel(entry.portion)}`]}
              trailing={
                <DayText variant="label">
                  {value === null ? '?' : `${wholeNumber(value)} ${unit}`}
                </DayText>
              }
            />
          );
        })}
      </View>
      <DayText variant="label" accessibilityRole="header">
        Last 7 days
      </DayText>
      <Bars days={days} entries={week} nutrient={nutrient} goal={goal} />
    </>
  );
}

function AllNumbers({
  entries,
  settings,
  onNutrient,
}: {
  entries: readonly FoodEntry[];
  settings: FoodSettings;
  onNutrient: (nutrient: Nutrient) => void;
}) {
  const shown = allNutrients.filter(
    (nutrient) => nutrient !== 'calories' || !settings.are_calories_hidden,
  );
  return (
    <>
      <RowCard>
        {shown.map((nutrient, index) => {
          const { name, unit } = nutrientWords[nutrient];
          const goal = goalOf(settings, nutrient);
          return (
            <Row
              key={nutrient}
              title={name}
              line={goal ? `Goal ${wholeNumber(goal)} ${unit}` : 'No goal'}
              value={`${totalLabel(totalOf(portionsOf(entries), nutrient))} ${unit}`}
              last={index === shown.length - 1}
              onPress={() => onNutrient(nutrient)}
            />
          );
        })}
      </RowCard>
      <DayText variant="support" color="textSecondary">
        Tap one to see which foods it came from. Estimates, not medical advice.
      </DayText>
    </>
  );
}

function NameMeal({
  meal,
  onSave,
}: {
  meal: Meal;
  onSave: (name: string, meal: Meal) => Promise<string | undefined>;
}) {
  const [name, setName] = useState(`My ${mealNames[meal].toLowerCase()}`);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const save = async () => {
    setBusy(true);
    setProblem(await onSave(name.trim(), meal));
    setBusy(false);
  };
  return (
    <>
      <TextField
        label="Name"
        formField
        selectTextOnFocus
        value={name}
        maxLength={40}
        error={problem}
        onChangeText={setName}
      />
      <Action
        kind="primary"
        label="Save meal"
        busy={busy}
        disabled={!name.trim()}
        onPress={() => void save()}
      />
    </>
  );
}
