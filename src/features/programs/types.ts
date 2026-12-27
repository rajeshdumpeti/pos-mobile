import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];

export type ProgramsOverview = Schemas['ProgramsOverviewResponse'];
export type Program = Schemas['ProgramResponse'];
export type PastProgram = Schemas['PastProgramResponse'];
export type ProgramHabit = Schemas['HabitResponse'];
export type HabitTarget = Schemas['HabitTargetSchema'];
export type LoggableDay = Schemas['LoggableDayResponse'];
export type ProgramWeek = Schemas['WeekResponse'];
export type WeekDay = Schemas['WeekDayResponse'];
export type HabitKind = Schemas['HabitKind'];
export type HabitUnit = Schemas['HabitUnit'];
export type TargetKind = Schemas['TargetKind'];
export type TemplateCode = Schemas['TemplateCode'];
export type Mood = Schemas['Mood'];

export type CreateProgramBody = Schemas['CreateProgramRequest'];
export type EditProgramBody = Schemas['EditProgramRequest'];
export type LogDayBody = Schemas['LogDayRequest'];
