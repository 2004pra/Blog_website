import { FileText } from 'lucide-react';
import { fileSize } from '../../lib/format.js';

// PDF attachments on a post. Deliberately just links: nothing is fetched until
// someone clicks, so a feed full of documents costs no bandwidth to scroll.
export default function FileList({ files }) {
  if (!Array.isArray(files) || files.length === 0) return null;

  return (
    <ul className="mt-3 flex flex-col gap-2">
      {files.map((file) => (
        <li key={file.url}>
          <a
            href={file.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-xl border border-line bg-elevated px-3.5 py-2.5 transition hover:border-ember/40 hover:bg-hover"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ember/12 text-ember-hi">
              <FileText size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.9062rem] font-semibold">{file.name}</span>
              <span className="block text-[0.75rem] text-subtle">
                PDF{file.size ? ` · ${fileSize(file.size)}` : ''}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
