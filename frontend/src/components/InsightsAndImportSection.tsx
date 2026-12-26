import { ChangeEvent, FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiJson } from '../api';
import type { ImportJob, ImportSuggestionsResponse, Suggestion } from '../types';
import { parseChatExport, type ParsedChatResult } from '../utils/chatParser';

interface Props {
  friendId: string;
  friendName: string;
}

export default function InsightsAndImportSection({ friendId, friendName }: Props) {
  const queryClient = useQueryClient();

  // Meet-up Brief
  const [brief, setBrief] = useState<string | null>(null);

  // Wish Drafts
  const [occasion, setOccasion] = useState('Birthday');
  const [drafts, setDrafts] = useState<string[]>([]);

  // Chat Import
  const [daysBack, setDaysBack] = useState(90);
  const [parsedChat, setParsedChat] = useState<ParsedChatResult | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [activeImportId, setActiveImportId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const briefMutation = useMutation({
    mutationFn: () =>
      apiJson<{ brief: string }>(`/api/friends/${friendId}/brief`, { method: 'POST' }),
    onSuccess: (res) => setBrief(res.brief),
  });

  const wishMutation = useMutation({
    mutationFn: () =>
      apiJson<{ drafts: string[] }>(`/api/friends/${friendId}/wish-draft`, {
        method: 'POST',
        body: JSON.stringify({ occasion }),
      }),
    onSuccess: (res) => setDrafts(res.drafts),
  });

  const startImportMutation = useMutation({
    mutationFn: () => {
      if (!parsedChat || !parsedChat.transcript.trim()) {
        throw new Error('No messages found in the selected date range');
      }
      if (!hasPermission) {
        throw new Error("Please confirm you have your friend's permission");
      }
      return apiJson<ImportJob>('/api/imports', {
        method: 'POST',
        body: JSON.stringify({
          friendId,
          source: parsedChat.source,
          transcript: parsedChat.transcript,
        }),
      });
    },
    onSuccess: (job) => {
      setImportError(null);
      setActiveImportId(job.id);
    },
    onError: (err: Error) => setImportError(err.message),
  });

  const { data: importResult } = useQuery({
    queryKey: ['import-suggestions', activeImportId],
    queryFn: () =>
      apiJson<ImportSuggestionsResponse>(`/api/imports/${activeImportId}/suggestions`),
    enabled: Boolean(activeImportId),
    refetchInterval: (query) =>
      query.state.data?.importJob.status === 'PENDING' ? 2000 : false,
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'APPROVE' | 'REJECT' }) =>
      apiJson<Suggestion>(`/api/suggestions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['import-suggestions', activeImportId] });
      queryClient.invalidateQueries({ queryKey: ['friend', friendId] });
    },
  });

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const parsed = parseChatExport(file.name, content, daysBack);
      setParsedChat(parsed);
      setImportError(null);
    } catch {
      setImportError('Could not read chat file. Upload a WhatsApp .txt or Telegram .json export.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Meet-up Brief */}
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">30-Second Meet-up Brief</h3>
            <p className="text-xs text-stone-500">
              AI summary of open questions, promises, likes, and money before meeting {friendName}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => briefMutation.mutate()}
            disabled={briefMutation.isPending}
            className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
          >
            {briefMutation.isPending ? 'Generating...' : 'Generate Brief'}
          </button>
        </div>
        {briefMutation.isError && (
          <p className="text-xs text-red-600">{(briefMutation.error as Error).message}</p>
        )}
        {brief && (
          <div className="rounded-lg bg-white border border-stone-200 p-3 text-sm text-stone-800 whitespace-pre-wrap">
            {brief}
          </div>
        )}
      </div>

      {/* Wish Drafts */}
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-stone-900">Wish Drafts</h3>
          <p className="text-xs text-stone-500">
            Personalized message drafts using {friendName}’s likes and memories.
          </p>
        </div>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            wishMutation.mutate();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            placeholder="Occasion (Birthday, Exam, New Job...)"
            className="flex-1 min-w-[180px] rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={wishMutation.isPending}
            className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
          >
            {wishMutation.isPending ? 'Drafting...' : 'Draft Wishes'}
          </button>
        </form>
        {wishMutation.isError && (
          <p className="text-xs text-red-600">{(wishMutation.error as Error).message}</p>
        )}
        {drafts.length > 0 && (
          <ul className="space-y-2">
            {drafts.map((d, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-2 rounded-lg bg-white border border-stone-200 p-3 text-sm text-stone-800"
              >
                <span>{d}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(d)}
                  className="text-xs text-stone-500 hover:text-stone-900 underline shrink-0"
                >
                  Copy
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Chat Import */}
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-stone-900">Import Chat (WhatsApp .txt / Telegram .json)</h3>
          <p className="text-xs text-stone-500">
            Filtered in your browser first; raw chat is discarded after extraction and nothing saves without your approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={daysBack}
            onChange={(e) => setDaysBack(Number(e.target.value))}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={180}>Last 6 months</option>
            <option value={365}>Last 1 year</option>
          </select>
          <input
            type="file"
            accept=".txt,.json"
            onChange={handleFileChange}
            className="text-xs text-stone-600"
          />
        </div>

        {parsedChat && (
          <div className="space-y-2">
            <p className="text-xs text-stone-700">
              Parsed <strong>{parsedChat.filteredMessages}</strong> messages (out of {parsedChat.totalMessages}) from{' '}
              <code>{parsedChat.source}</code>.
            </p>
            <label className="flex items-center gap-2 text-xs text-stone-700">
              <input
                type="checkbox"
                checked={hasPermission}
                onChange={(e) => setHasPermission(e.target.checked)}
                className="accent-stone-900"
              />
              I have {friendName}’s permission to extract facts from this chat.
            </label>
            <button
              type="button"
              onClick={() => startImportMutation.mutate()}
              disabled={startImportMutation.isPending}
              className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
            >
              {startImportMutation.isPending ? 'Uploading...' : 'Extract Suggestions'}
            </button>
          </div>
        )}

        {importError && <p className="text-xs text-red-600">{importError}</p>}

        {importResult && (
          <div className="space-y-2 pt-2">
            <p className="text-xs font-medium text-stone-600">
              Import status: {importResult.importJob.status}
              {importResult.importJob.errorMessage ? ` — ${importResult.importJob.errorMessage}` : ''}
            </p>
            {importResult.suggestions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-white border border-stone-200 p-3 text-sm"
              >
                <div>
                  <span className="inline-block rounded bg-stone-200 px-1.5 py-0.5 text-[11px] font-medium uppercase mr-2">
                    {s.type === 'NOTE' ? s.payload.noteType : 'DATE'}
                  </span>
                  <span className={s.status !== 'PENDING' ? 'text-stone-400' : 'text-stone-800'}>
                    {s.type === 'NOTE' ? s.payload.text : `${s.payload.label} (${s.payload.date})`}
                  </span>
                </div>
                {s.status === 'PENDING' ? (
                  <div className="flex gap-2 text-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => reviewMutation.mutate({ id: s.id, action: 'APPROVE' })}
                      className="text-emerald-700 font-medium hover:underline"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewMutation.mutate({ id: s.id, action: 'REJECT' })}
                      className="text-stone-400 hover:text-red-600"
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-stone-400">{s.status}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
