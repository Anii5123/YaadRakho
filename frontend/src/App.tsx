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

export default function App() {
  const queryClient = useQueryClient();
  const { data: user, isLoading, isError } = useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    },
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
    },
  });

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-stone-200">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">YaadRakho</h1>
          <p className="text-sm text-stone-500 mt-1">
            Remember what matters about your friends and act at the right time.
          </p>
        </div>

        {isLoading && (
          <p className="text-sm text-stone-500">Checking session...</p>
        )}

        {isError && (
          <p className="text-sm text-red-600">
            Could not reach backend. Make sure Spring Boot is running on port 8080.
          </p>
        )}

        {!isLoading && !isError && !user && (
          <div className="space-y-4">
            <a
              href="/oauth2/authorization/google"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-3 text-sm font-medium text-white hover:bg-stone-800 transition"
            >
              Sign in with Google
            </a>
            <p className="text-xs text-stone-400 text-center">
              Adults (18+) only. Private by default.
            </p>
          </div>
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
