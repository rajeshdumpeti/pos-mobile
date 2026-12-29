import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/design-system/theme';
import { bodyFor, isSeenFromBehind } from '../logic/body';
import type { Area } from '../types';

const boxes = { upper: '12 4 96 96', legs: '14 92 92 92', whole: '-32 0 184 184' } as const;

/**
 * Our own picture of the body: the trained part is lit. It shows which part, never how to do the
 * exercise. Decorative: the row beside it says the name.
 */
export function BodyPicture({ areas, size = 46 }: { areas: readonly Area[]; size?: number }) {
  const { colors } = useTheme().daylight;
  const body = bodyFor(areas);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`body-${body.kind === 'body' ? [...body.lit].join('-') : body.kind}`}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.31,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: colors.surfaceMuted,
      }}
    >
      {body.kind === 'cardio' ? (
        <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 96 96">
          <Path
            fill={colors.accent}
            d="M48 82C20 63 12 48 12 34c0-12 9-20 19-20 8 0 14 4 17 10 3-6 9-10 17-10 10 0 19 8 19 20 0 14-8 29-36 48z"
          />
          <Path
            d="M14 48h20l7-14 11 26 7-12h23"
            fill="none"
            stroke={colors.surfaceMuted}
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ) : body.kind === 'own' ? (
        <Svg width={size * 0.7} height={size * 0.7} viewBox="0 0 96 96">
          <Path
            fill={colors.accent}
            d="M48 10l11.5 24.2 26.5 3.4-19.5 18.3 5 26.3L48 69.3 24.5 82.2l5-26.3L10 37.6l26.5-3.4z"
          />
        </Svg>
      ) : (
        <Svg width={size * 0.96} height={size * 0.96} viewBox={boxes[body.view]}>
          <Figure lit={body.lit} withArms={body.view !== 'legs'} />
        </Svg>
      )}
    </View>
  );
}

/** The same shape again on the other side. */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <G transform="matrix(-1 0 0 1 120 0)">{children}</G>
  </>
);

function Figure({ lit, withArms }: { lit: ReadonlySet<Area>; withArms: boolean }) {
  const { colors } = useTheme().daylight;
  const quiet = colors.textSecondary;
  const skin = { fill: quiet, opacity: 0.36 };
  const part = (area: Area) =>
    lit.has(area) ? { fill: colors.accent } : { fill: quiet, opacity: 0.3 };
  return (
    <>
      <Circle {...skin} cx={60} cy={19} r={11.5} />
      <Path
        {...skin}
        d="M54 32h12v5q9 0 14 2.5l1 22.5q-4 14-5 26l3 13H41l3-13q-1-12-5-26l1-22.5q5-2.5 14-2.5z"
      />
      <Both>
        <Path {...skin} d="M42 102h17v6l-1 34-3 40H45l-1-40q-5-20-2-40z" />
        {withArms ? <Path {...skin} d="M24 74q5 2 9 1.5l-3 24.5q-3 4-7 0z" /> : null}
        <Path {...part('shoulders')} d="M38 38q-11 1-12 16 7 2 11-3 2-7 1-13z" />
        <Path {...part('arms')} d="M25.5 56q6 2 11-1 1 9-4 17-5 1-9-1-1-8 2-15z" />
        <Path {...part('legs')} d="M44 107q7-3 13 1l-1 28q-5 5-9 0-6-16-3-29z" />
        <Path {...part('legs')} d="M46 146q5-3 9 0l-2 24q-3 3-5 0-4-13-2-24z" />
      </Both>
      {isSeenFromBehind(lit) ? (
        <>
          <Path fill={colors.accent} d="M60 38l11 5-11 16-11-16z" />
          <Both>
            <Path fill={colors.accent} d="M46 45l12 17v26q-10-5-15-23 0-13 3-20z" />
          </Both>
        </>
      ) : (
        <>
          <Both>
            <Path {...part('chest')} d="M59 43v16q-9 6-16-1-2-8 2-15 7-3 14 0z" />
          </Both>
          {[64, 73, 82].flatMap((y) =>
            [50, 61].map((x) => (
              <Rect
                key={`${x}-${y}`}
                {...part('core')}
                x={x}
                y={y}
                width={9}
                height={7.5}
                rx={2.5}
              />
            )),
          )}
        </>
      )}
    </>
  );
}
