import { Fragment, useEffect, useRef, useState } from "react";
import QuestionField from "./QuestionField";
import type { ConsentItem } from "../config/consent";
import type { Answers, Details, Section } from "../lib/formTypes";
import { validateConsents, validateQuestion, validateSections } from "../lib/validate";

export type SubmitPayload = {
  answers: Answers;
  details: Details;
  consents: Record<string, boolean>;
};
export type SubmitResult =
  | { ok: true; message: string }
  | { ok: false; error: string; fields?: Record<string, string> };

type Props = {
  sections: Section[];
  consentItems: ConsentItem[];
  privacyNotice: string;
  onSubmit: (payload: SubmitPayload) => Promise<SubmitResult>;
};

export default function FormWizard({ sections, consentItems, privacyNotice, onSubmit }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [details, setDetails] = useState<Details>({});
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const total = sections.length + 1;
  const isConsentStep = step === sections.length;

  useEffect(() => {
    headingRef.current?.focus();
  }, [step, doneMessage]);

  const validateStep = () => {
    const section = sections[step];
    const next: Record<string, string> = {};
    for (const question of section.questions) {
      const result = validateQuestion(question, answers[question.id], details[question.id]);
      if (result.error) next[question.id] = result.error;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    setBanner("");
    if (validateStep()) setStep(step + 1);
    else setBanner("Revisa las preguntas marcadas para continuar.");
  };

  const submit = async () => {
    setBanner("");
    const result = validateSections(sections, answers, details);
    if (!result.ok) {
      setErrors(result.errors);
      const first = sections.findIndex((s) => s.questions.some((q) => result.errors[q.id]));
      if (first >= 0) setStep(first);
      setBanner("Revisa las preguntas marcadas.");
      return;
    }
    if (!validateConsents(consentItems, consents)) {
      setBanner("Debes aceptar todas las declaraciones para enviar.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await onSubmit({ answers: result.answers, details: result.details, consents });
      if (response.ok) {
        setDoneMessage(response.message);
      } else {
        setBanner(response.error);
        if (response.fields) setErrors(response.fields);
      }
    } catch {
      setBanner("No se pudo enviar. Revisa tu conexión e inténtalo nuevamente; tus respuestas siguen aquí.");
    } finally {
      setSubmitting(false);
    }
  };

  if (doneMessage) {
    return (
      <section className="card" aria-live="polite">
        <h2 ref={headingRef} tabIndex={-1}>Envío completado</h2>
        <p>{doneMessage}</p>
      </section>
    );
  }

  const section = sections[step];
  return (
    <section className="card">
      <p className="step-label">Paso {step + 1} de {total}</p>
      <h2 ref={headingRef} tabIndex={-1}>{isConsentStep ? "Declaraciones y consentimiento" : section.title}</h2>
      {!isConsentStep && section.description && <p className="lead">{section.description}</p>}

      {!isConsentStep && section.questions.map((question) => (
        <Fragment key={question.id}>
        {question.group && <h3 className="group-title">{question.group}</h3>}
        <QuestionField
          question={question}
          value={answers[question.id]}
          detail={details[question.id] ?? ""}
          error={errors[question.id]}
          onChange={(value) => {
            setAnswers((current) => ({ ...current, [question.id]: value }));
            setErrors((current) => ({ ...current, [question.id]: "" }));
          }}
          onDetailChange={(value) => setDetails((current) => ({ ...current, [question.id]: value }))}
        />
        </Fragment>
      ))}

      {isConsentStep && (
        <>
          {privacyNotice && <p className="privacy">{privacyNotice}</p>}
          {consentItems.map((item) => (
            <div key={item.id} className="consent-item">
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <label className="option">
                <input
                  type="checkbox"
                  checked={consents[item.id] === true}
                  onChange={(event) => setConsents((current) => ({ ...current, [item.id]: event.target.checked }))}
                />
                <span>Acepto las condiciones</span>
              </label>
            </div>
          ))}
        </>
      )}

      {banner && <p className="banner" role="alert">{banner}</p>}

      <div className="actions">
        <button type="button" className="secondary" disabled={step === 0 || submitting} onClick={() => { setBanner(""); setStep(step - 1); }}>
          Anterior
        </button>
        {isConsentStep ? (
          <button type="button" className="primary" disabled={submitting} onClick={() => void submit()}>
            {submitting ? "Enviando…" : banner ? "Reintentar envío" : "Enviar"}
          </button>
        ) : (
          <button type="button" className="primary" onClick={goNext}>Siguiente</button>
        )}
      </div>
    </section>
  );
}
