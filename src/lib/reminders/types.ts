/** Reminder contract shared by every module. Pure TypeScript: no React Native, no expo-notifications. */

export type ReminderType = {
  id: string;
  /** 'user' times come from the user; 'pos' times are chosen by POS and obey the quiet-hours policy. */
  timing: 'user' | 'pos';
  /** 'local' is delivered by the phone itself; 'push' is reserved for a later server route. */
  route: 'local' | 'push';
  defaultEnabled: boolean;
  settingsLabel: string;
};

/** Closed list of places a tap may open. Never a URL. */
export type ReminderTarget =
  | { screen: 'plan_item'; itemId: string }
  | { screen: 'plan_today' }
  | { screen: 'program' }
  | { screen: 'focus' }
  | { screen: 'training' }
  | { screen: 'food' }
  | { screen: 'today' };

export type ReminderTrigger =
  /** An exact UTC moment, ISO 8601. */
  | { kind: 'at'; instant: string }
  /** Every day at this hour and minute on the phone's local clock. */
  | { kind: 'daily'; hour: number; minute: number };

export type ReminderRequest = {
  typeId: string;
  entityId: string;
  trigger: ReminderTrigger;
  title: string;
  body: string;
  /** Shown instead of title and body when the user hides titles. */
  privateBody: string;
  target: ReminderTarget;
  /** The person turned the sound of this kind off. The message still comes. */
  silent?: boolean;
};

/** Half-open range of instants: from <= instant < to. ISO 8601. */
export type ReminderRange = { from: string; to: string };

/** The only data stored in a waiting notification. Never the title or body text. */
export type ReminderData = {
  v: 1;
  typeId: string;
  entityId: string;
  /** Normalised ISO instant for 'at' reminders, null for 'daily'. */
  instant: string | null;
  target: ReminderTarget;
};

/** What an adapter is asked to deliver. The engine has already chosen the visible text. */
export type DeliveryRequest = {
  title: string;
  body: string;
  trigger: ReminderTrigger;
  data: ReminderData;
  silent?: boolean;
};

export type PendingReminder = {
  id: string;
  kind: 'at' | 'daily';
  /** Readable from the waiting reminder's own data. Null for daily. */
  instant: string | null;
  typeId: string;
  entityId: string;
};

/** Adapters never throw; they report. */
export type AdapterResult = { ok: true } | { ok: false };
export type AdapterListResult = { ok: true; items: PendingReminder[] } | { ok: false };

export type DeliveryAdapter = {
  schedule(id: string, request: DeliveryRequest): Promise<AdapterResult>;
  cancel(id: string): Promise<AdapterResult>;
  listPending(): Promise<AdapterListResult>;
};

export type ReminderSettingsReader = {
  isTypeEnabled(type: ReminderType): boolean | Promise<boolean>;
  hideTitles(): boolean | Promise<boolean>;
};

export type ReminderReason =
  | 'unknown_type'
  | 'invalid_input'
  | 'no_account'
  | 'type_off'
  | 'permission_off'
  | 'permission_unknown'
  | 'in_past'
  | 'over_limit'
  | 'out_of_range'
  | 'not_available'
  | 'pos_timing_not_ready'
  | 'adapter_failed'
  | 'internal_error';

export type ReminderStatus = 'scheduled' | 'cancelled' | 'skipped' | 'rejected' | 'failed';

/** Safe result. The engine never throws into its caller. */
export type ReminderResult = {
  ok: boolean;
  status: ReminderStatus;
  reason?: ReminderReason;
  /** Reconcile and cancelAll only. */
  counts?: { scheduled: number; cancelled: number; skipped: number };
};

export const REMINDER_ID_PREFIX = 'pos.v1:';
export const REMINDER_DATA_VERSION = 1;
export const MAX_PENDING_AT_REMINDERS = 50;
