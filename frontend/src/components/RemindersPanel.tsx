import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiJson, apiVoid } from '../api';
import type { Friend, Reminder, RepeatRule } from '../types';

interface Props {
  friends: Friend[];
}

export default function RemindersPanel({ friends }: Props) {
  const queryClient = useQueryClient();
  const [friendId, setFriendId] = useState('');
  const [message, setMessage] = useState('');
  const [dueLocal, setDueLocal] = useState('');
  const [repeatRule, setRepeatRule] = useState<RepeatRule>('NONE');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: reminders = [], isLoading } = useQuery({
    queryKey: ['reminders'],
    queryFn: () => apiJson<Reminder[]>('/api/reminders'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      if (!dueLocal) throw new Error('Pick a date and time');
      const dueAt = new Date(dueLocal).toISOString();
      return apiJson<Reminder>('/api/reminders', {
        method: 'POST',
        body: JSON.stringify({
          friendId: friendId || null,
          message,
          dueAt,
          repeatRule,
        }),
      });
    },
    onSuccess: () => {
      setMessage('');
      setDueLocal('');
      setRepeatRule('NONE');
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const patchStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'PAUSED' | 'DONE' }) =>
      apiJson<Reminder>(`/api/reminders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiVoid(`/api/reminders/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });

  const friendName = (id: string | null) =>
    id ? friends.find((f) => f.id === id)?.name ?? 'Friend' : null;

  return (
    <div className="space-y-6">
      <div className="border-b border-stone-200 pb-4">
        <h2 className="text-2xl font-bold text-stone-900">Reminders</h2>
        <p className="text-sm text-stone-500 mt-0.5">
          Email reminders delivered once per occurrence in your local timezone.
        </p>
      </div>

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (message.trim()) createMutation.mutate();
        }}
        className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={friendId}
            onChange={(e) => setFriendId(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">General (no specific friend)</option>
            {friends.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            value={repeatRule}
            onChange={(e) => setRepeatRule(e.target.value as RepeatRule)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="NONE">One-time</option>
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
            <option value="YEARLY">Yearly</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What should we remind you about?"
            className="flex-1 min-w-[200px] rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="datetime-local"
            required
            value={dueLocal}
            onChange={(e) => setDueLocal(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
          >
            {createMutation.isPending ? 'Saving...' : 'Add Reminder'}
          </button>
        </div>

        {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
      </form>

      {isLoading ? (
        <p className="text-sm text-stone-500">Loading reminders...</p>
      ) : reminders.length === 0 ? (
        <p className="text-sm text-stone-400">No reminders scheduled yet.</p>
      ) : (
        <ul className="space-y-2">
          {reminders.map((r) => {
            const fname = friendName(r.friendId);
            return (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3"
              >
                <div>
                  <p className={`text-sm font-medium ${r.status === 'DONE' ? 'line-through text-stone-400' : 'text-stone-900'}`}>
                    {fname && (
                      <span className="inline-block rounded-md bg-stone-200 px-2 py-0.5 text-[11px] font-medium text-stone-700 mr-2">
                        {fname}
                      </span>
                    )}
                    {r.message}
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {new Date(r.dueAt).toLocaleString()} • {r.repeatRule} • {r.status}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {r.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => patchStatusMutation.mutate({ id: r.id, status: 'PAUSED' })}
                      className="text-stone-600 hover:text-stone-900 underline"
                    >
                      Pause
                    </button>
                  )}
                  {r.status === 'PAUSED' && (
                    <button
                      type="button"
                      onClick={() => patchStatusMutation.mutate({ id: r.id, status: 'ACTIVE' })}
                      className="text-stone-600 hover:text-stone-900 underline"
                    >
                      Resume
                    </button>
                  )}
                  {r.status !== 'DONE' && (
                    <button
                      type="button"
                      onClick={() => patchStatusMutation.mutate({ id: r.id, status: 'DONE' })}
                      className="text-emerald-700 hover:text-emerald-900 underline"
                    >
                      Done
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(r.id)}
                    className="text-stone-400 hover:text-red-600"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
