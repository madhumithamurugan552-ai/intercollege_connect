export default function Input({ label, id, className = '', ...props }) {
  return (
    <label className={`field ${className}`} htmlFor={id}>
      {label && <span className="field-label">{label}</span>}
      <input id={id} className="control" {...props} />
    </label>
  );
}
