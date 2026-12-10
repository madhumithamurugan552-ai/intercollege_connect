export default function Select({ label, id, options = [], className = '', ...props }) {
  return (
    <label className={`field ${className}`} htmlFor={id}>
      {label && <span className="field-label">{label}</span>}
      <select id={id} className="control" defaultValue="" {...props}>
        <option value="" disabled>Select an option</option>
        {options.map((option) => (
          <option key={typeof option === 'string' ? option : option.value} value={typeof option === 'string' ? option : option.value}>
            {typeof option === 'string' ? option : option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
