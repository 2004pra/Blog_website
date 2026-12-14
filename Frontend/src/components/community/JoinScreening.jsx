import { useMemo, useState } from 'react';
import { ArrowLeft, Check, ScrollText } from 'lucide-react';
import { useJoinCommunity } from '../../api/queries.js';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import TagChip from './TagChip.jsx';

/* The join screen, in the shape people already know from Discord: the rules
 * first, then one question per card, then you are in. The question set is the
 * same for everyone — the owner writes it — and the answers decide which tags
 * the new member carries.
 */
export default function JoinScreening({ community, open, onClose }) {
  const join = useJoinCommunity(community.slug);
  const questions = useMemo(() => community.questions || [], [community.questions]);
  const tagLabels = useMemo(
    () => Object.fromEntries((community.tags || []).map((t) => [t.id, t.label])),
    [community.tags]
  );

  // The rules card only exists if the owner wrote rules.
  const steps = useMemo(
    () => [...(community.rules ? [{ kind: 'rules' }] : []), ...questions.map((q) => ({ kind: 'question', q }))],
    [community.rules, questions]
  );

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});

  const step = steps[Math.min(index, steps.length - 1)];
  const last = index >= steps.length - 1;
  const question = step?.kind === 'question' ? step.q : null;
  const value = question ? answers[question.id] : undefined;
  const answered = question ? Boolean(question.type === 'text' ? String(value || '').trim() : value) : true;
  const canAdvance = !question || answered || !question.required;

  const submit = () => {
    const payload = Object.entries(answers)
      .filter(([, v]) => v !== undefined && String(v).trim() !== '')
      .map(([question_id, v]) => ({ question_id, value: v }));

    join.mutate(
      { id: community.id, answers: payload },
      {
        onSuccess: () => {
          setIndex(0);
          setAnswers({});
          onClose();
        },
      }
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={`Join ${community.name}`}>
      <div className="p-5">
        {/* Progress, one notch per card. */}
        {steps.length > 1 && (
          <div className="mb-5 flex gap-1.5">
            {steps.map((s, i) => (
              <span
                key={s.kind === 'rules' ? 'rules' : s.q.id}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  i <= index ? 'bg-ember' : 'bg-elevated'
                }`}
              />
            ))}
          </div>
        )}

        {/* A community with no rules and no questions still gets a confirm
            card, so the modal is never empty. */}
        {steps.length === 0 && (
          <div className="flex items-center gap-3">
            <Avatar name={community.name} src={community.avatar_url} size={44} />
            <div className="min-w-0">
              <h3 className="truncate text-[1.0625rem] font-bold">{community.name}</h3>
              <p className="text-[0.8125rem] text-subtle">No questions to answer — join and start posting.</p>
            </div>
          </div>
        )}

        {step?.kind === 'rules' && (
          <div>
            <div className="flex items-center gap-3">
              <Avatar name={community.name} src={community.avatar_url} size={44} />
              <div className="min-w-0">
                <h3 className="truncate text-[1.0625rem] font-bold">{community.name}</h3>
                <p className="text-[0.8125rem] text-subtle">Read this before you join</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2.5 rounded-xl border border-line bg-elevated p-3.5">
              <ScrollText size={16} className="mt-0.5 shrink-0 text-ember-hi" />
              <p className="whitespace-pre-line text-[0.9062rem] leading-relaxed text-soft">
                {community.rules}
              </p>
            </div>
          </div>
        )}

        {question && (
          <div>
            <p className="eyebrow">
              Question {steps.filter((s) => s.kind === 'question').indexOf(step) + 1} of{' '}
              {questions.length}
            </p>
            <h3 className="mt-1.5 text-[1.125rem] font-bold leading-snug">{question.prompt}</h3>
            {!question.required && (
              <p className="mt-1 text-[0.7812rem] text-subtle">Optional — you can skip this.</p>
            )}

            {question.type === 'choice' ? (
              <div className="mt-4 space-y-2">
                {question.options.map((option) => {
                  const picked = value === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: option.id }))}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                        picked
                          ? 'border-ember bg-ember/10'
                          : 'border-line bg-elevated hover:border-ember/40 hover:bg-hover'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          picked ? 'border-ember bg-ember text-white' : 'border-line-strong'
                        }`}
                      >
                        {picked && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 text-[0.9375rem]">{option.label}</span>
                      {/* Say up front which tag this answer earns. */}
                      {option.tag_id && tagLabels[option.tag_id] && (
                        <TagChip label={tagLabels[option.tag_id]} />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea
                value={value || ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [question.id]: e.target.value }))}
                maxLength={280}
                rows={4}
                autoFocus
                placeholder="Your answer…"
                className="mt-4 w-full resize-none rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-[0.9375rem] leading-relaxed focus:border-ember focus:outline-none"
              />
            )}
          </div>
        )}

        <div className="mt-6 flex items-center gap-2">
          {index > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setIndex((i) => i - 1)}>
              <ArrowLeft size={15} /> Back
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            {question && !question.required && !answered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => (last ? submit() : setIndex((i) => i + 1))}
              >
                Skip
              </Button>
            )}
            <Button
              disabled={!canAdvance}
              loading={join.isPending}
              onClick={() => (last ? submit() : setIndex((i) => i + 1))}
            >
              {last ? 'Join community' : 'Continue'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
