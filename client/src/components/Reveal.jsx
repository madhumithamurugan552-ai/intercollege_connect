import { motion } from 'framer-motion';

const elements = {
  article: motion.article,
  div: motion.div,
  section: motion.section
};

export default function Reveal({ as = 'div', children, className = '', delay = 0, ...props }) {
  const Element = elements[as] || motion.div;

  return (
    <Element
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16, margin: '0px 0px -48px 0px' }}
      transition={{ duration: 0.52, delay, ease: [0.2, 0, 0, 1] }}
      {...props}
    >
      {children}
    </Element>
  );
}