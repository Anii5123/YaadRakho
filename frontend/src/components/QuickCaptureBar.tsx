import { FormEvent, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiJson } from '../api';
import type { CaptureConfirmResult, CaptureProposal, Friend, NoteType } from '../types';

interface Props {
  friends: Friend[];
  onSavedFriend: (friendId: string) => void;
}

function toLocalInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function QuickCaptureBar({ friends, onSavedFriend }: Props) {
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable proposal modal state
  const [proposalOpen, setProposalOpen] = useState(false);
  const [matchedFriendId, setMatchedFriendId] = useState('');
  const [proposedFriendName, setProposedFriendName] = useState('');
  const [noteType, setNoteType] = useState<NoteType>('remember');
  const [cleanedText, setCleanedText] = useState('');
  const [createReminder, setCreateReminder] = useState(false);
  const [reminderMessage, setReminderMessage] = useState('');
  const [reminderLocal, setReminderLocal] = useState('');
  const [saveImportantDate, setSaveImportantDate] = useState(false);
  const [dateLabel, setDateLabel] = useState('');
  const [dateValue, setDateValue] = useState('');

  const captureMutation = useMutation({
    mutationFn: (rawText: string) =>
      apiJson<CaptureProposal>('/api/capture', {
        method: 'POST',
        body: JSON.stringify({ text: rawText }),
      }),
    onSuccess: (p) => {
      setErrorMsg(null);
      setMatchedFriendId(p.matchedFriendId ?? '');
      setProposedFriendName(p.proposedFriendName ?? '');
      setNoteType(p.noteType);
      setCleanedText(p.cleanedText);
      setCreateReminder(p.createReminder);
      setReminderMessage(p.reminderMessage ?? p.cleanedText);
      setReminderLocal(toLocalInputValue(p.reminderDueAt));
      setSaveImportantDate(p.saveImportantDate);
      setDateLabel(p.dateLabel ?? '');
      setDateValue(p.dateValue ?? '');
      setProposalOpen(true);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const confirmMutation = useMutation({
    mutationFn: () =>
      apiJson<CaptureConfirmResult>('/api/capture/confirm', {
        method: 'POST',
        body: JSON.stringify({
          matchedFriendId: matchedFriendId || null,
          proposedFriendName: matchedFriendId ? null : proposedFriendName || null,
          noteType,
          cleanedText,
          createReminder,
          reminderMessage: createReminder ? reminderMessage : null,
          reminderDueAt: createReminder && reminderLocal ? new Date(reminderLocal).toISOString() : null,
          saveImportantDate,
          dateLabel: saveImportantDate ? dateLabel : null,
          dateValue: saveImportantDate && dateValue ? dateValue : null,
        }),
      }),
    onSuccess: (result) => {
      setProposalOpen(false);
      setText('');
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      if (result.friendId) {
        queryClient.invalidateQueries({ queryKey: ['friend', result.friendId] });
        onSavedFriend(result.friendId);
      }
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  return (
    <div className="max-w-6xl w-full mx-auto px-6 pt-5">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (text.trim()) captureMutation.mutate(text.trim());
        }}
        className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-sm border border-stone-200"
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-400 px-2">
          Quick Capture
        </span>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='Try: "Neha ka interview Friday ko hai" or "Rohan loves filter coffee"'
          className="flex-1 min-w-[240px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-stone-900"
        />
        <button
          type="submit"
          disabled={captureMutation.isPending || !text.trim()}
          className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50"
        >
          {captureMutation.isPending ? 'Parsing...' : 'Capture'}
        </button>
      </form>
      {errorMsg && !proposalOpen && (
        <p className="text-xs text-red-600 mt-1.5 px-2">{errorMsg}</p>
      )}

      {proposalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              confirmMutation.mutate();
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-lg space-y-4"
          >
            <div>
              <h3 className="text-lg font-bold text-stone-900">Confirm Quick Capture</h3>
              <p className="text-xs text-stone-500">
                Review and edit before saving to your notebook.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Friend</label>
                <select
                  value={matchedFriendId}
                  onChange={(e) => setMatchedFriendId(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">+ Create new friend</option>
                  {friends.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {!matchedFriendId && (
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    New friend name
                  </label>
                  <input
                    type="text"
                    value={proposedFriendName}
                    onChange={(e) => setProposedFriendName(e.target.value)}
                    placeholder="Friend name"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Note type</label>
                <select
                  value={noteType}
                  onChange={(e) => setNoteType(e.target.value as NoteType)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="ask">Ask next time</option>
                  <option value="remember">Remember</option>
                  <option value="promise">Promise</option>
                  <option value="avoid">Avoid saying</option>
                  <option value="like">Like</option>
                  <option value="dislike">Dislike</option>
                  <option value="gift">Gift idea</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-600 mb-1">Note text</label>
                <input
                  type="text"
                  value={cleanedText}
                  onChange={(e) => setCleanedText(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium text-stone-800">
                <input
                  type="checkbox"
                  checked={createReminder}
                  onChange={(e) => setCreateReminder(e.target.checked)}
                  className="accent-stone-900"
                />
                Create email reminder
              </label>
              {createReminder && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={reminderMessage}
                    onChange={(e) => setReminderMessage(e.target.value)}
                    placeholder="Reminder message"
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                  />
                  <input
                    type="datetime-local"
                    value={reminderLocal}
                    onChange={(e) => setReminderLocal(e.target.value)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium text-stone-800">
                <input
                  type="checkbox"
                  checked={saveImportantDate}
                  onChange={(e) => setSaveImportantDate(e.target.checked)}
                  className="accent-stone-900"
                />
                Save important date
              </label>
              {saveImportantDate && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={dateLabel}
                    onChange={(e) => setDateLabel(e.target.value)}
                    placeholder="Label (e.g. Interview)"
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                  />
                  <input
                    type="date"
                    value={dateValue}
                    onChange={(e) => setDateValue(e.target.value)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              )}
            </div>

            {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProposalOpen(false)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={confirmMutation.isPending}
                className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white"
              >
                {confirmMutation.isPending ? 'Saving...' : 'Confirm & Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
