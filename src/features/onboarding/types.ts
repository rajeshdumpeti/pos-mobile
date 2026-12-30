import type { components } from '@/api/generated/schema';

type S = components['schemas'];
export type OnboardingResource = S['OnboardingResponse'];
export type OnboardingPatch = S['OnboardingPatchRequest'];
/** What one page saves. The version is added when it is sent. */
export type OnboardingChange = Omit<OnboardingPatch, 'expected_version'>;
export type AboutYou = OnboardingResource['about_you'];
export type AboutYouChange = NonNullable<OnboardingPatch['about_you']>;
export type AppPart = NonNullable<AboutYou['chosen_parts']>[number];
export type MainGoal = NonNullable<AboutYou['main_goal']>;
export type ActivityLevel = NonNullable<AboutYou['activity_level']>;
export type UnitSystem = NonNullable<OnboardingPatch['unit_system']>;
