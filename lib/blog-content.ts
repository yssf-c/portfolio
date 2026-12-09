import { readFile } from 'fs/promises';
import { basename, join } from 'path';
import type { BlogPost } from './blog-data';

/**
 * Server-only utility for reading blog markdown content.
 * This file should only be imported in server components or API routes.
 */

/**
 * Read markdown content from the file system for a given post.
 * This function can only be called on the server side.
 */
export async function getPostContent(post: BlogPost): Promise<string> {
  if (typeof window !== 'undefined') {
    throw new Error('getPostContent can only be called on the server');
  }

  try {
    // Statically scoped to blogs/ so the bundler can trace the fs access
    const filePath = join(process.cwd(), 'blogs', basename(post.contentFile));
    const content = await readFile(filePath, 'utf-8');
    return content;
  } catch (error) {
    console.error(`Error reading blog content file: ${post.contentFile}`, error);
    return `# ${post.title}\n\nContent not available.`;
  }
}
