import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';

import { Chip, DayText, useDaylightFonts } from '@/design-system/daylight';
import { ThemeModeOverride, useTheme } from '@/design-system/theme';
import { routes } from '@/navigation';

import { gallerySections } from './sections';

type GalleryMode = 'light' | 'dark' | 'both';
const modes: GalleryMode[] = ['light', 'dark', 'both'];

function parseMode(value: string | string[] | undefined): GalleryMode {
  const v = Array.isArray(value) ? value[0] : value;
  return modes.includes(v as GalleryMode) ? (v as GalleryMode) : 'both';
}

function Panel({ mode, sectionId }: { mode: 'light' | 'dark'; sectionId: string }) {
  const sections =
    sectionId === 'all' ? gallerySections : gallerySections.filter((s) => s.id === sectionId);
  return (
    <ThemeModeOverride mode={mode}>
      <PanelBody mode={mode} sections={sections} />
    </ThemeModeOverride>
  );
}

function PanelBody({
  mode,
  sections,
}: {
  mode: 'light' | 'dark';
  sections: typeof gallerySections;
}) {
  const { daylight } = useTheme();
  return (
    <View
      testID={`gallery-panel-${mode}`}
      style={{
        gap: daylight.spacing.xl,
        padding: daylight.spacing.screen,
        backgroundColor: daylight.colors.background,
      }}
    >
      <DayText variant="overline" color="accentStrong">
        {mode.toUpperCase()}
      </DayText>
      {sections.map((section) => (
        <View key={section.id} style={{ gap: daylight.spacing.sm }}>
          <DayText variant="title">{section.title}</DayText>
          {section.render()}
        </View>
      ))}
    </View>
  );
}

/**
 * Dev-only gallery of every Daylight Pro component, in light and dark. Not linked from anywhere;
 * open it with the URL `pos://dev/component-gallery`. Query parameters pick what is shown, which
 * the screenshot script uses: `mode` is light, dark or both; `section` is a section id or all;
 * `y` scrolls to that offset.
 */
export function ComponentGalleryScreen() {
  const params = useLocalSearchParams<{ mode?: string; section?: string; y?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const fontsReady = useDaylightFonts();
  if (!__DEV__) return <Redirect href={routes.app.index} />;

  const mode = parseMode(params.mode);
  const sectionParam = Array.isArray(params.section) ? params.section[0] : params.section;
  const sectionId = gallerySections.some((s) => s.id === sectionParam)
    ? (sectionParam as string)
    : 'all';
  const setParams = (next: { mode?: string; section?: string }) => router.setParams(next);

  if (!fontsReady) {
    return (
      <View
        accessibilityLabel="Loading fonts"
        style={{ flex: 1, backgroundColor: theme.daylight.colors.background }}
      />
    );
  }
  const showLight = mode === 'light' || mode === 'both';
  const showDark = mode === 'dark' || mode === 'both';
  return (
    <ThemeModeOverride mode={mode === 'dark' ? 'dark' : 'light'}>
      <GalleryChrome
        mode={mode}
        sectionId={sectionId}
        scrollY={Number(Array.isArray(params.y) ? params.y[0] : params.y) || 0}
        onMode={(m) => setParams({ mode: m })}
        onSection={(s) => setParams({ section: s })}
      >
        {showLight ? <Panel mode="light" sectionId={sectionId} /> : null}
        {showDark ? <Panel mode="dark" sectionId={sectionId} /> : null}
      </GalleryChrome>
    </ThemeModeOverride>
  );
}

function GalleryChrome({
  mode,
  sectionId,
  scrollY,
  onMode,
  onSection,
  children,
}: {
  mode: GalleryMode;
  sectionId: string;
  scrollY: number;
  onMode: (mode: GalleryMode) => void;
  onSection: (section: string) => void;
  children: React.ReactNode;
}) {
  const { daylight } = useTheme();
  const scroll = useRef<ScrollView>(null);
  // `y` lets the screenshot script reach every page of a long section by URL.
  useEffect(() => {
    const timer = setTimeout(() => scroll.current?.scrollTo({ y: scrollY, animated: false }), 150);
    return () => clearTimeout(timer);
  }, [scrollY, mode, sectionId]);
  return (
    <ScrollView
      ref={scroll}
      testID="component-gallery"
      style={{ flex: 1, backgroundColor: daylight.colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      stickyHeaderIndices={[0]}
    >
      <View
        style={{
          gap: daylight.spacing.xs,
          paddingTop: 56,
          paddingBottom: daylight.spacing.sm,
          paddingHorizontal: daylight.spacing.screen,
          backgroundColor: daylight.colors.background,
        }}
      >
        <DayText variant="heading">Component gallery</DayText>
        <DayText variant="caption" color="textSecondary">
          Dev only · Daylight Pro
        </DayText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: daylight.spacing.xs }}
        >
          {modes.map((m) => (
            <Chip
              key={m}
              label={m === 'both' ? 'Both' : m === 'light' ? 'Light' : 'Dark'}
              selected={mode === m}
              role="radio"
              onPress={() => onMode(m)}
            />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: daylight.spacing.xs }}
        >
          <Chip
            label="All"
            selected={sectionId === 'all'}
            role="radio"
            onPress={() => onSection('all')}
          />
          {gallerySections.map((s) => (
            <Chip
              key={s.id}
              label={s.title}
              selected={sectionId === s.id}
              role="radio"
              onPress={() => onSection(s.id)}
            />
          ))}
        </ScrollView>
      </View>
      {children}
    </ScrollView>
  );
}
