import { streamResponse } from "@lovable.dev/ai-gateway";

export type SessionRow = { id: string; user_id: string; device: string; activity: string; title: string | null; last_seen: string };
export type SessionFlag = { user_id: string; level: "ok" | "duplicado" | "partilha"; reason: string };

/** Accounts with 2+ live sessions are the only ones worth a look. */
export function multiSessionAccounts(rows: SessionRow[]) {
  const by = new Map<string, SessionRow[]>();
  for (const r of rows) by.set(r.user_id, [...(by.get(r.user_id) ?? []), r]);
  return [...by].filter(([, l]) => l.length > 1);
}

const schema = {
  type: "object", additionalProperties: false, required: ["accounts"],
  properties: { accounts: { type: "array", items: {
    type: "object", additionalProperties: false, required: ["user_id", "level", "reason"],
    properties: {
      user_id: { type: "string" },
      level: { type: "string", enum: ["ok", "duplicado", "partilha"] },
      reason: { type: "string" },
    },
  } } },
} as const;

export async function analyseSessions(rows: SessionRow[]): Promise<SessionFlag[]> {
  const groups = multiSessionAccounts(rows);
  if (!groups.length) return [];
  const input = groups.map(([user_id, l]) => ({
    user_id, sessions: l.map((s) => ({ device: s.device, activity: s.activity, title: s.title, last_seen: s.last_seen })),
  }));
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions:
      "És um analista de uma app IPTV. Cada conta pode ter até 3 aparelhos. Para cada conta indica level: " +
      "'duplicado' se parecer o mesmo aparelho/pessoa duas vezes (mesmo tipo de aparelho e mesmo conteúdo, ex. separador esquecido), " +
      "'partilha' se parecer a conta usada por pessoas diferentes (aparelhos distintos a ver coisas diferentes em simultâneo, várias TVs), " +
      "'ok' se for uso normal de uma pessoa (ex. telemóvel com app aberta e TV a ver). reason: 1 frase curta em português europeu.",
    input: [{ role: "user", content: JSON.stringify(input) }],
    text: { format: { type: "json_schema", name: "session_flags", schema, strict: true } },
  });
  let out = "";
  for await (const ev of stream) if (ev.type === "response.output_text.delta") out += ev.delta;
  const ids = new Set(groups.map(([id]) => id));
  return (JSON.parse(out) as { accounts: SessionFlag[] }).accounts.filter((a) => ids.has(a.user_id));
}
