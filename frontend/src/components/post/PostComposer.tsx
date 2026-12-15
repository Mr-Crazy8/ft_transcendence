import { useEffect, useMemo, useRef, useState } from "react";
import type { AuthUser } from "../../api/api";
import type { PostBlock } from "../../types/posts";
import {
  POST_CONTENT_MAX_LENGTH,
  POST_CONTENT_MIN_LENGTH,
  serializePostContent,
} from "../../utils/postContent";
import CreatePostTopBar from "./PostTop";
import CreatePostAuthorStrip from "./CreatePostAuth";
import CreatePostToolbar from "./PostTool";
import CreatePostEditor from "./PostEdit";
import { renderInlineMarkdown } from "./renderInlineMarkdown";
import { useI18n } from "../../i18n";

type BlockType = PostBlock["type"];

interface PostComposerProps {
  user: AuthUser | null;
  topic: string;
  initialTitle?: string;
  initialBlocks?: PostBlock[];
  backLabel?: string;
  onBack?: () => void;
  submitLabel?: string;
  submittingLabel?: string;
  requireChange?: boolean;
  draftKey?: string;
  onSubmit: (content: string) => Promise<void>;
}

const DEFAULT_BLOCKS: PostBlock[] = [{ type: "paragraph", text: "" }];

function loadDraft(key?: string): { title: string; blocks: PostBlock[] } | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { title?: unknown; blocks?: unknown };
    if (typeof parsed.title !== "string" || !Array.isArray(parsed.blocks)) return null;
    const validBlocks = parsed.blocks.filter(
      (b): b is PostBlock =>
        Boolean(b) &&
        typeof b === "object" &&
        ("type" in b) &&
        ("text" in b) &&
        (b.type === "paragraph" || b.type === "heading" || b.type === "quote") &&
        typeof b.text === "string",
    );
    if (!parsed.title.trim() && validBlocks.every((b) => !b.text.trim())) return null;
    return { title: parsed.title, blocks: validBlocks.length > 0 ? validBlocks : DEFAULT_BLOCKS };
  } catch {
    return null;
  }
}

export default function PostComposer({
  user,
  topic,
  initialTitle = "",
  initialBlocks = DEFAULT_BLOCKS,
  backLabel = "Back to feed",
  onBack,
  submitLabel = "Publish",
  submittingLabel = "Publishing...",
  requireChange = false,
  draftKey,
  onSubmit,
}: PostComposerProps) {
  const { t } = useI18n();
  const restoredDraft = useMemo(() => (initialTitle ? null : loadDraft(draftKey)), [draftKey, initialTitle]);
  const [title, setTitle] = useState(() => restoredDraft?.title ?? initialTitle);
  const [blocks, setBlocks] = useState<PostBlock[]>(() => {
    if (restoredDraft) return restoredDraft.blocks;
    return initialBlocks.length > 0 ? initialBlocks : DEFAULT_BLOCKS;
  });
  const [draftStatus, setDraftStatus] = useState<"idle" | "saved" | "restored">(
    restoredDraft ? "restored" : "idle",
  );
  const [activeBlockIndex, setActiveBlockIndex] = useState(0);
  const blockRefs = useRef<(HTMLTextAreaElement | HTMLInputElement | null)[]>([]);

  const [preview, setPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialSerialized = useMemo(
    () => serializePostContent(initialTitle, initialBlocks),
    [initialTitle, initialBlocks],
  );
  const currentSerialized = useMemo(
    () => serializePostContent(title, blocks),
    [title, blocks],
  );
  const isDirty = currentSerialized !== initialSerialized;
  const charCount = currentSerialized.length;
  const isTooLong = charCount > POST_CONTENT_MAX_LENGTH;

  const readMinutes = useMemo(() => {
    const words = currentSerialized.split(/\s+/).filter(Boolean).length;
    return words === 0 ? 0 : Math.max(1, Math.round(words / 200));
  }, [currentSerialized]);

  // Auto-save draft to localStorage
  useEffect(() => {
    if (!draftKey) return;
    if (!title.trim() && blocks.every((b) => !b.text.trim())) {
      try {
        localStorage.removeItem(draftKey);
      } catch { /* ignore storage errors */ }
      const timer = window.setTimeout(() => setDraftStatus("idle"), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ title, blocks }));
        setDraftStatus("saved");
      } catch { /* ignore quota errors */ }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draftKey, title, blocks]);

  // Warn before closing/reloading tab with unsaved changes
  useEffect(() => {
    if (!isDirty || submitting) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty, submitting]);

  const clearDraft = () => {
    if (draftKey) {
      try {
        localStorage.removeItem(draftKey);
      } catch { /* ignore */ }
    }
    setTitle(initialTitle);
    setBlocks(initialBlocks.length > 0 ? initialBlocks : DEFAULT_BLOCKS);
    setDraftStatus("idle");
  };

  const addBlock = (type: BlockType, afterIndex: number) => {
    const newBlocks = [...blocks];
    const insertIndex = Math.min(Math.max(afterIndex + 1, 0), newBlocks.length);
    newBlocks.splice(insertIndex, 0, { type, text: "" });
    setBlocks(newBlocks);
    setActiveBlockIndex(insertIndex);
    requestAnimationFrame(() => {
      blockRefs.current[insertIndex]?.focus();
    });
  };

  const updateBlock = (index: number, text: string) => {
    const newBlocks = [...blocks];
    newBlocks[index] = { ...newBlocks[index], text };
    setBlocks(newBlocks);
  };

  const removeBlock = (index: number) => {
    if (blocks.length <= 1) return;
    const newBlocks = blocks.filter((_, i) => i !== index);
    setBlocks(newBlocks);
    setActiveBlockIndex((prev) => Math.min(prev, newBlocks.length - 1));
  };

  const handleFormatInline = (syntax: "bold" | "italic" | "code" | "link") => {
    const idx = Math.min(Math.max(activeBlockIndex, 0), blocks.length - 1);
    const el = blockRefs.current[idx];
    const text = blocks[idx]?.text ?? "";
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const selected = text.slice(start, end);

    let replacement: string;
    let selStart = start;
    let selEnd = start;
    if (syntax === "bold") {
      const inner = selected || t("bold text");
      replacement = `**${inner}**`;
      selStart = selected ? start + replacement.length : start + 2;
      selEnd = selected ? start + replacement.length : start + 2 + inner.length;
    } else if (syntax === "italic") {
      const inner = selected || t("italic text");
      replacement = `*${inner}*`;
      selStart = selected ? start + replacement.length : start + 1;
      selEnd = selected ? start + replacement.length : start + 1 + inner.length;
    } else if (syntax === "code") {
      const inner = selected || t("code");
      replacement = `\`${inner}\``;
      selStart = selected ? start + replacement.length : start + 1;
      selEnd = selected ? start + replacement.length : start + 1 + inner.length;
    } else {
      const inner = selected || t("link text");
      const url = "https://example.com";
      replacement = `[${inner}](${url})`;
      selStart = start + 2 + inner.length + 1;
      selEnd = selStart + url.length;
    }

    const nextText = text.slice(0, start) + replacement + text.slice(end);
    updateBlock(idx, nextText);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(selStart, selEnd);
    });
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError(t("Title is required."));
      return;
    }

    const content = currentSerialized;

    if (content.length < POST_CONTENT_MIN_LENGTH) {
      setError(t("Write at least {n} characters.", { n: POST_CONTENT_MIN_LENGTH }));
      return;
    }

    if (content.length > POST_CONTENT_MAX_LENGTH) {
      setError(t("Post must be {n} characters or fewer.", { n: POST_CONTENT_MAX_LENGTH }));
      return;
    }

    if (requireChange && !isDirty) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSubmit(content);
      if (draftKey) {
        try {
          localStorage.removeItem(draftKey);
        } catch { /* ignore */ }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save post"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (isDirty && !window.confirm(t("Discard unsaved changes?"))) {
      return;
    }
    onBack?.();
  };

  return (
    <section className="w-full max-w-3xl mx-auto py-8 sm:py-10 px-2 sm:px-4">
      <CreatePostTopBar
        topic={topic}
        submitting={submitting}
        preview={preview}
        onTogglePreview={() => setPreview((prev) => !prev)}
        onPublish={() => {
          void handleSubmit();
        }}
        backLabel={backLabel}
        onBack={onBack ? handleBack : undefined}
        submitLabel={submitLabel}
        submittingLabel={submittingLabel}
        submitDisabled={isTooLong || (requireChange && !isDirty)}
      />

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}

      <CreatePostAuthorStrip user={user} topic={topic} />

        {!preview ? (
          <div
            onKeyDown={(e) => {
              if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
              const key = e.key.toLowerCase();
              if (key === "b") {
                e.preventDefault();
                handleFormatInline("bold");
              } else if (key === "i") {
                e.preventDefault();
                handleFormatInline("italic");
              } else if (key === "e") {
                e.preventDefault();
                handleFormatInline("code");
              }
            }}
          >
            <CreatePostEditor
              title={title}
              onTitleChange={setTitle}
              blocks={blocks}
              onUpdateBlock={updateBlock}
              onRemoveBlock={removeBlock}
              onFocusBlock={setActiveBlockIndex}
              blockRefs={blockRefs}
              toolbar={
                <CreatePostToolbar
                  onAddBlock={(type) => addBlock(type, activeBlockIndex)}
                  onFormatInline={handleFormatInline}
                />
              }
            />
            <div className="mt-6 pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
              <div className="flex items-center gap-3">
                <span>{readMinutes > 0 ? `${readMinutes} ${t("min read")}` : t("Draft")}</span>
                {draftKey && draftStatus !== "idle" && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-text-secondary">
                      {draftStatus === "restored" ? t("Draft restored") : t("Draft saved")}
                    </span>
                    <button
                      type="button"
                      onClick={clearDraft}
                      className="text-text-muted hover:text-danger underline underline-offset-2 cursor-pointer transition-colors"
                    >
                      {t("Clear")}
                    </button>
                  </>
                )}
              </div>
              <span
                className={`tabular-nums ${
                  isTooLong ? "text-danger font-medium" : ""
                }`}
              >
                {charCount} / {POST_CONTENT_MAX_LENGTH}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <article className="prose dark:prose-invert max-w-none break-words [overflow-wrap:anywhere]">
              <h1 className="font-[Newsreader,Georgia,serif] text-3xl sm:text-4xl font-normal leading-tight tracking-tight text-text-primary mb-6 break-words [overflow-wrap:anywhere]">
                {title || t("Untitled post")}
              </h1>
              <div className="space-y-6 text-text-light text-[17px] leading-[1.8] font-normal">
                {blocks.map((block, index) => (
                  <div key={index}>
                    {block.type === "paragraph" && (
                      <p className="whitespace-pre-line text-base sm:text-[17px] text-text-primary leading-[1.8] font-normal break-words [overflow-wrap:anywhere]">
                        {renderInlineMarkdown(block.text)}
                      </p>
                    )}
                    {block.type === "heading" && (
                      <h2 className="font-[Newsreader,Georgia,serif] pt-4 text-xl sm:text-[25px] font-normal tracking-tight text-text-primary break-words [overflow-wrap:anywhere]">
                        {renderInlineMarkdown(block.text)}
                      </h2>
                    )}
                    {block.type === "quote" && (
                      <blockquote className="mt-4 border-s-2 border-[#5d55fa] ps-4 sm:ps-5 italic font-normal text-text-light leading-[1.8] whitespace-pre-line break-words [overflow-wrap:anywhere]">
                        {renderInlineMarkdown(block.text)}
                      </blockquote>
                    )}
                  </div>
                ))}
              </div>
            </article>
          </div>
        )}
    </section>
  );
}
