// Control de uso único de los enlaces. Solo se guarda el identificador del
// enlace y una marca de "usado"; nunca respuestas ni datos de la clienta.
// Producción: Upstash Redis / Vercel KV por REST. Desarrollo y pruebas: memoria.

const memory = new Map<string, number>();

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

export function usageStoreAvailable() {
  return Boolean(redisConfig()) || process.env.NODE_ENV !== "production";
}

async function redis(command: (string | number)[]) {
  const config = redisConfig()!;
  const response = await fetch(config.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  if (!response.ok) throw new Error("usage_store_error");
  return ((await response.json()) as { result: unknown }).result;
}

const key = (id: string) => `invitation-used:${id}`;

export async function isUsed(id: string): Promise<boolean> {
  if (!redisConfig()) {
    const until = memory.get(id);
    return until !== undefined && until > Date.now();
  }
  return (await redis(["EXISTS", key(id)])) === 1;
}

// Reserva atómica del enlace. Devuelve false si ya fue reservado/usado.
export async function claim(id: string, expiresAt: string): Promise<boolean> {
  const seconds = Math.max(60, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000) + 3600);
  if (!redisConfig()) {
    if (await isUsed(id)) return false;
    memory.set(id, Date.now() + seconds * 1000);
    return true;
  }
  return (await redis(["SET", key(id), "1", "NX", "EX", seconds])) === "OK";
}

// Libera la reserva cuando el envío falla para que la clienta pueda reintentar.
export async function release(id: string): Promise<void> {
  if (!redisConfig()) {
    memory.delete(id);
    return;
  }
  await redis(["DEL", key(id)]);
}

export function resetMemoryStore() {
  memory.clear();
}
