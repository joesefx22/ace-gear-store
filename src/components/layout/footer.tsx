import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FaFacebookF, FaInstagram, FaWhatsapp } from "react-icons/fa";
import { FiCreditCard, FiRefreshCw, FiShield, FiTruck } from "react-icons/fi";
import {
  HiOutlineLocationMarker,
  HiOutlineMail,
  HiOutlinePhone,
} from "react-icons/hi";

import type { SupportedLocale } from "@/lib/core/constants";

import { localePath } from "@/lib/core/util";
import { normalizeEgyptPhoneForWhatsApp } from "@/lib/core/whatsapp";
import { publicEnv } from "@/lib/env/public";

export default async function Footer({
  locale,
  footer,
}: {
  locale: SupportedLocale;
  footer?: {
    title?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    social?: {
      instagram?: string | null;
      facebook?: string | null;
      whatsappNumber?: string | null;
    } | null;
  } | null;
}) {
  const [tBrand, tNav, tFooter] = await Promise.all([
    getTranslations({ locale, namespace: "brand" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "footer" }),
  ]);

  const trustCards = [
    { icon: FiShield, title: tFooter("trustStrip.authTitle"), desc: tFooter("trustStrip.authDesc"), color: "text-emerald-400" },
    { icon: FiTruck, title: tFooter("trustStrip.shipTitle"), desc: tFooter("trustStrip.shipDesc"), color: "text-accent-padel" },
    { icon: FiCreditCard, title: tFooter("trustStrip.payTitle"), desc: tFooter("trustStrip.payDesc"), color: "text-accent-primary" },
    { icon: FiRefreshCw, title: tFooter("trustStrip.retTitle"), desc: tFooter("trustStrip.retDesc"), color: "text-amber-400" },
  ];

  const shopLinks = [
    { label: tNav("allProducts"), href: localePath(locale, "/categories") },
    { label: tNav("padel"), href: localePath(locale, "/padel") },
    { label: tNav("tennis"), href: localePath(locale, "/tennis") },
    { label: tNav("shoes"), href: localePath(locale, "/shoes") },
  ];

  const supportLinks = [
    { label: tNav("sell"), href: localePath(locale, "/sell") },
    { label: tNav("account"), href: localePath(locale, "/account") },
    { label: tFooter("returns"), href: localePath(locale, "/policies/returns") },
    { label: tFooter("privacy"), href: localePath(locale, "/policies/privacy") },
    { label: tFooter("terms"), href: localePath(locale, "/policies/terms") },
  ];

  const phone = footer?.phone || publicEnv.CONTACT_PHONE;
  const email = footer?.email || publicEnv.CONTACT_EMAIL;
  const waPhone = normalizeEgyptPhoneForWhatsApp(
    footer?.social?.whatsappNumber || publicEnv.WHATSAPP_NUMBER,
  );

  return (
    <footer className="mt-20 border-t border-white/10 bg-[#080a0f] text-[#f7f7f5]">
      {/* Tier 1: Pre-Footer Trust Strip */}
      <div className="border-b border-white/10 bg-[#0c1018]">
        <div className="layout-container grid grid-cols-1 gap-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {trustCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex items-start gap-3.5 rounded-2xl border border-white/8 bg-white/[0.02] p-4"
              >
                <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ${card.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{card.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#8d95a5]">
                    {card.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tier 2: Main 4-Column Footer */}
      <div className="layout-container py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link
              href={localePath(locale, "/")}
              className="text-2xl font-extrabold tracking-tight text-white"
            >
              {footer?.title || publicEnv.SITE_NAME}
              <span className="text-accent-primary">.</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#a1a7b5]">
              {tBrand("tagline")}
            </p>
            <div className="mt-6 flex gap-2.5">
              {footer?.social?.instagram ? (
                <a
                  href={`https://instagram.com/${footer.social.instagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#a1a7b5] transition hover:border-accent-primary hover:text-white"
                >
                  <FaInstagram size={16} />
                </a>
              ) : null}
              {footer?.social?.facebook ? (
                <a
                  href={`https://facebook.com/${footer.social.facebook}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#a1a7b5] transition hover:border-accent-primary hover:text-white"
                >
                  <FaFacebookF size={16} />
                </a>
              ) : null}
              {waPhone ? (
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#a1a7b5] transition hover:border-[#25d366] hover:text-[#25d366]"
                >
                  <FaWhatsapp size={17} />
                </a>
              ) : null}
            </div>
          </div>

          <div className="md:col-span-2">
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-accent-primary">
              {tFooter("shopHeading")}
            </h4>
            <ul className="space-y-2.5">
              {shopLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-[#a1a7b5] transition hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-accent-primary">
              {tFooter("supportHeading")}
            </h4>
            <ul className="space-y-2.5">
              {supportLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-[#a1a7b5] transition hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <div className="rounded-2xl border border-white/10 bg-[#0e121b] p-5">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-accent-padel">
                {tFooter("contactHeading")}
              </h4>
              <ul className="space-y-2.5 text-sm text-[#a1a7b5]">
                {phone ? (
                  <li>
                    <a href={`tel:${phone}`} className="inline-flex items-center gap-2.5 hover:text-white">
                      <HiOutlinePhone className="h-4 w-4 text-accent-primary" />
                      <span className="num-tabular" dir="ltr">{phone}</span>
                    </a>
                  </li>
                ) : null}
                {email ? (
                  <li>
                    <a href={`mailto:${email}`} className="inline-flex items-center gap-2.5 hover:text-white">
                      <HiOutlineMail className="h-4 w-4 text-accent-primary" />
                      <span dir="ltr">{email}</span>
                    </a>
                  </li>
                ) : null}
                {footer?.address ? (
                  <li className="flex items-start gap-2.5">
                    <HiOutlineLocationMarker className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary" />
                    <span>{footer.address}</span>
                  </li>
                ) : null}
              </ul>
              {waPhone ? (
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] text-xs font-bold text-white transition hover:opacity-90"
                >
                  <FaWhatsapp size={16} />
                  <span>{locale === "en" ? "Chat on WhatsApp" : "تواصل مباشر عبر واتساب"}</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>

        {/* Tier 3: Legal & Accepted Payment Badges */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#6f7687] sm:flex-row">
          <p>
            © {new Date().getFullYear()} {footer?.title || publicEnv.SITE_NAME}. {tFooter("rights")}
          </p>
          <div className="num-tabular flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-white/60">
            {["COD", "INSTAPAY", "VISA", "MASTERCARD", "MEEZA"].map((badge) => (
              <span
                key={badge}
                className="rounded-md border border-white/12 bg-white/5 px-2.5 py-1"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
