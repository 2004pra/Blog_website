import { motion } from 'motion/react';
import Button from '../components/ui/Button.jsx';
import { Page } from '../components/ui/bits.jsx';

export default function NotFound() {
  return (
    <Page className="flex min-h-[80dvh] flex-col items-center justify-center text-center">
      <motion.p
        initial={{ opacity: 0, scale: 0.8, rotate: -6 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 14 }}
        className="text-gradient font-display text-[9rem] font-bold leading-none tracking-tighter sm:text-[12rem]"
      >
        404
      </motion.p>
      <h1 className="mt-2 text-3xl font-semibold">
        This page wandered <span className="font-serif font-normal italic">off.</span>
      </h1>
      <p className="mt-3 max-w-sm text-muted">The link might be broken, or the page was removed.</p>
      <div className="mt-8 flex gap-3">
        <Button to="/">Take me home</Button>
        <Button to="/videos" variant="outline">
          Watch something
        </Button>
      </div>
    </Page>
  );
}
