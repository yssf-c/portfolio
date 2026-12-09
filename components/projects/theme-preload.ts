import { preload } from "react-dom";
import { getImageProps, type ImageProps } from "next/image";

/**
 * Preloads a light/dark pair of hero images, each only for visitors whose
 * system is in that scheme. The pair swaps on the `.dark` class, which follows
 * the system unless the visitor picks a theme; then the wrong one is preloaded
 * and the right one still loads, just without the head start. Preloading both
 * (what `priority` on each would do) fetches the hidden image for everyone.
 */
export function preloadThemePair(light: ImageProps, dark: ImageProps) {
  for (const [image, scheme] of [[light, "light"], [dark, "dark"]] as const) {
    const { props } = getImageProps(image);
    preload(props.src, {
      as: "image",
      imageSrcSet: props.srcSet,
      imageSizes: props.sizes,
      fetchPriority: "high",
      media: `(prefers-color-scheme: ${scheme})`,
    });
  }
}
