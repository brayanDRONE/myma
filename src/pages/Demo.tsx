import { useState } from "react";
import FormWizard from "../components/FormWizard";
import BrandHeader from "../components/BrandHeader";
import Welcome from "../components/Welcome";
import { CONSENT } from "../config/consent";
import { SECTIONS } from "../config/questions";
import { DEMO_PERSON } from "./demoData";

// Modo demostración: usa las preguntas y textos reales, pero nunca llama a la API,
// no crea enlaces y no envía nada; todo ocurre en el navegador.
export default function Demo() {
  const [started, setStarted] = useState(false);
  return (
    <main className="page">
      {!started ? (
        <Welcome onStart={() => setStarted(true)} />
      ) : (
        <>
          <p className="demo-notice" role="note">
            Demostración con persona ficticia. No se envía ni se guarda información.
          </p>
          <BrandHeader />
          <p className="lead">Hola, {DEMO_PERSON}.</p>
          <FormWizard
            sections={SECTIONS}
            consentItems={CONSENT.items}
            privacyNotice={CONSENT.privacyNotice}
            onSubmit={async () => ({ ok: true, message: "Demostración completada. No se envió nada." })}
          />
        </>
      )}
    </main>
  );
}
