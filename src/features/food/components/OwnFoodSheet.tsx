import { useState } from 'react';
import { BottomSheet, Banner, DayText, TextField } from '@/design-system/daylight';
import { Action } from '@/features/workout/components/parts';
import { randomId } from '@/lib/ids/randomId';
import { allNutrients, nutrientWords, valueOf } from '../logic/numbers';
import type { Food, FoodNutrients, Nutrient, OwnFood } from '../types';
import { SheetTop } from './SheetTop';

const most: Record<Nutrient, number> = {
  calories: 5000,
  protein: 500,
  carbs: 500,
  fat: 500,
  fiber: 200,
};
type Texts = Record<Nutrient, string>;
const empty: Texts = { calories: '', protein: '', carbs: '', fat: '', fiber: '' };

const plain = (value: number | null) => (value === null ? '' : String(Math.round(value * 10) / 10));
const textsOf = ({ nutrients }: Food): Texts => {
  const one = (nutrient: Nutrient) => plain(valueOf({ nutrients, quantity_milli: 1000 }, nutrient));
  return {
    calories: one('calories'),
    protein: one('protein'),
    carbs: one('carbs'),
    fat: one('fat'),
    fiber: one('fiber'),
  };
};

/** Nothing typed is "not known" and never zero. `undefined` means that it can't be read. */
function thousandths(text: string, limit: number): number | null | undefined {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  const value = /^\d{1,4}(\.\d{1,2})?$/.test(clean) ? Number(clean) : undefined;
  return value === undefined || value > limit ? undefined : Math.round(value * 1000);
}

/** Copy it from the label once, and POS remembers it. */
export function OwnFoodSheet({
  name: start,
  like,
  hideCalories,
  onSave,
  onClose,
}: {
  name: string;
  /** A packaged food to correct. Only what is different has to be typed. */
  like?: Food;
  hideCalories: boolean;
  /** Answers with what went wrong, or nothing. */
  onSave: (food: OwnFood) => Promise<string | undefined>;
  onClose: () => void;
}) {
  // The same ID on every try, so it is never saved twice.
  const [id] = useState(randomId);
  const [name, setName] = useState(start.charAt(0).toUpperCase() + start.slice(1));
  const [unit, setUnit] = useState(like?.one ?? 'serving');
  const [weight, setWeight] = useState(() =>
    plain(like?.unitMilligrams ? like.unitMilligrams / 1000 : null),
  );
  const [texts, setTexts] = useState(() => (like ? textsOf(like) : empty));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const shown = allNutrients.filter((nutrient) => nutrient !== 'calories' || !hideCalories);
  const read = (nutrient: Nutrient) => thousandths(texts[nutrient], most[nutrient]);
  const grams = thousandths(weight, 5000);
  const wrong =
    !name.trim() ||
    !unit.trim() ||
    grams === undefined ||
    grams === 0 ||
    shown.some((nutrient) => read(nutrient) === undefined);
  const save = async () => {
    const nutrients: FoodNutrients = {
      energy_calories: read('calories') ?? null,
      protein_milligrams: read('protein') ?? null,
      carbs_milligrams: read('carbs') ?? null,
      fat_milligrams: read('fat') ?? null,
      fiber_milligrams: read('fiber') ?? null,
    };
    setBusy(true);
    const failed = await onSave({
      id,
      name: name.trim(),
      unit_name: unit.trim(),
      unit_milligrams: grams ?? null,
      nutrients,
    });
    setBusy(false);
    setProblem(failed);
  };
  return (
    <BottomSheet
      visible
      glass
      accessibilityLabel="My own food"
      onRequestClose={busy ? undefined : onClose}
      header={<SheetTop title="My own food" onClose={onClose} />}
      footer={
        <>
          {problem ? <Banner variant="error" alert message={problem} /> : null}
          <Action
            kind="primary"
            label="Save and add"
            busy={busy}
            disabled={wrong}
            onPress={() => void save()}
          />
        </>
      }
    >
      <TextField label="Name" formField value={name} maxLength={80} onChangeText={setName} />
      <TextField
        label="One portion is a"
        placeholder="serving, slice, cup"
        formField
        autoCapitalize="none"
        value={unit}
        maxLength={24}
        onChangeText={setUnit}
      />
      <TextField
        label="Its weight, g"
        placeholder="Not known"
        formField
        keyboardType="decimal-pad"
        value={weight}
        maxLength={7}
        error={
          grams === undefined || grams === 0 ? 'Please use a number, or leave it empty.' : undefined
        }
        onChangeText={setWeight}
      />
      {shown.map((nutrient) => (
        <TextField
          key={nutrient}
          label={`${nutrientWords[nutrient].name}, ${nutrientWords[nutrient].unit}`}
          placeholder="Not known"
          formField
          keyboardType="decimal-pad"
          value={texts[nutrient]}
          maxLength={7}
          error={
            read(nutrient) === undefined
              ? 'Please check this number, or leave it empty.'
              : undefined
          }
          onChangeText={(text) => setTexts((old) => ({ ...old, [nutrient]: text }))}
        />
      ))}
      <DayText variant="support" color="textSecondary">
        {`${like ? 'Change what is different on your pack' : 'Copy it from the label once'}, and POS remembers it as your own food. Leave empty what you don’t know. Then the total says “≥”, never a wrong zero.`}
      </DayText>
    </BottomSheet>
  );
}
