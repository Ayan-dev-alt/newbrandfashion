export default function BrandLogo({ className = "" }) {
  return (
    <img
      className={`brand-logo ${className}`.trim()}
      src="/new-brand-logo.jpeg"
      alt="New Brand Fashion"
    />
  );
}
