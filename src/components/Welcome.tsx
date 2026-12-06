import { BRAND } from "../config/brand";

type Props = { onStart: () => void };

export default function Welcome({ onStart }: Props) {
  const image = BRAND.images.welcome;
  return (
    <section
      className="welcome-stage"
      aria-label={`Bienvenida a ${BRAND.name}`}
      style={image ? ({ "--welcome-image": `url(${image})` } as React.CSSProperties) : undefined}
    >
      <div className="welcome-frame">
        {image && (
          <img className="welcome-image" src={image} alt={`${BRAND.name} Belleza consciente. Tu mirada, tu momento. Lifting de pestañas.`} />
        )}
        <button type="button" className="secondary welcome-button" onClick={onStart}>Comenzar</button>
      </div>
    </section>
  );
}