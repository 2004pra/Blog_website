// Draws a written chapter (Tiptap JSON) as React elements. Only the node
// and mark types the server keeps are known here; anything else is skipped,
// so stored content can never inject markup.

function marked(text, marks = [], key) {
  return marks.reduce((child, mark, i) => {
    const k = `${key}-${i}`;
    if (mark.type === 'bold') return <strong key={k}>{child}</strong>;
    if (mark.type === 'italic') return <em key={k}>{child}</em>;
    if (mark.type === 'underline') return <u key={k}>{child}</u>;
    if (mark.type === 'strike') return <s key={k}>{child}</s>;
    if (mark.type === 'textStyle' && mark.attrs?.fontFamily) {
      return (
        <span key={k} style={{ fontFamily: mark.attrs.fontFamily }}>
          {child}
        </span>
      );
    }
    return child;
  }, text);
}

function node(n, key) {
  const kids = (n.content || []).map((c, i) => node(c, `${key}.${i}`));
  const align = n.attrs?.textAlign ? { textAlign: n.attrs.textAlign } : undefined;
  switch (n.type) {
    case 'text':
      return <span key={key}>{marked(n.text, n.marks, key)}</span>;
    case 'paragraph':
      return (
        <p key={key} style={align}>
          {kids.length ? kids : <br />}
        </p>
      );
    case 'heading':
      return n.attrs?.level === 3 ? (
        <h3 key={key} style={align}>
          {kids}
        </h3>
      ) : (
        <h2 key={key} style={align}>
          {kids}
        </h2>
      );
    case 'blockquote':
      return <blockquote key={key}>{kids}</blockquote>;
    case 'horizontalRule':
      return (
        <div key={key} className="story-break" aria-hidden="true">
          ⁂
        </div>
      );
    case 'hardBreak':
      return <br key={key} />;
    case 'image':
      return <img key={key} src={n.attrs?.src} alt={n.attrs?.alt || ''} loading="lazy" draggable={false} />;
    default:
      return null;
  }
}

export default function StoryText({ doc, font, className = '' }) {
  if (!doc?.content) return null;
  return (
    <div className={`story-text ${className}`} style={font ? { fontFamily: font } : undefined}>
      {doc.content.map((n, i) => node(n, String(i)))}
    </div>
  );
}
