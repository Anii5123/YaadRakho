import { FormEvent, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface UserProfile {
  id: string;
  email: string;
  name: string;
  timezone: string;
}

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

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return data.message || data.error || fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: user, isLoading, isError } = useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
  });

  const requestOtpMutation = useMutation({
    mutationFn: async (targetEmail: string) => {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, 'Could not send OTP'));
      }
    },
    onSuccess: () => {
      setErrorMsg(null);
      setStep('otp');
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, code, name }),
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, 'Invalid OTP code'));
      }
      return res.json() as Promise<UserProfile>;
    },
    onSuccess: (profile) => {
      setErrorMsg(null);
      setCode('');
      queryClient.setQueryData(['me'], profile);
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    },
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
      setStep('email');
      setCode('');
    },
  });

  const handleRequestOtp = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    requestOtpMutation.mutate(email);
  };

  const handleVerifyOtp = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    verifyOtpMutation.mutate();
  };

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
          <form onSubmit={handleRequestOtp} className="space-y-4">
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
          <form onSubmit={handleVerifyOtp} className="space-y-4">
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

        {!isLoading && user && (
          <div className="space-y-4">
            <div className="rounded-xl bg-stone-50 p-4 border border-stone-200">
              <p className="text-xs uppercase tracking-wider text-stone-400 font-medium">
                Signed in as
              </p>
              <p className="text-base font-semibold text-stone-900 mt-1">{user.name}</p>
              <p className="text-sm text-stone-600">{user.email}</p>
              <p className="text-xs text-stone-400 mt-1">Timezone: {user.timezone}</p>
            </div>
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="w-full rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100 transition"
            >
              {logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
