"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getLatestPosts } from "@/lib/blog-data";
import { BlogThread } from "@/components/blog-thread";

export function BlogSection() {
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
        <BlogThread posts={posts} />
        <div className="mt-20 flex justify-center md:mt-24">
          <Link href="/blog" className="fn-text-button">
            <span data-thread-end>Explore all field notes</span> <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
