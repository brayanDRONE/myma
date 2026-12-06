import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { BRAND, PANEL_FIELDS, PHONE_FIELD } from "../config/brand";
import { buildWhatsAppUrl } from "../lib/whatsapp";

type ApiResult<T> = T & { error?: string };

async function requestJson<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const result = await response.json() as ApiResult<T>;
  if (!response.ok) throw new Error(result.error ?? "No se pudo completar la solicitud.");
  return result;
}

const emptyForm = () => Object.fromEntries(PANEL_FIELDS.map((field) => [field.id, ""]));

export default function Admin() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [values, setValues] = useState<Record<string, string>>(emptyForm);
  const [phone, setPhone] = useState("");
  const [link, setLink] = useState("");
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (link) resultRef.current?.scrollIntoView({ block: "center" });
  }, [link]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      await requestJson("/api/admin/invitations");
      setAuthenticated(true);
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "Inicia sesión para continuar.") {
        setMessage(error instanceof Error ? error.message : "No se pudo cargar el panel.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    try {
      await requestJson("/api/admin/login", { method: "POST", body: JSON.stringify({ password }) });
      setPassword("");
      await loadDashboard();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo iniciar sesión.");
    }
  };

  const createInvitation = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    setLink("");
    setWhatsapp(null);
    try {
      const result = await requestJson<{ link: string; invitation: { expiresAt: string } }>(
        "/api/admin/invitations",
        { method: "POST", body: JSON.stringify(values) },
      );
      const greeting = `${values.firstName ?? ""}`.trim();
      const text = `Hola ${greeting}, completa tu formulario de ${BRAND.name}: ${result.link}`;
      setLink(result.link);
      // Sin teléfono válido, WhatsApp deja elegir el contacto.
      setWhatsapp(
        buildWhatsAppUrl(phone, text, PHONE_FIELD.defaultCountryCode) ??
          `https://wa.me/?text=${encodeURIComponent(text)}`,
      );
      setMessage(
        `Enlace creado de un solo uso. Vence el ${new Date(result.invitation.expiresAt).toLocaleString("es-CL")}.` +
          (phone.trim() && !buildWhatsAppUrl(phone, "", PHONE_FIELD.defaultCountryCode)
            ? " El teléfono no parece válido: elige el contacto en WhatsApp o copia el enlace."
            : ""),
      );
      setValues(emptyForm());
      setPhone("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo crear el enlace.");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Enlace copiado.");
    } catch {
      setMessage("No se pudo copiar. Selecciona el enlace y cópialo manualmente.");
    }
  };

  const logout = async () => {
    try {
      await requestJson("/api/admin/logout", { method: "POST", body: "{}" });
      setAuthenticated(false);
      setLink("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo cerrar sesión.");
    }
  };

  return (
    <main className="page">
      <section className="card">
        <div className="admin-title">
          {BRAND.images.logo && <img className="brand-logo" src={BRAND.images.logo} alt="" />}
          <h1>Panel de {BRAND.name}</h1>
        </div>
        {!authenticated ? (
          <form onSubmit={login} className="stack">
            <label htmlFor="admin-password">Contraseña</label>
            <input id="admin-password" type="password" autoComplete="current-password" required
              value={password} onChange={(event) => setPassword(event.target.value)} />
            <button className="primary" type="submit">Iniciar sesión</button>
          </form>
        ) : (
          <>
            <div className="toolbar">
              <h2>Nueva solicitud</h2>
              <button className="secondary" type="button" onClick={() => void logout()}>Cerrar sesión</button>
            </div>
            <form onSubmit={createInvitation} className="admin-form">
              {PANEL_FIELDS.map((field) => (
                <div key={field.id} className={`stack admin-field admin-field-${field.id}`}>
                  <label htmlFor={`f-${field.id}`}>{field.label}{field.required ? "" : " (opcional)"}</label>
                  <input id={`f-${field.id}`} required={field.required} maxLength={field.maxLength}
                    autoComplete="off"
                    value={values[field.id]} onChange={(event) => setValues({ ...values, [field.id]: event.target.value })} />
                </div>
              ))}
              <div className="stack admin-field admin-field-phone">
                <label htmlFor="f-phone">{PHONE_FIELD.label}</label>
                <input id="f-phone" type="tel" autoComplete="off" value={phone} onChange={(event) => setPhone(event.target.value)} />
              </div>
              <button className="primary admin-submit" type="submit">Generar enlace</button>
            </form>
            {link && (
              <div className="generated" ref={resultRef} tabIndex={-1}>
                <h3>Enlace listo</h3>
                <label htmlFor="generated-link">Enlace personal</label>
                <input id="generated-link" readOnly value={link} onFocus={(event) => event.target.select()} />
                <div className="share-actions">
                  <button className="secondary share-button" type="button" onClick={() => void copyLink()}>
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="11" height="11" rx="2" />
                      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
                    </svg>
                    Copiar enlace
                  </button>
                  {whatsapp && (
                    <a className="whatsapp-button" href={whatsapp} target="_blank" rel="noreferrer">
                      <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" fill="currentColor">
                        <path d="M16.04 3C8.84 3 3 8.83 3 16.02c0 2.3.6 4.55 1.74 6.52L3 29l6.64-1.7a13 13 0 0 0 6.4 1.64h.01C23.2 28.94 29 23.1 29 15.92 29 8.83 23.22 3 16.04 3Zm0 23.7h-.01a10.7 10.7 0 0 1-5.45-1.5l-.39-.23-3.94 1.01 1.05-3.84-.25-.4a10.67 10.67 0 0 1-1.64-5.7c0-5.9 4.82-10.7 10.74-10.7 2.87 0 5.56 1.12 7.59 3.14a10.6 10.6 0 0 1 3.14 7.57c0 5.9-4.82 10.65-10.74 10.65Zm5.9-8c-.32-.16-1.9-.94-2.2-1.05-.3-.1-.51-.16-.73.17-.22.32-.84 1.05-1.03 1.27-.19.21-.38.24-.7.08-.32-.16-1.36-.5-2.59-1.6a9.7 9.7 0 0 1-1.8-2.23c-.19-.32 0-.5.14-.66.15-.14.32-.38.48-.57.16-.19.22-.32.32-.54.1-.21.05-.4-.03-.56-.08-.16-.73-1.76-1-2.4-.26-.63-.53-.54-.73-.55h-.62c-.21 0-.56.08-.85.4-.3.32-1.12 1.1-1.12 2.68 0 1.58 1.15 3.1 1.31 3.32.16.21 2.26 3.45 5.47 4.84.76.33 1.36.52 1.82.67.77.24 1.46.2 2.01.12.61-.09 1.9-.78 2.17-1.53.27-.75.27-1.4.19-1.53-.08-.13-.3-.21-.62-.37Z" />
                      </svg>
                      Compartir por WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}
          </>
        )}
        {loading && <p>Cargando…</p>}
        <p role="status" aria-live="polite">{message}</p>
        <p className="privacy">
          Las fichas contienen información sensible. Usa una contraseña robusta y guarda los secretos solo en
          variables de entorno.
        </p>
      </section>
    </main>
  );
}
