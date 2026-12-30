import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import {
  Banner,
  DayScreen,
  DayText,
  GlassCard,
  SegmentedControl,
  TextField,
  daylightHaptics,
  useConfirm,
} from '@/design-system/daylight';
import { NativePicker } from '@/features/today/NativePicker';
import { pickerDate, wallClock, wallTimeCandidates } from '@/features/today/presentation';
import { Action, BottomBar, PageHeader, Row, RowCard } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { useAfterSheet } from '@/features/workout/components/useAfterSheet';
import { minutesOf, timeOf } from '@/features/workout/logic/clock';
import { addDays, longDate } from '@/features/workout/logic/dates';
import { randomId } from '@/lib/ids/randomId';
import { routes, useSafeNavigation } from '@/navigation';
import { useFood } from '../FoodContext';
import { AmountStep } from '../components/AmountStep';
import { FoodRow, numbersLine } from '../components/FoodRow';
import { MealChips } from '../components/MealChips';
import { OwnFoodSheet } from '../components/OwnFoodSheet';
import { PortionSheet } from '../components/PortionSheet';
import { SmallButton } from '../components/SmallButton';
import { VoiceSheet } from '../components/VoiceSheet';
import { allFoods, everyday, foodFor } from '../foods/catalog';
import { mealAt, mealNames, meals, minuteLabel, timeFor } from '../logic/day';
import {
  amountLabel,
  foodFromOwn,
  gramsOf,
  milliForGrams,
  portionOf,
  totalLabel,
  totalOf,
} from '../logic/numbers';
import { offerFromPortion, offerOf, recentFoods, type Offer } from '../logic/recent';
import { isPackaged } from '../logic/packaged';
import { indexOf, searchFoods } from '../logic/search';
import type { SaidMeal } from '../logic/say';
import type { Food, FoodEntry, Meal, Picked, SavedMeal } from '../types';
import { usePackagedFoods } from '../usePackagedFoods';

const tabs = [
  { key: 'recent', label: 'Recent', accessibilityLabel: 'Recent foods' },
  { key: 'favorites', label: 'Favorites', accessibilityLabel: 'Favorite foods' },
  { key: 'meals', label: 'My meals' },
  { key: 'all', label: 'A to Z', accessibilityLabel: 'Everyday foods from A to Z' },
] as const;
type Tab = (typeof tabs)[number]['key'];
/** How far back food can be added. */
const DAYS_BACK = 30;
/** So the next group is never far away. */
const AT_FIRST = 6;

const pickedFrom = (offer: Offer, source: Picked['source']): Picked => ({
  id: randomId(),
  ...offer,
  source,
});
const portionOfPicked = (picked: Picked) =>
  portionOf(picked.food, picked.quantityMilli, picked.inGrams);

/** The same amount of a corrected food. 40 grams stay 40 grams, also when one bar weighs less. */
const withFood = (picked: Picked, food: Food): Picked => {
  const grams = gramsOf(portionOfPicked(picked));
  return picked.inGrams && grams && food.unitMilligrams
    ? { ...picked, food, quantityMilli: milliForGrams(grams, food.unitMilligrams) }
    : { ...picked, food, inGrams: false };
};

/** Search, say or pick foods into a basket. Only Add saves them, all at once. */
export function AddFoodScreen() {
  const params = useLocalSearchParams<{
    meal?: string;
    date?: string;
    say?: string;
    pick?: string;
  }>();
  const navigation = useSafeNavigation();
  const { off, today, zone, now, overview, entries: week, add, ...food } = useFood();
  const date =
    params.date &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.date) &&
    params.date <= today &&
    params.date >= addDays(today, -DAYS_BACK)
      ? params.date
      : today;
  const isToday = date === today;
  const [meal, setMeal] = useState<Meal>(
    () => meals.find((one) => one === params.meal) ?? mealAt(isToday ? now() : 750),
  );
  const [minute, setMinute] = useState(() => timeFor(meal, now(), isToday));
  const [basket, setBasket] = useState<Picked[]>(() => {
    const idea = params.pick ? foodFor(params.pick) : undefined;
    return idea ? [pickedFrom(offerOf(idea), 'search')] : [];
  });
  const [checking, setChecking] = useState(basket.length > 0);
  const [tab, setTab] = useState<Tab>('recent');
  const [text, setText] = useState('');
  const [talking, setTalking] = useState(params.say === '1');
  const [unknown, setUnknown] = useState<string[]>([]);
  const [writing, setWriting] = useState(false);
  const [correcting, setCorrecting] = useState<Picked>();
  const [editing, setEditing] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const { ask, dialog } = useConfirm();
  const afterSheet = useAfterSheet();

  const settings = overview?.settings;
  // Without the settings nobody knows whether calories should be hidden, so they are.
  const hideCalories = settings?.are_calories_hidden ?? true;
  const own = overview?.own_foods;
  const mine = useMemo(() => (own ?? []).map(foodFromOwn), [own]);
  const usual = useMemo(() => [...mine, ...everyday], [mine]);
  const words = text.trim().replace(/\s+/g, ' ');
  // The long list is only made once somebody searches, and typing never waits for the results.
  const searching = words.length > 0;
  const index = useMemo(
    () => (searching ? indexOf([...usual, ...allFoods()]) : []),
    [searching, usual],
  );
  const wanted = useDeferredValue(words);
  const found = useMemo(() => searchFoods(index, wanted), [index, wanted]);
  const packaged = usePackagedFoods(words);
  if (off) return <Redirect href={routes.app.life} />;

  const back = () => navigation.backOrReplace(routes.app.index);
  const leave = () =>
    checking
      ? setChecking(false)
      : basket.length
        ? ask({
            title: 'Leave without adding?',
            body: `${basket.length} ${basket.length === 1 ? 'food is' : 'foods are'} not added yet.`,
            action: 'Leave',
            keep: 'Stay',
            run: () => undefined,
            after: back,
          })
        : back();
  const chooseMeal = (next: Meal) => {
    setMeal(next);
    setMinute(timeFor(next, now(), isToday));
  };
  const put = (offers: readonly Offer[], source: Picked['source']) => {
    daylightHaptics.lightImpact();
    setBasket((old) => [...old, ...offers.map((offer) => pickedFrom(offer, source))]);
  };
  const setAmount = (id: string, quantityMilli: number) => {
    const next = basket.flatMap((one) =>
      one.id !== id ? [one] : quantityMilli < 1 ? [] : [{ ...one, quantityMilli }],
    );
    setBasket(next);
    if (!next.length) setChecking(false);
  };
  const heard = (said: SaidMeal) => {
    setTalking(false);
    put(said.foods, 'voice');
    setUnknown(said.unknown);
    if (said.meal) chooseMeal(said.meal);
    setChecking(true);
  };
  const look = (words: string) => {
    setTalking(false);
    setUnknown((old) => old.filter((one) => one !== words));
    setChecking(false);
    setText(words);
  };
  const save = () => {
    add(
      basket.map((picked): FoodEntry => ({
        id: picked.id,
        local_date: date,
        meal,
        eaten_minute: minute,
        portion: portionOfPicked(picked),
        source: picked.source,
        note: null,
      })),
    );
    back();
  };

  const row = (offer: Offer, index: number) => {
    const picked = basket.find((one) => one.food.reference === offer.food.reference);
    const portion = picked
      ? portionOfPicked(picked)
      : portionOf(offer.food, offer.quantityMilli, offer.inGrams);
    return (
      <FoodRow
        key={offer.food.reference}
        first={index === 0}
        picture={offer.food.picture}
        title={offer.food.name}
        lines={[
          [offer.food.note, amountLabel(portion)].filter(Boolean).join(' · '),
          numbersLine(portion, hideCalories),
        ]}
        onPress={() => {
          if (picked) return setEditing(picked.id);
          const next = pickedFrom(offer, 'search');
          setBasket([...basket, next]);
          setEditing(next.id);
        }}
        trailing={
          picked ? (
            <AmountStep
              portion={portion}
              onChange={(milli) => setAmount(picked.id, milli)}
              onOpen={() => setEditing(picked.id)}
            />
          ) : (
            <SmallButton label={`Add ${offer.food.name}`} onPress={() => put([offer], 'search')} />
          )
        }
      />
    );
  };
  const list = (title: string, offers: readonly Offer[]) =>
    offers.length ? (
      <Group key={title} title={title}>
        {offers.map(row)}
      </Group>
    ) : null;
  const some = (title: string, foods: readonly Food[]) =>
    foods.length ? (
      <LongGroup key={`${title}-${wanted}`} title={title} rows={foods.map(offerOf).map(row)} />
    ) : null;

  const offers = (foods: readonly Food[]) => foods.map(offerOf);
  const edited = basket.find((one) => one.id === editing);
  const name = mealNames[meal].toLowerCase();
  const favorites = settings?.favorites ?? [];
  const portions = basket.map(portionOfPicked);
  const total = (nutrient: 'calories' | 'protein' | 'carbs' | 'fiber') =>
    totalLabel(totalOf(portions, nutrient));

  const results = words ? (
    <>
      {some(
        'My foods',
        found.filter((one) => one.mine),
      )}
      {some(
        'Foods',
        found.filter((one) => !one.mine),
      )}
      {some('Packaged foods', packaged.foods)}
      {packaged.state === 'looking' && !packaged.foods.length ? (
        <Quiet text="Looking for packaged foods…" />
      ) : packaged.state === 'offline' ? (
        <Quiet text="No signal. Packaged foods need one, all others work." />
      ) : packaged.state === 'failed' ? (
        <Banner
          variant="notice"
          message="Packaged foods did not load."
          actionLabel="Try again"
          onAction={packaged.retry}
        />
      ) : null}
      {found.length ||
      packaged.foods.length ||
      packaged.state === 'looking' ||
      packaged.state === 'failed' ? null : (
        <DayText color="textSecondary" style={{ paddingHorizontal: 4 }}>
          Nothing found. Try another word, or add it as your own food.
        </DayText>
      )}
      <Action
        icon="plus"
        kind="dashed"
        label={`${found.length || packaged.foods.length ? 'Not here? ' : ''}Add “${words}” as my own food`}
        onPress={() => setWriting(true)}
      />
    </>
  ) : tab === 'recent' ? (
    (list(`You often have this for ${name}`, recentFoods(week, meal, own ?? [])) ?? (
      <Empty text="Foods you add show here, so next time it is one tap." />
    ))
  ) : tab === 'favorites' ? (
    (list(
      'Your favorites',
      offers(
        favorites.flatMap(
          (one) => mine.find((item) => item.reference === one) ?? foodFor(one) ?? [],
        ),
      ),
    ) ?? <Empty text="Open a food and tap the star. Then you find it here." />)
  ) : tab === 'meals' ? (
    overview?.saved_meals.length ? (
      <Group title="My meals">
        {overview.saved_meals.map((saved, index) => (
          <SavedMealRow
            key={saved.id}
            saved={saved}
            first={index === 0}
            onAdd={() => {
              put(
                saved.items.map((item) => offerFromPortion(item, own ?? [])),
                'again',
              );
              setChecking(true);
            }}
            onDelete={() =>
              ask({
                title: `Delete ${saved.name}?`,
                body: 'Food you already logged stays.',
                action: 'Delete',
                run: () => food.deleteMeal(saved.id),
              })
            }
          />
        ))}
      </Group>
    ) : (
      <Empty text="On the Food page, tap a meal and choose “Save as my meal”." />
    )
  ) : (
    list('Everyday foods', offers([...usual].sort((a, b) => a.name.localeCompare(b.name))))
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <View style={{ flex: 1 }}>
        <DayScreen key={checking ? 'check' : 'find'} tabBar={false} testID="food-add">
          <PageHeader
            title={checking ? 'Is this right?' : 'Add food'}
            line={isToday ? undefined : longDate(date)}
            onBack={leave}
            trailing={
              checking ? null : (
                <SmallButton icon="mic" label="Say what you ate" onPress={() => setTalking(true)} />
              )
            }
          />
          {problem ? <Banner variant="error" alert message={problem} /> : null}
          {checking ? (
            <>
              {unknown.map((one) => (
                <Banner
                  key={one}
                  variant="notice"
                  message={`I did not find “${one}”.`}
                  actionLabel="Search"
                  onAction={() => look(one)}
                />
              ))}
              <GlassCard style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
                {basket.map((picked, index) => {
                  const portion = portionOfPicked(picked);
                  return (
                    <FoodRow
                      key={picked.id}
                      first={index === 0}
                      picture={picked.food.picture}
                      title={picked.food.name}
                      lines={[amountLabel(portion), numbersLine(portion, hideCalories)]}
                      onPress={() => setEditing(picked.id)}
                      trailing={
                        <AmountStep
                          portion={portion}
                          onChange={(milli) => setAmount(picked.id, milli)}
                          onOpen={() => setEditing(picked.id)}
                        />
                      }
                    />
                  );
                })}
              </GlassCard>
              <MealChips meal={meal} onMeal={chooseMeal} />
              <RowCard>
                <Row
                  icon="clock"
                  title={minuteLabel(minute)}
                  line="When you ate it"
                  spoken={`Time, ${minuteLabel(minute)}. Change it`}
                  last
                  onPress={() => setPicking(true)}
                />
              </RowCard>
            </>
          ) : (
            <>
              <TextField
                label="Search food"
                placeholder="Burger, oatmeal, protein bar"
                formField
                value={text}
                maxLength={60}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                clearButtonMode="while-editing"
                onChangeText={setText}
              />
              {words ? null : (
                <SegmentedControl options={tabs} selectedKey={tab} onSelect={setTab} />
              )}
              {results}
            </>
          )}
          <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
            Estimates. Always check the label if you have an allergy.
          </DayText>
        </DayScreen>
      </View>
      {basket.length ? (
        <BottomBar>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={
              checking ? 'More food' : `${basket.length} chosen for ${name}. Check them`
            }
            onPress={() => setChecking(!checking)}
            radius={14}
            style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10 }}
          >
            <View style={{ flex: 1 }}>
              <DayText variant="label">
                {`${basket.length} ${basket.length === 1 ? 'food' : 'foods'} for ${name}`}
              </DayText>
              <DayText variant="support" color="textSecondary">
                {`${hideCalories ? '' : `${total('calories')} kcal · `}P ${total('protein')} · C ${total('carbs')} · Fiber ${total('fiber')} g`}
              </DayText>
            </View>
            <DayText variant="buttonCompact" color="accentStrong">
              {checking ? 'More food' : 'Check'}
            </DayText>
          </Touch>
          <Action kind="primary" label={`Add to ${name}, ${minuteLabel(minute)}`} onPress={save} />
        </BottomBar>
      ) : null}
      {talking ? (
        <VoiceSheet
          foods={usual}
          meal={meal}
          onHeard={heard}
          onSearch={look}
          onClose={() => setTalking(false)}
        />
      ) : null}
      {writing ? (
        <OwnFoodSheet
          name={words}
          hideCalories={hideCalories}
          onSave={async (item) => {
            const failed = await food.saveOwnFood(item);
            if (failed) return failed;
            put([offerOf(foodFromOwn(item))], 'search');
            setWriting(false);
            setText('');
            return undefined;
          }}
          onClose={() => setWriting(false)}
        />
      ) : null}
      {correcting ? (
        <OwnFoodSheet
          name={correcting.food.name}
          like={correcting.food}
          hideCalories={hideCalories}
          onSave={async (item) => {
            const failed = await food.saveOwnFood(item);
            if (failed) return failed;
            setBasket((old) =>
              old.map((one) => (one.id === correcting.id ? withFood(one, foodFromOwn(item)) : one)),
            );
            setCorrecting(undefined);
            return undefined;
          }}
          onClose={() => setCorrecting(undefined)}
        />
      ) : null}
      <PortionSheet
        portion={edited && portionOfPicked(edited)}
        hideCalories={hideCalories}
        favorite={edited && favorites.includes(edited.food.reference)}
        onFavorite={
          settings &&
          edited &&
          /^(pos|usda|own):/.test(edited.food.reference) &&
          !isPackaged(edited.food.reference)
            ? () => {
                const { reference } = edited.food;
                void food
                  .saveSettings({
                    ...settings,
                    favorites: favorites.includes(reference)
                      ? favorites.filter((one) => one !== reference)
                      : [reference, ...favorites],
                  })
                  .then(setProblem);
              }
            : undefined
        }
        onCorrect={
          edited && isPackaged(edited.food.reference)
            ? () => {
                setEditing(undefined);
                afterSheet(() => setCorrecting(edited));
              }
            : undefined
        }
        onSave={(portion) => {
          setBasket((old) =>
            old.map((one) =>
              one.id === editing
                ? { ...one, quantityMilli: portion.quantity_milli, inGrams: portion.is_in_grams }
                : one,
            ),
          );
          setEditing(undefined);
        }}
        deleteLabel={edited?.food.mine ? 'Delete my food' : 'Leave it out'}
        onDelete={() => {
          setEditing(undefined);
          if (!edited) return;
          if (!edited.food.mine) return setAmount(edited.id, 0);
          afterSheet(() =>
            ask({
              title: `Delete ${edited.food.name}?`,
              body: 'It is gone from your own foods. What you already logged stays.',
              action: 'Delete',
              run: async () => {
                const failed = await food.deleteOwnFood(edited.food.reference.slice(4));
                if (!failed) setAmount(edited.id, 0);
                return failed;
              },
            }),
          );
        }}
        onClose={() => setEditing(undefined)}
      />
      {picking ? (
        <NativePicker
          mode="time"
          zone={zone}
          label="When did you eat it?"
          value={
            new Date(wallTimeCandidates(date, timeOf(minute), zone)[0] ?? pickerDate(date, zone))
          }
          onConfirm={(chosen) => setMinute(minutesOf(wallClock(chosen, zone)))}
          onConfirmWall={(wall) => setMinute(minutesOf(wall.clock))}
          onClose={() => setPicking(false)}
        />
      ) : null}
      {dialog}
    </KeyboardAvoidingView>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <DayText
        variant="label"
        color="textSecondary"
        accessibilityRole="header"
        style={{ paddingHorizontal: 4 }}
      >
        {title}
      </DayText>
      <GlassCard style={{ paddingHorizontal: 14, paddingVertical: 4 }}>{children}</GlassCard>
    </View>
  );
}
/** The first few, and the rest with one tap. */
function LongGroup({ title, rows }: { title: string; rows: readonly ReactNode[] }) {
  const [open, setOpen] = useState(false);
  const more = rows.length - AT_FIRST;
  return (
    <Group title={title}>
      {open || more < 2 ? rows : rows.slice(0, AT_FIRST)}
      {open || more < 2 ? null : (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={`Show ${more} more. ${title}`}
          onPress={() => setOpen(true)}
          radius={14}
          style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}
        >
          <DayText variant="buttonCompact" color="accentStrong">
            {`Show ${more} more`}
          </DayText>
        </Touch>
      )}
    </Group>
  );
}
function Quiet({ text }: { text: string }) {
  return (
    <DayText
      variant="support"
      color="textSecondary"
      accessibilityLiveRegion="polite"
      style={{ paddingHorizontal: 4 }}
    >
      {text}
    </DayText>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <DayText color="textSecondary" style={{ textAlign: 'center', padding: 20 }}>
      {text}
    </DayText>
  );
}
function SavedMealRow({
  saved,
  first,
  onAdd,
  onDelete,
}: {
  saved: SavedMeal;
  first: boolean;
  onAdd: () => void;
  onDelete: () => void;
}) {
  return (
    <FoodRow
      first={first}
      picture={saved.items[0]!.picture}
      title={saved.name}
      lines={[saved.items.map((item) => item.name).join(', ')]}
      trailing={
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <SmallButton icon="trash" label={`Delete ${saved.name}`} onPress={onDelete} />
          <SmallButton label={`Add ${saved.name}`} onPress={onAdd} />
        </View>
      }
    />
  );
}
