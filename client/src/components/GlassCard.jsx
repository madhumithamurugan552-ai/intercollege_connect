export default function GlassCard({ children, className = '', ...props }) {
  return <div className={`glass-card ${className}`} {...props}>{children}</div>;
}
