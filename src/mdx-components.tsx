import type { MDXComponents } from "mdx/types";
import type { ComponentProps } from "react";
import { Clip, Clips, Quote } from "@/components/post/clips";
import { slugify, textOf } from "@/lib/slugify";

// Kiểu chữ cho nội dung bài viết MDX. Heading có id để mục lục nhảy tới.
const components: MDXComponents = {
  h2: ({ children }) => (
    <h2 id={slugify(textOf(children))} className="mt-10 mb-3 scroll-mt-28 text-xl font-bold text-ink">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 id={slugify(textOf(children))} className="mt-6 mb-2 scroll-mt-28 text-lg font-bold text-ink">
      {children}
    </h3>
  ),
  p: (props) => <p className="my-3 text-sm leading-normal" {...props} />,
  ul: (props) => <ul className="my-3 list-disc space-y-1 pl-6 text-sm leading-normal marker:text-primary" {...props} />,
  ol: (props) => <ol className="my-3 list-decimal space-y-1 pl-6 text-sm leading-normal marker:font-bold marker:text-primary" {...props} />,
  strong: (props) => <strong className="font-semibold text-ink" {...props} />,
  a: ({ href = "", ...props }: ComponentProps<"a">) => (
    <a
      href={href}
      {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="font-medium text-primary hover:text-primary-dark"
      {...props}
    />
  ),
  Clips,
  Clip,
  Quote,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
