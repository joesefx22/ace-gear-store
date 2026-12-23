import { FiMinus, FiPlus } from "react-icons/fi";

import { cn } from "@/lib/core/util";
import { generateJsonLdFaq } from "@/lib/seo/jsonld";

export default function Faq({
  faqs,
  title,
  heading,
  className,
}: {
  faqs: Array<{ question: string; answer: string }>;
  title: string;
  heading: string;
  className?: string;
}) {
  if (!faqs?.length) return null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(generateJsonLdFaq(faqs, title)).replace(
            /</g,
            "\\u003c",
          ),
        }}
      />
      <section className={cn("w-full border-t border-border pt-8", className)}>
        <h3 className="mb-4 text-xl font-bold text-foreground">{heading}</h3>
        <div className="flex flex-col gap-3">
          {faqs.map((item, idx) => (
            <details
              key={idx}
              className="group overflow-hidden rounded-xl border border-border bg-surface"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-foreground">
                <span>{item.question}</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-text-secondary">
                  <FiPlus className="h-4 w-4 group-open:hidden" />
                  <FiMinus className="hidden h-4 w-4 group-open:block" />
                </span>
              </summary>
              <div className="border-t border-border px-5 py-4 text-sm leading-relaxed text-text-secondary">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
