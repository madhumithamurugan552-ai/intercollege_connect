import { motion } from 'framer-motion';

export default function GradientButton({ children, className = '', variant = 'primary', ...props }) {
  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      className={`gradient-button ${variant === 'subtle' ? 'button-subtle' : ''} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}
