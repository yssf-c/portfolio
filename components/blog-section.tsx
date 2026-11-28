"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getLatestPosts } from "@/lib/blog-data";
import { NotesGrid } from "@/components/field-notes/notes-grid";
import { BlogBlocks, BlogRows } from "@/components/blog-drafts";
import { BlogThread } from "@/components/blog-thread";
import { DraftSwitch, useDraft } from "@/components/draft-switch";

const BLOG_DRAFTS = [
  { id: "thread", label: "Thread" },
  { id: "blocks", label: "Takeaways" },
  { id: "rows", label: "Headlines" },
  { id: "cards", label: "Experiments" },
] as const;

export function BlogSection() {
  // The key was renewed with the Thread draft, so it shows first for everyone.
  const [draft, setDraft] = useDraft("blog-thread", BLOG_DRAFTS, "thread");
  const posts = getLatestPosts(3);

  return (
    <section id="blog" className="relative py-24 md:py-32">
      <div className="container mx-auto px-6 md:px-12">
        <header className="fn-index-heading" data-thread-heading>
          <div>
            <h2 className="fn-blog-title" aria-label="Blog">
              BL
              <span className="fn-arabic-title" aria-hidden="true">
                <small>「</small>
                <span lang="ar" dir="rtl">
                  مقالات
                </span>
                <small>」</small>
              </span>
              OG
            </h2>
            <p className="fn-kicker">Writings & research / Field notes</p>
          </div>
          <p className="fn-introduction">
            A few things I’ve built, questioned, and tried to make sense of.{" "}
            <span className="whitespace-nowrap" data-thread-start>
              Pull on a thread.
            </span>
          </p>
        </header>
        {draft === "thread" && <BlogThread posts={posts} />}
        {draft === "blocks" && <BlogBlocks posts={posts} />}
        {draft === "rows" && <BlogRows posts={posts} />}
        {draft === "cards" && <NotesGrid posts={posts} filters={false} />}
        <div className={`flex justify-center ${draft === "thread" ? "mt-20 md:mt-24" : "mt-10"}`}>
          <Link href="/blog" className="fn-text-button">
            <span data-thread-end>Explore all field notes</span> <ArrowUpRight size={16} />
          </Link>
        </div>
        {/* Under the notes, out of the thread's way */}
        <div className="mt-14 flex justify-center">
          <DraftSwitch section="Blog" options={BLOG_DRAFTS} value={draft} onChange={setDraft} />
        </div>
      </div>
    </section>
  );
}
