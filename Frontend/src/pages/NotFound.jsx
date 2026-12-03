import { motion } from 'motion/react';
import Button from '../components/ui/Button.jsx';
import { Page } from '../components/ui/bits.jsx';

export default function NotFound() {
  return (
    <Page className="flex min-h-[80dvh] flex-col items-center justify-center text-center">
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="font-display text-6xl leading-none text-subtle"
      >
        404
      </motion.p>
      <h1 className="mt-4 text-2xl">This page isn’t here</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">The link may be broken, or the page was removed.</p>
      <div className="mt-6 flex gap-3">
        <Button to="/">Take me home</Button>
        <Button to="/videos" variant="outline">
          Watch something
        </Button>
      </div>
    </Page>
  );
}
