import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiJson, apiVoid } from '../api';
import type { FriendDetail, ImportantDate, Memory, MoneyEntry, Note, NoteType } from '../types';
import InsightsAndImportSection from './InsightsAndImportSection';
import VaultSection from './VaultSection';

interface Props {
  friendId: string;
  vaultKey: CryptoKey | null;
  onUnlockVault: (key: CryptoKey) => void;
  onLockVault: () => void;
  onDeleted: () => void;
}

const NOTE_LABELS: { type: NoteType; label: string }[] = [
  { type: 'ask', label: 'Ask next time' },
  { type: 'remember', label: 'Remember' },
  { type: 'promise', label: 'Promises' },
  { type: 'avoid', label: 'Avoid saying' },
  { type: 'like', label: 'Likes' },
  { type: 'dislike', label: 'Dislikes' },
  { type: 'gift', label: 'Gift ideas' },
];

type Tab = 'notes' | 'dates' | 'money' | 'memories' | 'vault' | 'insights' | 'profile';

export default function FriendNotebook({
  friendId,
  vaultKey,
  onUnlockVault,
  onLockVault,
  onDeleted,
}: Props) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('notes');

  // Note form
  const [noteType, setNoteType] = useState<NoteType>('ask');
  const [noteText, setNoteText] = useState('');

  // Date form
  const [dateLabel, setDateLabel] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [repeatsYearly, setRepeatsYearly] = useState(true);

  // Money form
  const [direction, setDirection] = useState<'LENT' | 'BORROWED'>('LENT');
  const [amount, setAmount] = useState('');
  const [moneyNote, setMoneyNote] = useState('');

  // Memory form
  const [memTitle, setMemTitle] = useState('');
  const [memDate, setMemDate] = useState('');
  const [memStory, setMemStory] = useState('');

  // Profile edit
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editNickname, setEditNickname] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editHowMet, setEditHowMet] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['friend', friendId],
    queryFn: () => apiJson<FriendDetail>(`/api/friends/${friendId}`),
  });

  const refreshFriend = () => {
    queryClient.invalidateQueries({ queryKey: ['friend', friendId] });
    queryClient.invalidateQueries({ queryKey: ['friends'] });
  };

  const addNoteMutation = useMutation({
    mutationFn: () =>
      apiJson<Note>(`/api/friends/${friendId}/notes`, {
        method: 'POST',
        body: JSON.stringify({ type: noteType, text: noteText }),
      }),
    onSuccess: () => {
      setNoteText('');
      refreshFriend();
    },
  });

  const toggleNoteMutation = useMutation({
    mutationFn: (n: Note) =>
      apiJson<Note>(`/api/notes/${n.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ done: !n.done }),
      }),
    onSuccess: refreshFriend,
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id: string) => apiVoid(`/api/notes/${id}`, { method: 'DELETE' }),
    onSuccess: refreshFriend,
  });

  const addDateMutation = useMutation({
    mutationFn: () =>
      apiJson<ImportantDate>(`/api/friends/${friendId}/dates`, {
        method: 'POST',
        body: JSON.stringify({ label: dateLabel, date: dateValue, repeatsYearly }),
      }),
    onSuccess: () => {
      setDateLabel('');
      setDateValue('');
      refreshFriend();
    },
  });

  const deleteDateMutation = useMutation({
    mutationFn: (id: string) => apiVoid(`/api/dates/${id}`, { method: 'DELETE' }),
    onSuccess: refreshFriend,
  });

  const addMoneyMutation = useMutation({
    mutationFn: () =>
      apiJson<MoneyEntry>(`/api/friends/${friendId}/money`, {
        method: 'POST',
        body: JSON.stringify({
          direction,
          amount: Number(amount),
          note: moneyNote,
        }),
      }),
    onSuccess: () => {
      setAmount('');
      setMoneyNote('');
      refreshFriend();
    },
  });

  const toggleMoneyMutation = useMutation({
    mutationFn: (m: MoneyEntry) =>
      apiJson<MoneyEntry>(`/api/money/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ settled: !m.settled }),
      }),
    onSuccess: refreshFriend,
  });

  const deleteMoneyMutation = useMutation({
    mutationFn: (id: string) => apiVoid(`/api/money/${id}`, { method: 'DELETE' }),
    onSuccess: refreshFriend,
  });

  const addMemoryMutation = useMutation({
    mutationFn: () =>
      apiJson<Memory>(`/api/friends/${friendId}/memories`, {
        method: 'POST',
        body: JSON.stringify({
          title: memTitle,
          story: memStory,
          happenedOn: memDate || null,
        }),
      }),
    onSuccess: () => {
      setMemTitle('');
      setMemDate('');
      setMemStory('');
      refreshFriend();
    },
  });

  const deleteMemoryMutation = useMutation({
    mutationFn: (id: string) => apiVoid(`/api/memories/${id}`, { method: 'DELETE' }),
    onSuccess: refreshFriend,
  });

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      apiJson(`/api/friends/${friendId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editName,
          nickname: editNickname,
          phone: editPhone,
          city: editCity,
          howMet: editHowMet,
          customFields: data?.friend.customFields ?? {},
        }),
      }),
    onSuccess: () => {
      setEditingProfile(false);
      refreshFriend();
    },
  });

  const deleteFriendMutation = useMutation({
    mutationFn: () => apiVoid(`/api/friends/${friendId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      onDeleted();
    },
  });

  if (isLoading) return <p className="text-sm text-stone-500">Loading notebook...</p>;
  if (isError || !data) return <p className="text-sm text-red-600">Could not load friend details.</p>;

  const { friend, dates, notes, moneyEntries, memories } = data;
  const openBalance = moneyEntries
    .filter((m) => !m.settled)
    .reduce((acc, m) => acc + (m.direction === 'LENT' ? Number(m.amount) : -Number(m.amount)), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">
            {friend.name}
            {friend.nickname && (
              <span className="ml-2 text-base font-normal text-stone-500">({friend.nickname})</span>
            )}
          </h2>
          <p className="text-sm text-stone-500 mt-0.5">
            {[friend.city, friend.phone, friend.howMet ? `Met: ${friend.howMet}` : null]
              .filter(Boolean)
              .join(' • ') || 'No profile details added yet'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setEditName(friend.name);
              setEditNickname(friend.nickname ?? '');
              setEditPhone(friend.phone ?? '');
              setEditCity(friend.city ?? '');
              setEditHowMet(friend.howMet ?? '');
              setEditingProfile(true);
              setTab('profile');
            }}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            Edit Profile
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-stone-200 pb-3">
        {(
          [
            ['notes', `Notes (${notes.length})`],
            ['dates', `Dates (${dates.length})`],
            ['money', `Money (${moneyEntries.length})`],
            ['memories', `Memories (${memories.length})`],
            ['vault', 'Secrets Vault'],
            ['insights', 'Brief & Import'],
            ['profile', 'Profile'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === key
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Notes Tab */}
      {tab === 'notes' && (
        <div className="space-y-4">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (noteText.trim()) addNoteMutation.mutate();
            }}
            className="flex flex-wrap gap-2"
          >
            <select
              value={noteType}
              onChange={(e) => setNoteType(e.target.value as NoteType)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              {NOTE_LABELS.map((n) => (
                <option key={n.type} value={n.type}>
                  {n.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write a quick note..."
              className="flex-1 min-w-[200px] rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={addNoteMutation.isPending}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
            >
              Add
            </button>
          </form>

          {notes.length === 0 ? (
            <p className="text-sm text-stone-400">No notes yet.</p>
          ) : (
            <ul className="space-y-2">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                >
                  <div className="flex items-start gap-2.5">
                    {n.type === 'ask' && (
                      <input
                        type="checkbox"
                        checked={n.done}
                        onChange={() => toggleNoteMutation.mutate(n)}
                        className="mt-1 h-4 w-4 accent-stone-900"
                      />
                    )}
                    <div>
                      <span className="inline-block rounded-md bg-stone-200 px-2 py-0.5 text-[11px] font-medium uppercase text-stone-700 mr-2">
                        {NOTE_LABELS.find((l) => l.type === n.type)?.label ?? n.type}
                      </span>
                      <span className={`text-sm ${n.done ? 'line-through text-stone-400' : 'text-stone-800'}`}>
                        {n.text}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteNoteMutation.mutate(n.id)}
                    className="text-xs text-stone-400 hover:text-red-600"
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Important Dates Tab */}
      {tab === 'dates' && (
        <div className="space-y-4">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (dateLabel.trim() && dateValue) addDateMutation.mutate();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              required
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              placeholder="Birthday, Exam, Anniversary..."
              className="flex-1 min-w-[160px] rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={dateValue}
              onChange={(e) => setDateValue(e.target.value)}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-1.5 text-xs text-stone-600 px-2">
              <input
                type="checkbox"
                checked={repeatsYearly}
                onChange={(e) => setRepeatsYearly(e.target.checked)}
                className="accent-stone-900"
              />
              Yearly
            </label>
            <button
              type="submit"
              disabled={addDateMutation.isPending}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
            >
              Add Date
            </button>
          </form>

          {dates.length === 0 ? (
            <p className="text-sm text-stone-400">No important dates yet.</p>
          ) : (
            <ul className="space-y-2">
              {dates.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-stone-900">{d.label}</p>
                    <p className="text-xs text-stone-500">
                      {d.date} {d.repeatsYearly ? '• Repeats yearly' : '• One-time'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteDateMutation.mutate(d.id)}
                    className="text-xs text-stone-400 hover:text-red-600"
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Money Tab */}
      {tab === 'money' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-stone-100 px-4 py-2.5 text-sm text-stone-700">
            Net unsettled:{' '}
            <span className="font-semibold text-stone-900">
              {openBalance === 0
                ? 'All settled'
                : openBalance > 0
                  ? `They owe you ₹${openBalance.toFixed(2)}`
                  : `You owe them ₹${Math.abs(openBalance).toFixed(2)}`}
            </span>
          </div>

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (Number(amount) > 0) addMoneyMutation.mutate();
            }}
            className="flex flex-wrap gap-2"
          >
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'LENT' | 'BORROWED')}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              <option value="LENT">Lent to friend</option>
              <option value="BORROWED">Borrowed from friend</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount"
              className="w-28 rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={moneyNote}
              onChange={(e) => setMoneyNote(e.target.value)}
              placeholder="Note (dinner, cab...)"
              className="flex-1 min-w-[160px] rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={addMoneyMutation.isPending}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
            >
              Add
            </button>
          </form>

          {moneyEntries.length === 0 ? (
            <p className="text-sm text-stone-400">No money entries yet.</p>
          ) : (
            <ul className="space-y-2">
              {moneyEntries.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                >
                  <div>
                    <p className={`text-sm font-medium ${m.settled ? 'line-through text-stone-400' : 'text-stone-900'}`}>
                      {m.direction === 'LENT' ? 'Lent' : 'Borrowed'} ₹{Number(m.amount).toFixed(2)}
                      {m.note ? ` — ${m.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleMoneyMutation.mutate(m)}
                      className="text-xs font-medium text-stone-600 hover:text-stone-900 underline"
                    >
                      {m.settled ? 'Mark unsettled' : 'Mark settled'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMoneyMutation.mutate(m.id)}
                      className="text-xs text-stone-400 hover:text-red-600"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Memories Tab */}
      {tab === 'memories' && (
        <div className="space-y-4">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (memTitle.trim()) addMemoryMutation.mutate();
            }}
            className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3"
          >
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={memTitle}
                onChange={(e) => setMemTitle(e.target.value)}
                placeholder="Memory title (e.g., Goa trip, Late night coffee)"
                className="flex-1 min-w-[200px] rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={memDate}
                onChange={(e) => setMemDate(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={memStory}
              onChange={(e) => setMemStory(e.target.value)}
              placeholder="Short story..."
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={addMemoryMutation.isPending}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
            >
              Save Memory
            </button>
          </form>

          {memories.length === 0 ? (
            <p className="text-sm text-stone-400">No memories saved yet.</p>
          ) : (
            <ul className="space-y-2">
              {memories.map((m) => (
                <li
                  key={m.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-stone-900">{m.title}</p>
                      {m.happenedOn && <p className="text-xs text-stone-400">{m.happenedOn}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteMemoryMutation.mutate(m.id)}
                      className="text-xs text-stone-400 hover:text-red-600"
                    >
                      Delete
                    </button>
                  </div>
                  {m.story && <p className="text-sm text-stone-700 whitespace-pre-wrap">{m.story}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Vault Tab */}
      {tab === 'vault' && (
        <VaultSection
          friendId={friendId}
          vaultKey={vaultKey}
          onUnlock={onUnlockVault}
          onLock={onLockVault}
        />
      )}

      {/* Brief, Wish Drafts & Chat Import Tab */}
      {tab === 'insights' && (
        <InsightsAndImportSection friendId={friendId} friendName={friend.name} />
      )}

      {/* Profile Tab */}
      {tab === 'profile' && (
        <div className="space-y-4 max-w-md">
          {editingProfile ? (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                updateProfileMutation.mutate();
              }}
              className="space-y-3"
            >
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Name"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                placeholder="Nickname"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Phone"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                placeholder="City"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={editHowMet}
                onChange={(e) => setEditHowMet(e.target.value)}
                placeholder="How and when you met"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-2 text-sm text-stone-700">
              <p><span className="font-medium text-stone-900">Name:</span> {friend.name}</p>
              <p><span className="font-medium text-stone-900">Nickname:</span> {friend.nickname || '—'}</p>
              <p><span className="font-medium text-stone-900">Phone:</span> {friend.phone || '—'}</p>
              <p><span className="font-medium text-stone-900">City:</span> {friend.city || '—'}</p>
              <p><span className="font-medium text-stone-900">How we met:</span> {friend.howMet || '—'}</p>
            </div>
          )}

          <div className="pt-4 border-t border-stone-200">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete ${friend.name} and all their notes?`)) {
                  deleteFriendMutation.mutate();
                }
              }}
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Delete Friend
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
