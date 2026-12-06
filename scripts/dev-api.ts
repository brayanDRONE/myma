import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

// Solo desarrollo local: ejecuta las funciones de /api dentro del servidor de Vite
// para poder probar el panel sin `vercel dev`. No forma parte del despliegue.
export function devApi(): Plugin {
  return {
    name: "dev-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        if (!url.pathname.startsWith("/api/")) return next();
        try {
          const module = await server.ssrLoadModule(`/api${url.pathname.slice(4)}.ts`);
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const raw = Buffer.concat(chunks).toString();
          const cookies = Object.fromEntries(
            (req.headers.cookie ?? "").split(";").filter(Boolean).map((pair) => {
              const [name, ...rest] = pair.trim().split("=");
              return [name, rest.join("=")];
            }),
          );
          const fake = Object.assign(req, {
            body: raw ? JSON.parse(raw) : undefined,
            cookies,
            query: Object.fromEntries(url.searchParams),
          });
          const reply = Object.assign(res, {
            status(code: number) { res.statusCode = code; return reply; },
            json(body: unknown) {
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(body));
              return reply;
            },
          });
          await module.default(fake, reply);
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: error instanceof Error ? error.message : "Error" }));
        }
      });
    },
  };
}
