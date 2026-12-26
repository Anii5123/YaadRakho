export interface UserProfile {
  id: string;
  email: string;
  name: string;
  timezone: string;
}

export interface Friend {
  id: string;
  ownerId: string;
  name: string;
  nickname: string | null;
  phone: string | null;
  city: string | null;
  howMet: string | null;
  customFields: Record<string, string>;
}

export interface ImportantDate {
  id: string;
  friendId: string;
  label: string;
  date: string;
  repeatsYearly: boolean;
}

export type NoteType = 'ask' | 'remember' | 'promise' | 'avoid' | 'like' | 'dislike' | 'gift';

export interface Note {
  id: string;
  friendId: string;
  type: NoteType;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface MoneyEntry {
  id: string;
  friendId: string;
  direction: 'LENT' | 'BORROWED';
  amount: number;
  note: string | null;
  settled: boolean;
  createdAt: string;
}

export interface Memory {
  id: string;
  friendId: string;
  title: string;
  story: string | null;
  happenedOn: string | null;
  createdAt: string;
}

export interface FriendDetail {
  friend: Friend;
  dates: ImportantDate[];
  notes: Note[];
  moneyEntries: MoneyEntry[];
  memories: Memory[];
}

export interface VaultMeta {
  initialized: boolean;
  vaultSalt: string | null;
  vaultVerifier: string | null;
}

export interface VaultItem {
  id: string;
  friendId: string;
  ciphertext: string;
  iv: string;
  createdAt: string;
}

export interface SearchResponse {
  friends: Friend[];
  notes: Note[];
  dates: ImportantDate[];
  memories: Memory[];
}

export type RepeatRule = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export type ReminderStatus = 'ACTIVE' | 'PAUSED' | 'DONE';

export interface Reminder {
  id: string;
  ownerId: string;
  friendId: string | null;
  noteId: string | null;
  message: string;
  dueAt: string;
  repeatRule: RepeatRule;
  status: ReminderStatus;
  createdAt: string;
}

export interface CaptureProposal {
  matchedFriendId: string | null;
  proposedFriendName: string | null;
  noteType: NoteType;
  cleanedText: string;
  createReminder: boolean;
  reminderMessage: string | null;
  reminderDueAt: string | null;
  saveImportantDate: boolean;
  dateLabel: string | null;
  dateValue: string | null;
}

export interface CaptureConfirmResult {
  friendId: string | null;
  noteId: string | null;
  dateId: string | null;
  reminderId: string | null;
}

export interface ImportJob {
  id: string;
  friendId: string;
  source: string;
  status: 'PENDING' | 'READY' | 'FAILED';
  errorMessage: string | null;
}

export interface Suggestion {
  id: string;
  importId: string;
  type: 'NOTE' | 'DATE';
  payload: Record<string, string>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface ImportSuggestionsResponse {
  importJob: ImportJob;
  suggestions: Suggestion[];
}
