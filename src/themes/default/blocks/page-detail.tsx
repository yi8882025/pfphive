import { MarkdownPreview } from '@/shared/blocks/common/markdown-preview';
import { type Post as PostType } from '@/shared/types/blocks/blog';

/** Legal pages (privacy policy, terms): a readable single column */
export async function PageDetail({ post }: { post: PostType }) {
  return (
    <article id={post.id}>
      <header className="pt-12 pb-12 md:pt-20 md:pb-16">
        <div className="shell">
          <h1 className="display-lg rise max-w-[18ch]">{post.title}</h1>
          {post.description && (
            <p
              className="lede rise mt-6 max-w-[60ch]"
              style={{ '--d': '80ms' } as React.CSSProperties}
            >
              {post.description}
            </p>
          )}
          {post.created_at && <p className="eyebrow mt-8">{post.created_at}</p>}
        </div>
      </header>
      <div className="border-line border-t">
        <div className="shell pt-12 pb-24 md:pt-16 md:pb-32">
          <div className="prose-yds max-w-[68ch]">
            {post.body ? (
              post.body
            ) : post.content ? (
              <MarkdownPreview content={post.content} />
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
