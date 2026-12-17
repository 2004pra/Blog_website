import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, BookOpen, Clapperboard, PenLine } from 'lucide-react';
import Modal from '../components/ui/Modal.jsx';

const OPTIONS = [
  {
    to: '/create',
    icon: BookOpen,
    title: 'Start a story',
    body: 'A book, comic, webtoon or panel comic — yours alone, or open for anyone to continue.',
    tint: 'bg-accent text-on-accent',
  },
  {
    to: '/create-post',
    icon: PenLine,
    title: 'Quick post',
    body: 'Share a thought, an idea or a long read.',
    tint: 'bg-ember text-white',
  },
  {
    to: '/upload-video',
    icon: Clapperboard,
    title: 'Upload a video',
    body: 'Post a video blog for the community.',
    tint: 'bg-gold text-ink',
  },
];

export default function CreateModal({ open, onClose }) {
  const navigate = useNavigate();

  return (
    <Modal open={open} onClose={onClose} title="Create">
      <div className="grid gap-3 p-5">
        {OPTIONS.map((option, i) => (
          <motion.button
            key={option.to}
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 + i * 0.06 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              onClose();
              navigate(option.to);
            }}
            className="group flex items-center gap-4 rounded-md border border-line bg-elevated p-4 text-left transition-colors hover:border-line-strong hover:bg-hover"
          >
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${option.tint}`}
            >
              <option.icon size={22} />
            </span>
            <span className="flex-1">
              <span className="block font-display text-base font-semibold">{option.title}</span>
              <span className="block text-sm text-muted">{option.body}</span>
            </span>
            <ArrowUpRight
              size={18}
              className="text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-text"
            />
          </motion.button>
        ))}
      </div>
    </Modal>
  );
}
