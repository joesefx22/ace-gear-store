"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FiX } from "react-icons/fi";
import { toast } from "sonner";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import Rating from "@/components/ui/rating";
import { postJson } from "@/lib/core/util";

export default function ReviewForm({ productId }: { productId: number }) {
  const t = useTranslations("reviewForm");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await postJson("reviews", { productId, title, body, rating });
      toast.success(t("success"));
      setTitle("");
      setBody("");
      setRating(5);
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        {t("open")}
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => !submitting && setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  {t("title")}
                </h3>
                <p className="mt-1 text-xs text-text-secondary">
                  {t("subtitle")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-surface-2 hover:text-foreground"
                aria-label={t("cancel")}
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="rev-title">{t("fieldTitle")}</Label>
                <Input
                  id="rev-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  minLength={5}
                  maxLength={80}
                  required
                />
              </div>

              <div>
                <Label>{t("fieldRating")}</Label>
                <Rating
                  value={rating}
                  max={5}
                  getAriaLabel={(v) => `${v} / 5`}
                  onChange={setRating}
                />
              </div>

              <div>
                <Label htmlFor="rev-body">{t("fieldBody")}</Label>
                <textarea
                  id="rev-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  required
                  className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-accent-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="ghost"
                  onClick={() => setOpen(false)}
                  disabled={submitting}
                >
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? t("submitting") : t("submit")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
