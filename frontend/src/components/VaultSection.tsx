import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiJson, apiVoid } from '../api';
import {
  VAULT_VERIFIER_PLAINTEXT,
  decryptText,
  deriveVaultKey,
  encryptText,
  generateSaltBase64,
} from '../crypto/vault';
import type { VaultItem, VaultMeta } from '../types';

interface Props {
  friendId: string;
  vaultKey: CryptoKey | null;
  onUnlock: (key: CryptoKey) => void;
  onLock: () => void;
}

interface DecryptedSecret {
  id: string;
  text: string;
  createdAt: string;
}

export default function VaultSection({ friendId, vaultKey, onUnlock, onLock }: Props) {
  const queryClient = useQueryClient();
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [decrypted, setDecrypted] = useState<DecryptedSecret[]>([]);

  const { data: meta, isLoading: metaLoading } = useQuery({
    queryKey: ['vault-meta'],
    queryFn: () => apiJson<VaultMeta>('/api/vault/meta'),
  });

  const { data: items = [] } = useQuery({
    queryKey: ['vault-items', friendId],
    queryFn: () => apiJson<VaultItem[]>(`/api/friends/${friendId}/vault`),
    enabled: Boolean(vaultKey),
  });

  useEffect(() => {
    let cancelled = false;
    async function decryptAll() {
      if (!vaultKey) {
        setDecrypted([]);
        return;
      }
      const results: DecryptedSecret[] = [];
      for (const item of items) {
        try {
          const text = await decryptText(vaultKey, item.ciphertext, item.iv);
          results.push({ id: item.id, text, createdAt: item.createdAt });
        } catch {
          results.push({ id: item.id, text: '[Unable to decrypt with current key]', createdAt: item.createdAt });
        }
      }
      if (!cancelled) {
        setDecrypted(results);
      }
    }
    decryptAll();
    return () => {
      cancelled = true;
    };
  }, [items, vaultKey]);

  const setupMutation = useMutation({
    mutationFn: async () => {
      if (passphrase.length < 6) {
        throw new Error('Use a passphrase of at least 6 characters');
      }
      if (passphrase !== confirmPassphrase) {
        throw new Error('Passphrases do not match');
      }
      const salt = generateSaltBase64();
      const key = await deriveVaultKey(passphrase, salt);
      const encryptedVerifier = await encryptText(key, VAULT_VERIFIER_PLAINTEXT);
      const payload = JSON.stringify(encryptedVerifier);
      await apiJson<VaultMeta>('/api/vault/meta', {
        method: 'PUT',
        body: JSON.stringify({ vaultSalt: salt, vaultVerifier: payload }),
      });
      return key;
    },
    onSuccess: (key) => {
      setPassphrase('');
      setConfirmPassphrase('');
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['vault-meta'] });
      onUnlock(key);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const unlockMutation = useMutation({
    mutationFn: async () => {
      if (!meta?.vaultSalt || !meta?.vaultVerifier) {
        throw new Error('Vault is not initialized');
      }
      const key = await deriveVaultKey(passphrase, meta.vaultSalt);
      const parsed = JSON.parse(meta.vaultVerifier) as { ciphertext: string; iv: string };
      let plain: string;
      try {
        plain = await decryptText(key, parsed.ciphertext, parsed.iv);
      } catch {
        throw new Error('Incorrect passphrase');
      }
      if (plain !== VAULT_VERIFIER_PLAINTEXT) {
        throw new Error('Incorrect passphrase');
      }
      return key;
    },
    onSuccess: (key) => {
      setPassphrase('');
      setErrorMsg(null);
      onUnlock(key);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const addSecretMutation = useMutation({
    mutationFn: async (plaintext: string) => {
      if (!vaultKey) throw new Error('Vault is locked');
      const { ciphertext, iv } = await encryptText(vaultKey, plaintext);
      return apiJson<VaultItem>(`/api/friends/${friendId}/vault`, {
        method: 'POST',
        body: JSON.stringify({ ciphertext, iv }),
      });
    },
    onSuccess: () => {
      setNewSecret('');
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['vault-items', friendId] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const deleteSecretMutation = useMutation({
    mutationFn: (id: string) => apiVoid(`/api/vault/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vault-items', friendId] });
    },
  });

  if (metaLoading) {
    return <p className="text-sm text-stone-500">Loading vault...</p>;
  }

  if (!meta?.initialized) {
    return (
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setupMutation.mutate();
        }}
        className="max-w-md space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4"
      >
        <p className="text-sm font-semibold text-stone-900">Set up your Secrets Vault</p>
        <p className="text-xs text-stone-600">
          Secrets are encrypted in your browser with AES-GCM. The server cannot read or search them,
          and a lost passphrase cannot be recovered.
        </p>
        <input
          type="password"
          required
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Choose a vault passphrase (min 6 chars)"
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
        />
        <input
          type="password"
          required
          value={confirmPassphrase}
          onChange={(e) => setConfirmPassphrase(e.target.value)}
          placeholder="Confirm passphrase"
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
        />
        {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
        <button
          type="submit"
          disabled={setupMutation.isPending}
          className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          {setupMutation.isPending ? 'Setting up...' : 'Create Vault'}
        </button>
      </form>
    );
  }

  if (!vaultKey) {
    return (
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          unlockMutation.mutate();
        }}
        className="max-w-md space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4"
      >
        <p className="text-sm font-semibold text-stone-900">Vault is locked</p>
        <p className="text-xs text-stone-500">
          Enter your passphrase to decrypt secrets in memory for this session.
        </p>
        <input
          type="password"
          required
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Vault passphrase"
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
        />
        {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
        <button
          type="submit"
          disabled={unlockMutation.isPending}
          className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          {unlockMutation.isPending ? 'Unlocking...' : 'Unlock Vault'}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-emerald-700 font-medium">
          Unlocked in browser memory (zero-knowledge encrypted)
        </p>
        <button
          type="button"
          onClick={onLock}
          className="rounded-lg border border-stone-300 px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
        >
          Lock Vault
        </button>
      </div>

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (newSecret.trim()) {
            addSecretMutation.mutate(newSecret.trim());
          }
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={newSecret}
          onChange={(e) => setNewSecret(e.target.value)}
          placeholder="Add a private secret for this friend..."
          className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={addSecretMutation.isPending}
          className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          Save
        </button>
      </form>

      {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

      {decrypted.length === 0 ? (
        <p className="text-sm text-stone-400">No secrets saved for this friend yet.</p>
      ) : (
        <ul className="space-y-2">
          {decrypted.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3"
            >
              <p className="text-sm text-stone-800 whitespace-pre-wrap">{item.text}</p>
              <button
                type="button"
                onClick={() => deleteSecretMutation.mutate(item.id)}
                className="text-xs text-stone-400 hover:text-red-600"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
