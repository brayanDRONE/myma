import { useEffect, useState } from "react";
import BrandHeader from "./components/BrandHeader";
import Welcome from "./components/Welcome";
import FormWizard, { type SubmitPayload, type SubmitResult } from "./components/FormWizard";
import { BRAND } from "./config/brand";
import { CONSENT } from "./config/consent";
import { SECTIONS } from "./config/questions";
import Admin from "./pages/Admin";
import Demo from "./pages/Demo";

const path = window.location.pathname;
const invitationToken = path.match(/^\/formulario\/([\w~-]+)\/?$/)?.[1] ?? null;

function FormPage({ token }: { token: string }) {
  const [person, setPerson] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/invitation?token=${encodeURIComponent(token)}`)
      .then(async (response) => {
        const result = await response.json() as {
          error?: string;
          configured?: boolean;
          invitation?: { firstName: string; lastName: string };
        };
        if (!response.ok || !result.invitation) throw new Error(result.error ?? "El enlace no está disponible.");
        if (!result.configured) throw new Error("El formulario aún no está disponible.");
        if (active) {
          setPerson(`${result.invitation.firstName} ${result.invitation.lastName}`);
          setStatus("ready");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "El enlace no está disponible.");
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [token]);

  const submit = async (payload: SubmitPayload): Promise<SubmitResult> => {
    const response = await fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, ...payload, consentVersion: CONSENT.version }),
    });
    const result = await response.json() as { error?: string; message?: string; fields?: Record<string, string> };
    if (!response.ok) {
      return { ok: false, error: result.error ?? "No se pudo enviar el formulario.", fields: result.fields };
    }
    return { ok: true, message: result.message ?? "Formulario recibido." };
  };

  return (
    <main className="page">
      {(status !== "ready" || started) && <BrandHeader />}
      {status === "ready" && !started && <Welcome onStart={() => setStarted(true)} />}
      {status === "loading" && <p role="status">Cargando…</p>}
      {status === "error" && <p className="banner" role="alert">{message}</p>}
      {status === "ready" && started && (
        <>
          <p className="lead">Hola, {person}. {BRAND.formIntro}</p>
          <FormWizard
            sections={SECTIONS}
            consentItems={CONSENT.items}
            privacyNotice={CONSENT.privacyNotice}
            onSubmit={submit}
          />
        </>
      )}
    </main>
  );
}

export default function App() {
  if (path === "/admin") return <Admin />;
  if (path === "/demo") return <Demo />;
  if (invitationToken) return <FormPage token={invitationToken} />;
  return (
    <main className="page">
      <BrandHeader />
      <p className="lead">Para completar tu ficha, usa el enlace personal que te envió la profesional.</p>
    </main>
  );
}
