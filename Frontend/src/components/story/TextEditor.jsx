import { useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { FontFamily, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Loader2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import { toast } from 'sonner';
import { uploadMedia } from '../../api/client.js';
import { FONTS } from '../../lib/story.js';
import { GifGrid } from '../profile/MediaPicker.jsx';
import Modal from '../ui/Modal.jsx';

/* The writing desk for written chapters: a Tiptap editor with fonts,
   formatting, and pictures or GIFs between paragraphs. `value` and
   `onChange` carry Tiptap JSON. `font` is the book's main font. */

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    listKeymap: false,
    link: false,
  }),
  TextStyle,
  FontFamily,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Image.configure({ inline: false }),
  Placeholder.configure({ placeholder: 'Once upon a time…' }),
];

function Tool({ on, label, onClick, children, disabled }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-35 ${
        on ? 'bg-accent/15 text-accent' : 'text-soft hover:bg-hover hover:text-text'
      }`}
    >
      {children}
    </button>
  );
}

export default function TextEditor({ value, onChange, font }) {
  const fileRef = useRef(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: value || '',
    immediatelyRender: true,
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? null : e.getJSON()),
    editorProps: { attributes: { class: 'story-text story-editor focus:outline-none' } },
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      quote: e.isActive('blockquote'),
      align: ['center', 'right', 'justify'].find((a) => e.isActive({ textAlign: a })) || 'left',
      font: e.getAttributes('textStyle').fontFamily || '',
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const insertImage = (src) => chain().setImage({ src }).createParagraphNear().run();

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Pick a picture');
    setUploading(true);
    try {
      insertImage(await uploadMedia(file, 'image'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const aligns = [
    ['left', AlignLeft],
    ['center', AlignCenter],
    ['right', AlignRight],
    ['justify', AlignJustify],
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-line bg-surface/95 px-2 py-1.5 backdrop-blur">
        <select
          value={state.font}
          onChange={(e) => (e.target.value ? chain().setFontFamily(e.target.value).run() : chain().unsetFontFamily().run())}
          aria-label="Font"
          className="mr-1 h-8 rounded-md border border-line bg-bg px-2 text-[0.8125rem] text-soft focus:outline-none"
        >
          <option value="">Book font</option>
          {FONTS.map((f) => (
            <option key={f.css} value={f.css} style={{ fontFamily: f.css }}>
              {f.label}
            </option>
          ))}
        </select>
        <Tool label="Bold" on={state.bold} onClick={() => chain().toggleBold().run()}>
          <Bold size={15} />
        </Tool>
        <Tool label="Italic" on={state.italic} onClick={() => chain().toggleItalic().run()}>
          <Italic size={15} />
        </Tool>
        <Tool label="Underline" on={state.underline} onClick={() => chain().toggleUnderline().run()}>
          <Underline size={15} />
        </Tool>
        <Tool label="Strike" on={state.strike} onClick={() => chain().toggleStrike().run()}>
          <Strikethrough size={15} />
        </Tool>
        <span className="mx-1 h-5 w-px bg-line" />
        <Tool label="Heading" on={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
          <Heading2 size={16} />
        </Tool>
        <Tool label="Small heading" on={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
          <Heading3 size={16} />
        </Tool>
        <Tool label="Quote" on={state.quote} onClick={() => chain().toggleBlockquote().run()}>
          <Quote size={15} />
        </Tool>
        <Tool label="Scene break" onClick={() => chain().setHorizontalRule().run()}>
          <Minus size={16} />
        </Tool>
        <span className="mx-1 h-5 w-px bg-line" />
        {aligns.map(([a, Icon]) => (
          <Tool key={a} label={`Align ${a}`} on={state.align === a} onClick={() => chain().setTextAlign(a).run()}>
            <Icon size={15} />
          </Tool>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        <Tool label="Add a picture" onClick={() => fileRef.current?.click()} disabled={uploading}>
          {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
        </Tool>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setGifOpen(true)}
          className="flex h-8 items-center rounded-md px-2 text-[0.75rem] font-bold tracking-wide text-soft hover:bg-hover hover:text-text"
        >
          GIF
        </button>
        <span className="ml-auto flex">
          <Tool label="Undo" disabled={!state.undo} onClick={() => chain().undo().run()}>
            <Undo2 size={15} />
          </Tool>
          <Tool label="Redo" disabled={!state.redo} onClick={() => chain().redo().run()}>
            <Redo2 size={15} />
          </Tool>
        </span>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
      </div>

      <div className="paper min-h-[24rem] px-6 py-8 sm:px-12" style={font ? { fontFamily: font } : undefined}>
        <EditorContent editor={editor} />
      </div>

      <Modal open={gifOpen} onClose={() => setGifOpen(false)} title="Add a GIF" className="sm:max-w-xl">
        <div className="max-h-[70dvh] overflow-y-auto p-5">
          <GifGrid
            onPick={(g) => {
              setGifOpen(false);
              insertImage(g.url);
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
