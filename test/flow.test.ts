import { readdirSync, readFileSync, statSync } from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consent: {
    approved: true,
    version: "test-v1",
    items: [{ id: "c1", title: "Consentimiento de prueba", text: "Texto de prueba." }],
    privacyNotice: "Privacidad de prueba.",
  },
  sendEmail: vi.fn(async (..._args: unknown[]) => true),
}));

vi.mock("../src/config/consent.js", () => ({ CONSENT: mocks.consent }));
vi.mock("../src/config/questions.js", () => ({
  SECTIONS: [
    {
      id: "s1",
      title: "Sección de prueba",
      questions: [
        {
          id: "q1", type: "single", required: true, text: "Única",
          options: [{ value: "a", label: "A" }, { value: "b", label: "B" }],
          detail: { triggerValues: ["b"], label: "Detalle", required: true },
        },
        {
          id: "q2", type: "multiple", required: true, text: "Múltiple",
          options: [{ value: "x", label: "X" }, { value: "y", label: "Y" }],
        },
        { id: "q3", type: "text", required: false, text: "Libre" },
      ],
    },
  ],
}));
vi.mock("../api/_lib/email.js", () => ({ sendConsentPdf: mocks.sendEmail }));

import invitationHandler from "../api/invitation.js";
import adminInvitations from "../api/admin/invitations.js";
import login from "../api/admin/login.js";
import submitHandler from "../api/submit.js";
import { createInvitationToken, type Invitation } from "../api/_lib/storage.js";
import { createConsentPdf } from "../api/_lib/pdf.js";
import { resetMemoryStore } from "../api/_lib/usage.js";
import { SECTIONS } from "../src/config/questions.js";
import { validateSections } from "../src/lib/validate.js";
import { buildWhatsAppUrl } from "../src/lib/whatsapp.js";

type Res = { status: number; body: any; headers: Record<string, string> };

function call(handler: (req: any, res: any) => unknown, req: Record<string, unknown>): Promise<Res> {
  return new Promise((resolve) => {
    const res: any = { status: 200, headers: {} as Record<string, string> };
    res.setHeader = (k: string, v: string) => { res.headers[k] = v; };
    res.status = (code: number) => { res.code = code; return res; };
    res.json = (body: unknown) => { resolve({ status: res.code, body, headers: res.headers }); return res; };
    void handler({ method: "GET", headers: {}, query: {}, ...req }, res);
  });
}

const salt = randomBytes(16);
const password = "contraseña-de-prueba-123";

beforeEach(() => {
  process.env.SESSION_SECRET = "s".repeat(40);
  process.env.APP_BASE_URL = "https://app.example.test";
  process.env.ADMIN_PASSWORD_HASH = `scrypt$${salt.toString("base64url")}$${scryptSync(password, salt, 64).toString("base64url")}`;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.KV_REST_API_URL;
  mocks.consent.approved = true;
  mocks.sendEmail.mockClear();
  mocks.sendEmail.mockResolvedValue(true);
  resetMemoryStore();
});

const invitation = (overrides: Partial<Invitation> = {}): Invitation => ({
  id: randomBytes(24).toString("base64url"),
  firstName: "Persona",
  lastName: "Ficticia",
  rut: "11111111-1",
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
  ...overrides,
});

const validBody = (token: string) => ({
  token,
  consentVersion: "test-v1",
  consents: { c1: true },
  answers: { q1: "b", q2: ["x"] },
  details: { q1: "Detalle ficticio" },
});

describe("validación compartida", () => {
  it("exige respuestas obligatorias y detalle condicional", () => {
    const result = validateSections(SECTIONS, { q1: "b" }, {});
    expect(result.ok).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual(["q1", "q2"]);
  });
  it("rechaza opciones inválidas y preguntas desconocidas", () => {
    expect(validateSections(SECTIONS, { q1: "zzz", q2: ["x"] }, {}).ok).toBe(false);
    expect(validateSections(SECTIONS, { q1: "a", q2: ["x"], extra: "1" }, {}).ok).toBe(false);
  });
  it("descarta detalles que no corresponden", () => {
    const result = validateSections(SECTIONS, { q1: "a", q2: ["x", "y"] }, { q1: "no aplica" });
    expect(result.ok).toBe(true);
    expect(result.details).toEqual({});
  });
});

describe("panel y enlaces", () => {
  it("bloquea el panel sin sesión", async () => {
    expect((await call(adminInvitations, {})).status).toBe(401);
    expect((await call(adminInvitations, { method: "POST", headers: { origin: "https://app.example.test" }, body: {} })).status).toBe(401);
  });

  it("rechaza contraseña incorrecta, inicia sesión y crea un enlace con vencimiento", async () => {
    const origin = { origin: "https://app.example.test", host: "app.example.test" };
    expect((await call(login, { method: "POST", headers: origin, body: { password: "mala" } })).status).toBe(401);
    const ok = await call(login, { method: "POST", headers: origin, body: { password } });
    expect(ok.status).toBe(200);
    const cookie = ok.headers["Set-Cookie"].split(";")[0].split("=");

    const created = await call(adminInvitations, {
      method: "POST",
      headers: origin,
      cookies: { [cookie[0]]: cookie[1] },
      body: { firstName: "Persona", lastName: "Ficticia", rut: "11.111.111-1" },
    });
    expect(created.status).toBe(201);
    const badRut = await call(adminInvitations, {
      method: "POST",
      headers: origin,
      cookies: { [cookie[0]]: cookie[1] },
      body: { firstName: "Persona", lastName: "Ficticia", rut: "11111111-2" },
    });
    expect(badRut.status).toBe(400);
    expect(created.body.link).toMatch(/^https:\/\/app\.example\.test\/formulario\/.{80,}/);
    expect(new Date(created.body.invitation.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("un enlace vencido o alterado no es válido", async () => {
    const expired = createInvitationToken(invitation({ expiresAt: new Date(Date.now() - 1000).toISOString() }));
    expect((await call(invitationHandler, { query: { token: expired } })).status).toBe(404);
    const good = createInvitationToken(invitation());
    expect((await call(invitationHandler, { query: { token: good } })).status).toBe(200);
    expect((await call(invitationHandler, { query: { token: good.slice(0, -2) + "xx" } })).status).toBe(404);
  });
});

describe("envío", () => {
  it("valida en el servidor sin consumir el enlace", async () => {
    const token = createInvitationToken(invitation());
    const bad = await call(submitHandler, { method: "POST", body: { ...validBody(token), answers: { q1: "b" } } });
    expect(bad.status).toBe(400);
    expect((await call(submitHandler, { method: "POST", body: validBody(token) })).status).toBe(200);
  });

  it("exige todos los consentimientos y la versión vigente", async () => {
    const token = createInvitationToken(invitation());
    expect((await call(submitHandler, { method: "POST", body: { ...validBody(token), consents: {} } })).status).toBe(400);
    expect((await call(submitHandler, { method: "POST", body: { ...validBody(token), consentVersion: "otra" } })).status).toBe(400);
  });

  it("permite un solo envío y envía el PDF", async () => {
    const token = createInvitationToken(invitation());
    expect((await call(submitHandler, { method: "POST", body: validBody(token) })).status).toBe(200);
    const pdf = mocks.sendEmail.mock.calls[0][1] as Uint8Array;
    expect(Buffer.from(pdf).subarray(0, 4).toString()).toBe("%PDF");
    expect((await call(submitHandler, { method: "POST", body: validBody(token) })).status).toBe(410);
    expect((await call(invitationHandler, { query: { token } })).status).toBe(410);
    expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("libera el enlace si el correo falla para poder reintentar", async () => {
    const token = createInvitationToken(invitation());
    mocks.sendEmail.mockResolvedValueOnce(false);
    expect((await call(submitHandler, { method: "POST", body: validBody(token) })).status).toBe(503);
    expect((await call(submitHandler, { method: "POST", body: validBody(token) })).status).toBe(200);
  });

  it("bloquea el envío real mientras los textos no estén aprobados", async () => {
    mocks.consent.approved = false;
    const token = createInvitationToken(invitation());
    expect((await call(submitHandler, { method: "POST", body: validBody(token) })).status).toBe(503);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});

describe("PDF", () => {
  it("se genera con varias secciones y consentimientos", async () => {
    const bytes = await createConsentPdf({
      id: "abc123",
      invitation: invitation(),
      answers: { q1: "b", q2: ["x", "y"] },
      details: { q1: "Detalle ficticio" },
      consents: mocks.consent.items,
      consentVersion: "test-v1",
      acceptedAt: new Date().toISOString(),
      submittedAt: new Date().toISOString(),
    });
    expect(Buffer.from(bytes).subarray(0, 4).toString()).toBe("%PDF");
  });
});

describe("WhatsApp", () => {
  it("genera el enlace solo con un teléfono utilizable", () => {
    expect(buildWhatsAppUrl("", "hola")).toBeNull();
    expect(buildWhatsAppUrl("123", "hola")).toBeNull();
    expect(buildWhatsAppUrl("+56 9 1234 5678", "hola ficticio")).toBe("https://wa.me/56912345678?text=hola%20ficticio");
    expect(buildWhatsAppUrl("0912345678", "x", "56")).toContain("https://wa.me/56912345678");
  });
});

describe("requisitos del proyecto", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? files(full) : [full];
    });

  it("no usa videos, GIF ni animaciones", () => {
    const source = [...files("src"), ...files("public"), "index.html"];
    expect(source.filter((f) => /\.(gif|mp4|webm|mov|ogv)$/i.test(f))).toEqual([]);
    const code = source.filter((f) => /\.(tsx?|css|html)$/.test(f) && !f.endsWith("styles.css.map"));
    for (const file of code) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/<video|@keyframes|animation\s*:|animation-name|transition\s*:|requestAnimationFrame|<canvas/i);
    }
  });

  it("la demostración no llama a la API", () => {
    const demo = readFileSync("src/pages/Demo.tsx", "utf8") + readFileSync("src/pages/demoData.ts", "utf8");
    expect(demo).not.toMatch(/fetch\(|\/api\//);
  });
});
