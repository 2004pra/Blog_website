import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useUpdateCommunity } from '../../api/queries.js';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import PickButton from '../ui/ImagePick.jsx';
import { useImagePick } from '../../lib/useImagePick.js';
import TagChip from './TagChip.jsx';

const MAX_TAGS = 12;
const MAX_QUESTIONS = 5;
const MAX_OPTIONS = 6;

// Ids only have to be unique inside this community, and the server keeps the
// ones it is handed — which is what stops an edited label from detaching the
// members who already carry that tag.
const rid = () => Math.random().toString(36).slice(2, 8);

const TABS = [
  ['details', 'Details'],
  ['tags', 'Tags'],
  ['questions', 'Join questions'],
];

const field =
  'w-full rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-[0.9062rem] focus:border-ember focus:outline-none';

export default function CommunitySettings({ community, open, onClose }) {
  const update = useUpdateCommunity(community.slug);
  const [tab, setTab] = useState('details');

  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description || '');
  const [rules, setRules] = useState(community.rules || '');
  const [avatar, setAvatar] = useState(community.avatar_url);
  const [banner, setBanner] = useState(community.banner_url);
  const [tags, setTags] = useState(community.tags || []);
  const [questions, setQuestions] = useState(community.questions || []);

  const avatarPick = useImagePick(setAvatar);
  const bannerPick = useImagePick(setBanner);

  const patchQuestion = (id, patch) =>
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  // Options are edited through the question that owns them, always from the
  // previous state, so fast typing in two fields cannot drop a keystroke.
  const mapOptions = (questionId, fn) =>
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, options: fn(q.options || []) } : q))
    );

  const patchOption = (questionId, optionId, patch) =>
    mapOptions(questionId, (options) =>
      options.map((o) => (o.id === optionId ? { ...o, ...patch } : o))
    );

  const addQuestion = () =>
    setQuestions((prev) => [
      ...prev,
      {
        id: rid(),
        prompt: '',
        type: 'choice',
        required: true,
        // A choice needs two options to be a choice at all, so start with two.
        options: [
          { id: rid(), label: '', tag_id: null },
          { id: rid(), label: '', tag_id: null },
        ],
      },
    ]);

  const save = () => {
    update.mutate(
      {
        id: community.id,
        name: name.trim(),
        description: description.trim(),
        rules: rules.trim(),
        avatar_url: avatar,
        banner_url: banner,
        // Blank labels are dropped by the server; drop them here too so the
        // form shows what was actually saved.
        tags: tags.filter((t) => t.label.trim()),
        questions: questions.filter((q) => q.prompt.trim()),
      },
      { onSuccess: onClose }
    );
  };

  return (
    <Modal open={open} onClose={onClose} title="Community settings" className="sm:max-w-2xl">
      <div className="border-b border-line px-5">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`-mb-px shrink-0 border-b-2 px-3 py-3 text-[0.8438rem] font-semibold transition ${
                tab === key
                  ? 'border-ember text-text'
                  : 'border-transparent text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4 p-5">
        {tab === 'details' && (
          <>
            <label className="block">
              <span className="eyebrow">Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                className={`mt-1.5 h-11 ${field}`}
              />
              <span className="mt-1 block text-[0.75rem] text-subtle">
                The link stays /communities/{community.slug} whatever you rename it to.
              </span>
            </label>

            <label className="block">
              <span className="eyebrow">What is it for?</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={240}
                rows={2}
                className={`mt-1.5 resize-none ${field}`}
              />
            </label>

            <label className="block">
              <span className="eyebrow">Rules</span>
              <textarea
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                maxLength={1000}
                rows={5}
                placeholder="Shown on the join screen, before the questions."
                className={`mt-1.5 resize-none ${field}`}
              />
              <span className="mt-1 block text-[0.75rem] text-subtle">{rules.length}/1000</span>
            </label>

            <div>
              <span className="eyebrow">Artwork</span>
              <div className="mt-1.5 flex items-center gap-3">
                <Avatar name={name || community.name} src={avatar} size={48} />
                <div className="flex flex-wrap gap-2">
                  <PickButton picker={avatarPick} label="Icon" />
                  <PickButton picker={bannerPick} label="Cover" />
                </div>
              </div>
              {banner && (
                <img
                  src={banner}
                  alt=""
                  className="mt-2 h-20 w-full rounded-xl border border-line object-cover"
                />
              )}
            </div>
          </>
        )}

        {tab === 'tags' && (
          <>
            <p className="text-[0.8438rem] leading-relaxed text-muted">
              Tags are this community&apos;s own labels. A join answer can hand one out
              automatically, and you can add or remove them on any member later. They show on a
              member&apos;s Koma profile.
            </p>

            <div className="space-y-2">
              {tags.map((tag) => (
                <div key={tag.id} className="flex items-center gap-2">
                  <input
                    value={tag.label}
                    onChange={(e) =>
                      setTags((prev) =>
                        prev.map((t) => (t.id === tag.id ? { ...t, label: e.target.value } : t))
                      )
                    }
                    maxLength={24}
                    placeholder="e.g. Poet"
                    className={`h-10 ${field}`}
                  />
                  <TagChip label={tag.label || 'Tag'} className="shrink-0" />
                  <button
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((t) => t.id !== tag.id))}
                    aria-label={`Delete ${tag.label || 'tag'}`}
                    className="shrink-0 p-1.5 text-muted hover:text-love"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={tags.length >= MAX_TAGS}
              onClick={() => setTags((prev) => [...prev, { id: rid(), label: '' }])}
            >
              <Plus size={15} /> Add tag {tags.length}/{MAX_TAGS}
            </Button>

            {tags.length === 0 && (
              <p className="text-[0.8125rem] text-subtle">
                Deleting a tag also takes it off every member who had it.
              </p>
            )}
          </>
        )}

        {tab === 'questions' && (
          <>
            <p className="text-[0.8438rem] leading-relaxed text-muted">
              Everyone answers the same questions on the way in. Point an answer at a tag and
              whoever picks it gets that tag.
            </p>

            {questions.map((question, qi) => (
              <div key={question.id} className="rounded-xl border border-line bg-elevated p-3.5">
                <div className="flex items-start gap-2">
                  <span className="mt-2.5 text-[0.75rem] font-semibold text-subtle">Q{qi + 1}</span>
                  <input
                    value={question.prompt}
                    onChange={(e) => patchQuestion(question.id, { prompt: e.target.value })}
                    maxLength={140}
                    placeholder="What do you write?"
                    className={`h-10 bg-surface ${field}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQuestions((prev) => prev.filter((q) => q.id !== question.id))
                    }
                    aria-label={`Delete question ${qi + 1}`}
                    className="mt-1.5 shrink-0 p-1.5 text-muted hover:text-love"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-3 pl-6">
                  <select
                    value={question.type}
                    onChange={(e) => patchQuestion(question.id, { type: e.target.value })}
                    className="h-9 rounded-xl border border-line bg-surface px-2.5 text-[0.8125rem] focus:border-ember focus:outline-none"
                  >
                    <option value="choice">Pick one</option>
                    <option value="text">Written answer</option>
                  </select>
                  <label className="flex items-center gap-2 text-[0.8125rem] text-muted">
                    <input
                      type="checkbox"
                      checked={question.required !== false}
                      onChange={(e) => patchQuestion(question.id, { required: e.target.checked })}
                      className="h-4 w-4 accent-[var(--c-ember)]"
                    />
                    Required
                  </label>
                </div>

                {question.type === 'choice' && (
                  <div className="mt-3 space-y-2 pl-6">
                    {(question.options || []).map((option) => (
                      <div key={option.id} className="flex items-center gap-2">
                        <input
                          value={option.label}
                          onChange={(e) =>
                            patchOption(question.id, option.id, { label: e.target.value })
                          }
                          maxLength={48}
                          placeholder="Answer"
                          className={`h-9 bg-surface ${field}`}
                        />
                        <select
                          value={option.tag_id || ''}
                          onChange={(e) =>
                            patchOption(question.id, option.id, { tag_id: e.target.value || null })
                          }
                          className="h-9 shrink-0 rounded-xl border border-line bg-surface px-2 text-[0.8125rem] focus:border-ember focus:outline-none"
                        >
                          <option value="">No tag</option>
                          {tags
                            .filter((t) => t.label.trim())
                            .map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            mapOptions(question.id, (options) =>
                              options.filter((o) => o.id !== option.id)
                            )
                          }
                          aria-label="Delete answer"
                          disabled={(question.options || []).length <= 2}
                          className="shrink-0 p-1.5 text-muted hover:text-love disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      disabled={(question.options || []).length >= MAX_OPTIONS}
                      onClick={() =>
                        mapOptions(question.id, (options) => [
                          ...options,
                          { id: rid(), label: '', tag_id: null },
                        ])
                      }
                      className="pill disabled:opacity-40"
                    >
                      <Plus size={14} /> Answer
                    </button>
                  </div>
                )}
              </div>
            ))}

            <Button
              variant="outline"
              size="sm"
              disabled={questions.length >= MAX_QUESTIONS}
              onClick={addQuestion}
            >
              <Plus size={15} /> Add question {questions.length}/{MAX_QUESTIONS}
            </Button>

            {tags.length === 0 && (
              <p className="text-[0.8125rem] text-subtle">
                Add some tags first if you want answers to hand them out.
              </p>
            )}
          </>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-line p-5">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={name.trim().length < 3} loading={update.isPending}>
          Save changes
        </Button>
      </div>
    </Modal>
  );
}
