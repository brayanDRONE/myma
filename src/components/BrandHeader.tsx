import { BRAND } from "../config/brand";

export default function BrandHeader() {
  const { logo } = BRAND.images;
  return (
    <header className="brand-header">
      <div className="brand-overlay">
        {logo ? <img className="brand-logo" src={logo} alt={BRAND.name} /> : <p className="brand-name">{BRAND.name}</p>}
        <h1>{BRAND.formTitle}</h1>
      </div>
    </header>
  );
}
