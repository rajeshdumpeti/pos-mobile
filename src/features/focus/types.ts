import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];
export type FocusView = Schemas['FocusResponse'];
export type SaveRoundBody = Schemas['SaveFocusRoundRequest'];
