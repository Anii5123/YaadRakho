export interface ParsedChatResult {
  source: 'WHATSAPP_TXT' | 'TELEGRAM_JSON';
  totalMessages: number;
  filteredMessages: number;
  transcript: string;
}

function parseWhatsAppDate(dateStr: string): Date | null {
  const parts = dateStr.split(/[/-]/).map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  let [a, b, year] = parts;
  if (year < 100) year += 2000;
  // Prefer DD/MM if first > 12, else MM/DD fallback
  const month = a > 12 ? b : a;
  const day = a > 12 ? a : b;
  const d = new Date(year, month - 1, day);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function parseChatExport(fileName: string, content: string, daysBack: number): ParsedChatResult {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysBack);

  if (fileName.toLowerCase().endsWith('.json')) {
    const json = JSON.parse(content) as {
      messages?: Array<{
        type?: string;
        date?: string;
        from?: string;
        text?: string | Array<string | { text?: string }>;
      }>;
    };
    const msgs = (json.messages ?? []).filter((m) => m.type === 'message');
    const kept: string[] = [];

    for (const m of msgs) {
      const text = Array.isArray(m.text)
        ? m.text.map((part) => (typeof part === 'string' ? part : part.text ?? '')).join('')
        : (m.text ?? '');
      if (!text.trim()) continue;
      const d = m.date ? new Date(m.date) : null;
      if (d && d < cutoff) continue;
      const dateLabel = d ? d.toISOString().slice(0, 10) : '';
      kept.push(`[${dateLabel}] ${m.from ?? 'User'}: ${text.trim()}`);
    }

    return {
      source: 'TELEGRAM_JSON',
      totalMessages: msgs.length,
      filteredMessages: kept.length,
      transcript: kept.join('\n').slice(-24_000),
    };
  }

  // WhatsApp .txt (handles multi-line messages)
  const lines = content.split(/\r?\n/);
  const lineStart = /^\[?(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}),?\s+[^\]]*\]?\s*(?:-|–)?\s*(.+)$/;
  const entries: { date: Date | null; line: string }[] = [];

  for (const raw of lines) {
    const match = raw.match(lineStart);
    if (match) {
      entries.push({ date: parseWhatsAppDate(match[1]), line: `${match[1]} ${match[2]}` });
    } else if (entries.length > 0 && raw.trim()) {
      entries[entries.length - 1].line += ` ${raw.trim()}`;
    }
  }

  const kept = entries
    .filter((e) => !e.date || e.date >= cutoff)
    .map((e) => e.line);

  return {
    source: 'WHATSAPP_TXT',
    totalMessages: entries.length,
    filteredMessages: kept.length,
    transcript: kept.join('\n').slice(-24_000),
  };
}
