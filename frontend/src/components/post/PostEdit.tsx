import type { MutableRefObject, ReactNode } from "react";
import type { PostBlock } from "../../types/posts";
import { useI18n } from "../../i18n";

export type { PostBlock };

function autoResize(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

interface CreatePostEditorProps {
  title: string;
  onTitleChange: (value: string) => void;
  blocks: PostBlock[];
  onUpdateBlock: (index: number, text: string) => void;
  onRemoveBlock: (index: number) => void;
  onFocusBlock?: (index: number) => void;
  toolbar?: ReactNode;
  blockRefs?: MutableRefObject<(HTMLTextAreaElement | HTMLInputElement | null)[]>;
}

export default function CreatePostEditor({
  title,
  onTitleChange,
  blocks,
  onUpdateBlock,
  onRemoveBlock,
  onFocusBlock,
  toolbar,
  blockRefs,
}: CreatePostEditorProps) {
  const { t } = useI18n();

  return (
    <div>
      {/* Title Canvas */}
      <div className="mb-2">
        <label htmlFor="post-title" className="sr-only">
          {t("Post title")}
        </label>
        <textarea
          id="post-title"
          ref={(el) => {
            if (el) autoResize(el);
          }}
          rows={1}
          value={title}
          maxLength={120}
          onChange={(e) => {
            autoResize(e.currentTarget);
            onTitleChange(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              blockRefs?.current[0]?.focus();
            }
          }}
          placeholder={t("Give your idea a title...")}
          className="w-full bg-transparent border-0 px-0 py-0 text-3xl sm:text-[38px] font-[Newsreader,Georgia,serif] font-normal tracking-tight text-text-primary placeholder-[#505466] rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 resize-none leading-[1.2]"
        />
      </div>

      {/* Inline Toolbar */}
      {toolbar}

      {/* Body Canvas */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            blockRefs?.current[blocks.length - 1]?.focus();
          }
        }}
        className="mt-4 min-h-[280px] space-y-5 cursor-text"
      >
        {blocks.map((block, index) => (
          <div key={index} className="group relative flex items-start gap-2">
            <div className="flex-1 min-w-0">
              {block.type === "paragraph" && (
                <textarea
                  ref={(el) => {
                    if (blockRefs) blockRefs.current[index] = el;
                    if (el) autoResize(el);
                  }}
                  aria-label={t("Paragraph block")}
                  value={block.text}
                  onFocus={() => onFocusBlock?.(index)}
                  onChange={(e) => {
                    autoResize(e.currentTarget);
                    onUpdateBlock(index, e.target.value);
                  }}
                  placeholder={
                    index === 0
                      ? t("Share an insight, challenge an assumption, or explain something only experience could teach you...")
                      : t("Continue writing...")
                  }
                  rows={index === 0 && blocks.length === 1 ? 8 : 1}
                  className="w-full overflow-hidden bg-transparent border-0 px-0 pt-1 text-[17px] leading-[1.8] text-text-primary placeholder-text-muted rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 resize-none font-normal"
                />
              )}

              {block.type === "heading" && (
                <input
                  ref={(el) => {
                    if (blockRefs) blockRefs.current[index] = el;
                  }}
                  type="text"
                  aria-label={t("Section heading")}
                  value={block.text}
                  onFocus={() => onFocusBlock?.(index)}
                  onChange={(e) => onUpdateBlock(index, e.target.value)}
                  placeholder={t("Section heading...")}
                  className="w-full bg-transparent border-0 px-0 py-1 text-[25px] font-[Newsreader,Georgia,serif] text-text-primary placeholder-[#505466] rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
                />
              )}

              {block.type === "quote" && (
                <textarea
                  ref={(el) => {
                    if (blockRefs) blockRefs.current[index] = el;
                    if (el) autoResize(el);
                  }}
                  aria-label={t("Quote block")}
                  value={block.text}
                  onFocus={() => onFocusBlock?.(index)}
                  onChange={(e) => {
                    autoResize(e.currentTarget);
                    onUpdateBlock(index, e.target.value);
                  }}
                  placeholder={t("Quote text...")}
                  rows={1}
                  className="w-full overflow-hidden bg-transparent border-0 border-s-2 border-[#5d55fa] ps-5 py-1 text-[17px] italic leading-[1.8] text-text-light placeholder-[#585c6d] rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 resize-none"
                />
              )}
            </div>

            {blocks.length > 1 && (
              <button
                type="button"
                onClick={() => onRemoveBlock(index)}
                aria-label={t("Remove block")}
                className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 text-sm text-[#717688] hover:text-[#EF4444] transition-opacity p-1.5 shrink-0 cursor-pointer rounded"
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}