import { useMemo, useState } from 'react';
import { ModalGlassField } from '@/design-system/daylight';
import { Action } from '@/features/workout/components/parts';
import { defaultWeightUnit } from '@/features/workout/logic/units';
import { Scaffold } from './components/Scaffold';
import { TourPage, isTour, tourWords } from './components/tour';
import { buildFeatures } from './logic/features';
import { lifePartsFor, tourFor } from './logic/steps';
import type { UnitSystem } from './types';

/** The tour again, from Profile. It changes no answers and sends nothing. */
export function TourScreen({ unit, onClose }: { unit?: UnitSystem; onClose: () => void }) {
  const features = useMemo(buildFeatures, []);
  const pages = tourFor(features).filter(isTour);
  const [at, setAt] = useState(0);
  const page = pages[at]!;
  const last = at === pages.length - 1;
  return (
    <ModalGlassField>
      <Scaffold
        page={page}
        {...tourWords[page]}
        at={at + 1}
        of={pages.length}
        onBack={() => (at ? setAt(at - 1) : onClose())}
        side={{ label: 'Close', onPress: onClose }}
        foot={
          <Action
            kind="primary"
            label={last ? 'Done' : 'Continue'}
            onPress={() => (last ? onClose() : setAt(at + 1))}
          />
        }
      >
        <TourPage
          page={page}
          parts={lifePartsFor(features, [])}
          unit={unit ?? (defaultWeightUnit() === 'lb' ? 'imperial' : 'metric')}
        />
      </Scaffold>
    </ModalGlassField>
  );
}
