// Shared facts about stories: formats, fonts, panel layouts.
import { BookOpen, Columns2, LayoutGrid, Image as ImageIcon, ScrollText } from 'lucide-react';

export const FORMATS = {
  text: {
    label: 'Book',
    long: 'Novel or short story',
    body: 'Chapters of writing, with GIFs and pictures between paragraphs. Read like a real book.',
    icon: BookOpen,
  },
  comic: {
    label: 'Comic',
    long: 'Comic or manga',
    body: 'Pages you drew anywhere — Procreate, Clip Studio, paper. Upload them, read with page turns.',
    icon: Columns2,
  },
  webtoon: {
    label: 'Webtoon',
    long: 'Webtoon or manhwa',
    body: 'Tall vertical strips, read top to bottom with no gaps.',
    icon: ScrollText,
  },
  panels: {
    label: 'Panels',
    long: 'Panel comic',
    body: 'No drawing needed: pick a layout, drop in pictures or GIFs, add speech bubbles.',
    icon: LayoutGrid,
  },
  picture: {
    label: 'Picture book',
    long: 'Picture book',
    body: 'A picture and a few lines on every page.',
    icon: ImageIcon,
  },
};

export const FORMAT_KEYS = Object.keys(FORMATS);

// Fonts a writer can pick. The value is the CSS font-family, stored as is.
export const FONTS = [
  { label: 'Literata', css: "'Literata', Georgia, serif" },
  { label: 'Garamond', css: "'EB Garamond', Georgia, serif" },
  { label: 'Lora', css: "'Lora', Georgia, serif" },
  { label: 'Inter', css: "'Inter', system-ui, sans-serif" },
  { label: 'Grotesk', css: "'Space Grotesk', system-ui, sans-serif" },
  { label: 'Handwritten', css: "'Caveat', cursive" },
  { label: 'Typewriter', css: "'Special Elite', 'Courier New', monospace" },
  { label: 'Comic', css: "'Bangers', 'Impact', sans-serif" },
];
export const DEFAULT_FONT = FONTS[0].css;

// Panel layouts: grid template + how many cells. Areas are named a, b, c…
export const LAYOUTS = {
  1: { cells: 1, label: 'One', grid: { gridTemplate: '"a" 1fr / 1fr' } },
  '2h': { cells: 2, label: 'Two rows', grid: { gridTemplate: '"a" 1fr "b" 1fr / 1fr' } },
  '2v': { cells: 2, label: 'Two columns', grid: { gridTemplate: '"a b" 1fr / 1fr 1fr' } },
  3: { cells: 3, label: 'Three rows', grid: { gridTemplate: '"a" 1fr "b" 1fr "c" 1fr / 1fr' } },
  '3l': { cells: 3, label: 'Big top', grid: { gridTemplate: '"a a" 1.3fr "b c" 1fr / 1fr 1fr' } },
  4: { cells: 4, label: 'Four', grid: { gridTemplate: '"a b" 1fr "c d" 1fr / 1fr 1fr' } },
  6: { cells: 6, label: 'Six', grid: { gridTemplate: '"a b" 1fr "c d" 1fr "e f" 1fr / 1fr 1fr' } },
};
export const AREAS = 'abcdef';

export const BUBBLE_STYLES = ['speech', 'thought', 'shout', 'caption'];

export const storyPath = (workId) => `/story/${workId}`;
export const readPath = (chapterId) => `/read/${chapterId}`;

export const blankPage = (layout = '2h') => ({
  layout,
  cells: Array.from({ length: LAYOUTS[layout].cells }, () => ({ media: null, bg: '#f4efe6' })),
  bubbles: [],
});
export const newPanels = () => [blankPage()];
