import { useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  Chip,
  DayText,
  Icon,
  TextField,
  daylightSizes,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Action } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { minuteLabel } from '../logic/day';
import { gramsOf, milliForGrams, quantityLabel, readAmount, wholeNumber } from '../logic/numbers';
import type { FoodPortion, Meal } from '../types';
import { Facts } from './Facts';
import { FoodPicture } from './FoodPicture';
import { MealChips } from './MealChips';
import { SheetTop } from './SheetTop';
import { fromWords } from './words';

export type Eaten = { meal: Meal; minute: number; note: string | null };
const QUARTER = 15;
const LAST_MINUTE = 1439;

/** One food: how much, and for logged food also the meal, the time and a note. */
export function PortionSheet({
  portion,
  eaten,
  hideCalories,
  favorite,
  onFavorite,
  onCorrect,
  onSave,
  onDelete,
  deleteLabel = 'Delete',
  onClose,
}: {
  /** Nothing keeps the sheet closed. */
  portion?: FoodPortion;
  eaten?: Eaten;
  hideCalories: boolean;
  favorite?: boolean;
  onFavorite?: () => void;
  /** The pack at home says something else. */
  onCorrect?: () => void;
  onSave: (portion: FoodPortion, eaten?: Eaten) => void;
  onDelete?: () => void;
  deleteLabel?: string;
  onClose: () => void;
}) {
  // The words stay while the sheet leaves.
  const [kept, setKept] = useState(portion);
  if (portion && portion !== kept) setKept(portion);
  return kept ? (
    <Open
      key={`${kept.name}-${Boolean(portion)}`}
      visible={Boolean(portion)}
      {...{ eaten, hideCalories, favorite, onFavorite, onCorrect }}
      {...{ onSave, onDelete, deleteLabel, onClose }}
      portion={kept}
    />
  ) : null;
}

function Open({
  visible,
  portion,
  eaten,
  hideCalories,
  favorite = false,
  onFavorite,
  onCorrect,
  onSave,
  onDelete,
  deleteLabel,
  onClose,
}: Omit<Parameters<typeof PortionSheet>[0], 'portion'> & {
  visible: boolean;
  portion: FoodPortion;
}) {
  const { colors } = useTheme().daylight;
  const [inGrams, setInGrams] = useState(portion.is_in_grams);
  const [milli, setMilli] = useState(portion.quantity_milli);
  const label = (quantity: number, grams: boolean) =>
    grams
      ? String(gramsOf({ quantity_milli: quantity, unit_milligrams: portion.unit_milligrams }))
      : quantityLabel(quantity);
  const [text, setText] = useState(() => label(milli, inGrams));
  const [when, setWhen] = useState(eaten);
  const value = readAmount(text);
  const next =
    value === undefined
      ? undefined
      : inGrams
        ? milliForGrams(value, portion.unit_milligrams!)
        : Math.round(value * 1000);
  const wrong = next === undefined || next < 1 || next >= 1_000_000;
  const changed: FoodPortion = {
    ...portion,
    quantity_milli: wrong ? milli : next,
    is_in_grams: inGrams,
  };
  const choose = (grams: boolean) => {
    if (grams === inGrams) return;
    // Two cups become 480 grams, not 2 grams.
    const same = wrong ? milli : next;
    const rounded = grams ? same : Math.max(250, Math.round(same / 250) * 250);
    setMilli(rounded);
    setInGrams(grams);
    setText(label(rounded, grams));
  };
  return (
    <BottomSheet
      visible={visible}
      glass
      dismissOnBackdrop
      accessibilityLabel={portion.name}
      onRequestClose={onClose}
      header={<SheetTop title={portion.name} onClose={onClose} />}
      footer={
        <View style={{ gap: 10 }}>
          <Action
            kind="primary"
            label="Done"
            disabled={wrong}
            onPress={() => onSave(changed, when && { ...when, note: when.note?.trim() || null })}
          />
          {onDelete ? <Action kind="danger" label={deleteLabel!} onPress={onDelete} /> : null}
        </View>
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <FoodPicture picture={portion.picture} size={48} />
        <DayText variant="support" color="textSecondary" style={{ flex: 1 }}>
          {portion.unit_milligrams === null
            ? `Counted in ${portion.unit_name_many}`
            : `1 ${portion.unit_name} is about ${wholeNumber(portion.unit_milligrams / 1000)} g`}
        </DayText>
        {onFavorite ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'}
            accessibilityState={{ selected: favorite }}
            onPress={onFavorite}
            radius={22}
            style={{
              width: daylightSizes.minTouchTarget,
              height: daylightSizes.minTouchTarget,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: favorite ? colors.accentSoft : colors.surfaceMuted,
            }}
          >
            <Icon
              name="star"
              size={21}
              strokeWidth={favorite ? 2.6 : 1.9}
              color={favorite ? 'accentStrong' : 'textSecondary'}
            />
          </Touch>
        ) : null}
      </View>
      <Facts portions={[changed]} hideCalories={hideCalories} />
      <TextField
        label="Amount"
        formField
        keyboardType="decimal-pad"
        selectTextOnFocus
        value={text}
        maxLength={7}
        onChangeText={setText}
        error={wrong ? 'Please use a number, for example 1.5.' : undefined}
      />
      {portion.unit_milligrams === null ? null : (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Unit"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
        >
          <Chip
            role="radio"
            label={portion.unit_name}
            selected={!inGrams}
            onPress={() => choose(false)}
          />
          <Chip role="radio" label="gram" selected={inGrams} onPress={() => choose(true)} />
        </View>
      )}
      {when ? (
        <>
          <MealChips meal={when.meal} onMeal={(meal) => setWhen({ ...when, meal })} />
          <TimeStep minute={when.minute} onChange={(minute) => setWhen({ ...when, minute })} />
          <TextField
            label="Note"
            placeholder="Ate out"
            formField
            value={when.note ?? ''}
            maxLength={120}
            onChangeText={(note) => setWhen({ ...when, note })}
          />
        </>
      ) : null}
      <DayText variant="support" color="textSecondary">
        {`Estimate. ${fromWords[portion.numbers_from]}`}
      </DayText>
      {onCorrect ? (
        <Action icon="edit" kind="dashed" label="My pack says something else" onPress={onCorrect} />
      ) : null}
    </BottomSheet>
  );
}

/** A quarter of an hour earlier or later. The clock can't open on top of a sheet. */
function TimeStep({ minute, onChange }: { minute: number; onChange: (minute: number) => void }) {
  const { colors } = useTheme().daylight;
  const go = (by: 1 | -1) => {
    const quarters = minute / QUARTER;
    const next = (by === 1 ? Math.floor(quarters) + 1 : Math.ceil(quarters) - 1) * QUARTER;
    onChange(Math.min(LAST_MINUTE, Math.max(0, next)));
  };
  const button = (by: 1 | -1) => (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={by === 1 ? '15 minutes later' : '15 minutes earlier'}
      onPress={() => go(by)}
      radius={24}
      style={{
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceMuted,
      }}
    >
      <Icon name={by === 1 ? 'plus' : 'minus'} size={18} strokeWidth={2.2} />
    </Touch>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <DayText variant="label" style={{ flex: 1 }}>
        Time
      </DayText>
      {button(-1)}
      <DayText
        variant="label"
        accessibilityLiveRegion="polite"
        style={{ minWidth: 78, textAlign: 'center', fontVariant: ['tabular-nums'] }}
      >
        {minuteLabel(minute)}
      </DayText>
      {button(1)}
    </View>
  );
}
