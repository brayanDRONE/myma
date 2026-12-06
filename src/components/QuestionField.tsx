import { detailTriggered } from "../lib/validate";
import type { Question } from "../lib/formTypes";

type Props = {
  question: Question;
  value: string | string[] | undefined;
  detail: string;
  error?: string;
  onChange: (value: string | string[]) => void;
  onDetailChange: (value: string) => void;
};

export default function QuestionField({ question, value, detail, error, onChange, onDetailChange }: Props) {
  const errorId = `${question.id}-error`;
  const describedBy = error ? errorId : undefined;
  const selected = Array.isArray(value) ? value : value ? [value] : [];

  return (
    <fieldset className="question" aria-describedby={describedBy} aria-invalid={Boolean(error)}>
      <legend>
        {question.text}
        {question.required ? null : <span className="optional"> (opcional)</span>}
      </legend>

      {question.type === "text" && (
        <textarea
          id={`${question.id}-text`}
          rows={3}
          maxLength={2000}
          aria-label={question.text}
          aria-describedby={describedBy}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
        />
      )}

      {question.type !== "text" && (
        <div className="options">
          {question.options?.map((option) => {
            const inputId = `${question.id}-${option.value}`;
            const multiple = question.type === "multiple";
            return (
              <label key={option.value} htmlFor={inputId} className="option">
                <input
                  id={inputId}
                  type={multiple ? "checkbox" : "radio"}
                  name={question.id}
                  value={option.value}
                  checked={selected.includes(option.value)}
                  onChange={(event) => {
                    if (!multiple) return onChange(option.value);
                    onChange(
                      event.target.checked
                        ? [...selected, option.value]
                        : selected.filter((item) => item !== option.value),
                    );
                  }}
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      )}

      {question.detail && detailTriggered(question, value) && (
        <div className="detail">
          <label htmlFor={`${question.id}-detail`}>
            {question.detail.label}
          </label>
          <textarea
            id={`${question.id}-detail`}
            rows={3}
            maxLength={2000}
            value={detail}
            onChange={(event) => onDetailChange(event.target.value)}
          />
        </div>
      )}

      {error && <p id={errorId} className="field-error" role="alert">{error}</p>}
    </fieldset>
  );
}
