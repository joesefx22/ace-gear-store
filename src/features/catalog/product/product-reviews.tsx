import { getTranslations } from "next-intl/server";
import { FaStar } from "react-icons/fa";

import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductDetailDTO } from "@/lib/core/types";

import ReviewForm from "@/features/catalog/product/review-form";
import { calculateAverageRating, formatDate } from "@/lib/core/util";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <FaStar
          key={i}
          className={`h-4 w-4 ${
            i < Math.round(rating) ? "text-warning" : "text-border-strong"
          }`}
        />
      ))}
    </div>
  );
}

export default async function ProductReviews({
  reviews,
  productId,
  locale,
}: {
  reviews: ProductDetailDTO["reviews"];
  productId: number;
  locale: SupportedLocale;
}) {
  const t = await getTranslations({ locale, namespace: "product" });
  const avg = calculateAverageRating(reviews);

  return (
    <section className="mt-14 border-t border-border pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground sm:text-2xl">
            {t("reviewsTitle")}{" "}
            <span className="num-tabular text-text-muted">({reviews.length})</span>
          </h2>
          {reviews.length > 0 ? (
            <div className="mt-2 flex items-center gap-2.5">
              <span className="num-tabular text-2xl font-extrabold text-foreground">
                {avg.toFixed(1)}
              </span>
              <Stars rating={avg} />
            </div>
          ) : null}
        </div>

        <ReviewForm productId={productId} />
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-sm text-text-secondary">
          {t("noReviewsYet")}
        </div>
      ) : (
        <div className="divide-y divide-border rounded-2xl border border-border bg-surface px-6">
          {reviews.map((review) => (
            <article key={review.id} className="py-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-foreground">
                  {review.authorName}
                </span>
                <span className="text-xs text-text-muted">
                  {formatDate(review.createdAt, locale)}
                </span>
              </div>
              <div className="mt-1.5">
                <Stars rating={review.rating} />
              </div>
              <h3 className="mt-3 text-base font-bold text-foreground">
                {review.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                {review.body}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
