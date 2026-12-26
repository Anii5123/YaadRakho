import { FormEvent, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiJson } from './api';
import FriendNotebook from './components/FriendNotebook';
import QuickCaptureBar from './components/QuickCaptureBar';
import RemindersPanel from './components/RemindersPanel';
import type { Friend, SearchResponse, UserProfile } from './types';

async function fetchMe(): Promise<UserProfile | null> {
  const res = await fetch('/api/me', { credentials: 'include' });
  if (res.status === 401) {
    return null;
  }
  if (!res.ok) {
    throw new Error('Failed to load session');
  }
  return res.json();
}

export default function App() {
  const queryClient = useQueryClient();

  // Auth state
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Notebook state
  const [view, setView] = useState<'notebook' | 'reminders'>('notebook');
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNickname, setNewNickname] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newHowMet, setNewHowMet] = useState('');
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);

  const { data: user, isLoading, isError } = useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
  });

  const { data: friends = [] } = useQuery({
    queryKey: ['friends'],
    queryFn: () => apiJson<Friend[]>('/api/friends'),
    enabled: Boolean(user),
  });

  const { data: searchResults } = useQuery({
    queryKey: ['search', searchQuery],
    queryFn: () => apiJson<SearchResponse>(`/api/search?q=${encodeURIComponent(searchQuery)}`),
    enabled: Boolean(user) && searchQuery.trim().length > 0,
  });

  const requestOtpMutation = useMutation({
    mutationFn: (targetEmail: string) =>
      apiJson('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setStep('otp');
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const verifyOtpMutation = useMutation({
    mutationFn: () =>
      apiJson<UserProfile>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email, code, name }),
      }),
    onSuccess: (profile) => {
      setErrorMsg(null);
      setCode('');
      queryClient.setQueryData(['me'], profile);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    },
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
      setStep('email');
      setCode('');
      setSelectedFriendId(null);
      setVaultKey(null);
    },
  });

  const createFriendMutation = useMutation({
    mutationFn: () =>
      apiJson<Friend>('/api/friends', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          nickname: newNickname,
          city: newCity,
          howMet: newHowMet,
        }),
      }),
    onSuccess: (created) => {
      setNewName('');
      setNewNickname('');
      setNewCity('');
      setNewHowMet('');
      setShowAddFriend(false);
      setSelectedFriendId(created.id);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    },
  });

  if (isLoading || isError || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-stone-200">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">YaadRakho</h1>
            <p className="text-sm text-stone-500 mt-1">
              Remember what matters about your friends and act at the right time.
            </p>
          </div>

          {isLoading && <p className="text-sm text-stone-500">Checking session...</p>}

          {isError && (
            <p className="text-sm text-red-600">
              Could not reach backend. Please try again in a moment.
            </p>
          )}

          {!isLoading && !isError && !user && step === 'email' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                setErrorMsg(null);
                requestOtpMutation.mutate(email);
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-stone-700 mb-1">
                  Gmail / Email address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}

              <button
                type="submit"
                disabled={requestOtpMutation.isPending}
                className="w-full rounded-xl bg-stone-900 px-4 py-3 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60 transition"
              >
                {requestOtpMutation.isPending ? 'Sending OTP...' : 'Send OTP'}
              </button>
              <p className="text-xs text-stone-400 text-center">
                Adults (18+) only. Private by default.
              </p>
            </form>
          )}

          {!isLoading && !isError && !user && step === 'otp' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                setErrorMsg(null);
                verifyOtpMutation.mutate();
              }}
              className="space-y-4"
            >
              <p className="text-sm text-stone-600">
                We sent a 6-digit code to <span className="font-medium text-stone-900">{email}</span>.
              </p>
              <div>
                <label htmlFor="otp" className="block text-sm font-medium text-stone-700 mb-1">
                  6-digit OTP
                </label>
                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-stone-700 mb-1">
                  Your name <span className="text-stone-400 font-normal">(optional for new account)</span>
                </label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aniket"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}

              <button
                type="submit"
                disabled={verifyOtpMutation.isPending}
                className="w-full rounded-xl bg-stone-900 px-4 py-3 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60 transition"
              >
                {verifyOtpMutation.isPending ? 'Verifying...' : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-xs text-stone-500">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setErrorMsg(null);
                  }}
                  className="hover:text-stone-900 underline"
                >
                  Change email
                </button>
                <button
                  type="button"
                  onClick={() => requestOtpMutation.mutate(email)}
                  disabled={requestOtpMutation.isPending}
                  className="hover:text-stone-900 underline"
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const activeFriendId =
    selectedFriendId && friends.some((f) => f.id === selectedFriendId)
      ? selectedFriendId
      : friends[0]?.id ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-stone-50">
      {/* Top Bar */}
      <header className="border-b border-stone-200 bg-white px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold text-stone-900">YaadRakho</h1>
          <span className="hidden sm:inline text-xs text-stone-400">Friend Notebook</span>
        </div>

        <div className="flex-1 max-w-md">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search friends, notes, dates, memories..."
            className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-1.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-stone-900"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setView(view === 'reminders' ? 'notebook' : 'reminders')}
            className={`rounded-xl px-3.5 py-1.5 text-sm font-medium border transition ${
              view === 'reminders'
                ? 'bg-stone-900 text-white border-stone-900'
                : 'border-stone-300 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Reminders
          </button>
          <button
            type="button"
            onClick={() => setShowAddFriend(true)}
            className="rounded-xl bg-stone-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-stone-800"
          >
            + Add Friend
          </button>
          <span className="hidden md:inline text-xs text-stone-500">{user.name}</span>
          <button
            type="button"
            onClick={() => logoutMutation.mutate()}
            className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100"
          >
            Sign out
          </button>
        </div>
      </header>

      <QuickCaptureBar
        friends={friends}
        onSavedFriend={(friendId) => {
          setSearchQuery('');
          setView('notebook');
          setSelectedFriendId(friendId);
        }}
      />

      {/* Main Content */}
      <div className="flex-1 max-w-6xl w-full mx-auto p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Friends Sidebar */}
        <aside className="md:col-span-1 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 px-2">
            Friends ({friends.length})
          </p>
          {friends.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-xs text-stone-500">
              No friends added yet. Click <strong>+ Add Friend</strong> to start your notebook.
            </div>
          ) : (
            <ul className="space-y-1">
              {friends.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setView('notebook');
                      setSelectedFriendId(f.id);
                    }}
                    className={`w-full text-left rounded-xl px-3 py-2 text-sm transition ${
                      activeFriendId === f.id && !searchQuery.trim()
                        ? 'bg-stone-900 text-white font-medium'
                        : 'text-stone-700 hover:bg-stone-200/70'
                    }`}
                  >
                    <p className="truncate">{f.name}</p>
                    {f.city && (
                      <p
                        className={`text-xs truncate ${
                          activeFriendId === f.id && !searchQuery.trim()
                            ? 'text-stone-300'
                            : 'text-stone-400'
                        }`}
                      >
                        {f.city}
                      </p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Notebook / Reminders / Search Panel */}
        <main className="md:col-span-3 rounded-2xl bg-white p-6 shadow-sm border border-stone-200">
          {view === 'reminders' && !searchQuery.trim() ? (
            <RemindersPanel friends={friends} />
          ) : searchQuery.trim() && searchResults ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-stone-900">
                  Search results for “{searchQuery.trim()}”
                </h2>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-stone-500 hover:text-stone-900 underline"
                >
                  Clear search
                </button>
              </div>
              {searchResults.friends.length === 0 &&
              searchResults.notes.length === 0 &&
              searchResults.dates.length === 0 &&
              searchResults.memories.length === 0 ? (
                <p className="text-sm text-stone-400">No matches found (vault secrets are excluded).</p>
              ) : (
                <div className="space-y-4 text-sm">
                  {searchResults.friends.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase text-stone-400 mb-1">Friends</p>
                      <div className="flex flex-wrap gap-2">
                        {searchResults.friends.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setSelectedFriendId(f.id);
                              setSearchQuery('');
                            }}
                            className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 hover:bg-stone-100"
                          >
                            {f.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {searchResults.notes.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase text-stone-400 mb-1">Notes</p>
                      <ul className="space-y-1">
                        {searchResults.notes.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFriendId(n.friendId);
                                setSearchQuery('');
                              }}
                              className="text-left hover:underline text-stone-700"
                            >
                              [{n.type}] {n.text}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {searchResults.dates.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase text-stone-400 mb-1">Important Dates</p>
                      <ul className="space-y-1">
                        {searchResults.dates.map((d) => (
                          <li key={d.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFriendId(d.friendId);
                                setSearchQuery('');
                              }}
                              className="text-left hover:underline text-stone-700"
                            >
                              {d.label} ({d.date})
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {searchResults.memories.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase text-stone-400 mb-1">Memories</p>
                      <ul className="space-y-1">
                        {searchResults.memories.map((m) => (
                          <li key={m.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFriendId(m.friendId);
                                setSearchQuery('');
                              }}
                              className="text-left hover:underline text-stone-700"
                            >
                              {m.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : activeFriendId ? (
            <FriendNotebook
              friendId={activeFriendId}
              vaultKey={vaultKey}
              onUnlockVault={setVaultKey}
              onLockVault={() => setVaultKey(null)}
              onDeleted={() => setSelectedFriendId(null)}
            />
          ) : (
            <div className="py-16 text-center space-y-3">
              <h2 className="text-xl font-semibold text-stone-900">Welcome to YaadRakho</h2>
              <p className="text-sm text-stone-500 max-w-md mx-auto">
                Add your first friend to keep track of important dates, things to ask next time,
                promises, gift ideas, money, memories, and encrypted secrets.
              </p>
              <button
                type="button"
                onClick={() => setShowAddFriend(true)}
                className="rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800"
              >
                + Add your first friend
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Add Friend Modal */}
      {showAddFriend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (newName.trim()) createFriendMutation.mutate();
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg space-y-4"
          >
            <h3 className="text-lg font-bold text-stone-900">Add a friend</h3>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name *"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newNickname}
              onChange={(e) => setNewNickname(e.target.value)}
              placeholder="Nickname"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="City"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newHowMet}
              onChange={(e) => setNewHowMet(e.target.value)}
              placeholder="How and when you met"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddFriend(false)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createFriendMutation.isPending}
                className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white"
              >
                {createFriendMutation.isPending ? 'Saving...' : 'Save Friend'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
