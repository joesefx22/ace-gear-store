import "dotenv/config";

import { randomUUID } from "node:crypto";

import { getPayload, type Payload } from "payload";
import sharp from "sharp";

import { syncProductSearchDocuments } from "@/lib/core/search-sync";
import config from "@/payload.config";

if (process.env.NODE_ENV === "production") { console.error("Refusing to run seed in production."); process.exit(1); }
if (process.env.ALLOW_DESTRUCTIVE_SEED !== "yes") { console.error("Set ALLOW_DESTRUCTIVE_SEED=yes to run seed."); process.exit(1); }

const makeRichText = (text: string) => ({
  root: {
    type: "root", format: "", indent: 0, version: 1, direction: null,
    children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: null, textStyle: "", textFormat: 0, children: [{ mode: "normal", text, type: "text", style: "", detail: 0, format: 0, version: 1 }] }],
  },
});

async function createStudioPlaceholder(payload: Payload, params: { filename: string; bgHex: string; accentHex: string; label: string; altAr: string; altEn: string }): Promise<number> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900"><rect width="900" height="900" fill="${params.bgHex}"/><circle cx="450" cy="420" r="240" fill="${params.accentHex}" fill-opacity="0.16"/><rect x="290" y="210" width="320" height="420" rx="140" fill="none" stroke="${params.accentHex}" stroke-width="10"/><line x1="450" y1="630" x2="450" y2="780" stroke="${params.accentHex}" stroke-width="28" stroke-linecap="round"/><text x="450" y="435" text-anchor="middle" font-family="sans-serif" font-size="36" font-weight="700" fill="#111318">${params.label}</text></svg>`;
  const buf = await sharp(Buffer.from(svg)).webp({ quality: 82, effort: 3 }).toBuffer();
  const created = await payload.create({
    collection: "media-assets", locale: "ar", overrideAccess: true,
    data: { alt: params.altAr, visibility: "public" } as any,
    file: { data: buf, mimetype: "image/webp", name: `${params.filename}.webp`, size: buf.length },
  });
  await payload.update({ collection: "media-assets", id: created.id, locale: "en", overrideAccess: true, data: { alt: params.altEn } as any });
  return Number(created.id);
}

async function seedMovement(payload: Payload, params: { productId: number; variantId?: number; qty: number; key: string }) {
  await payload.create({
    collection: "inventory-movements", overrideAccess: true,
    data: { product: params.productId, ...(params.variantId ? { variant: params.variantId } : {}), type: "arrival", deltaOnHand: params.qty, deltaReserved: 0, deltaQuarantined: 0, idempotencyKey: params.key, referenceType: "seed", referenceId: "initial-seed", reason: "Initial catalog stock" } as any,
  });
}

async function run() {
  const payload = await getPayload({ config });
  payload.logger.info("Starting Ace Gear Store bilingual V2.2.2 seed...");

  if ((await payload.find({ collection: "users", where: { email: { equals: "admin@acegearstore.com" } }, limit: 1, overrideAccess: true })).totalDocs === 0) {
    await payload.create({ collection: "users", overrideAccess: true, data: { email: "admin@acegearstore.com", password: "Admin@ChangeMe123!", name: "Ace Gear Admin", roles: ["admin"] } as any });
  }
  if ((await payload.find({ collection: "users", where: { email: { equals: "player@acegearstore.com" } }, limit: 1, overrideAccess: true })).totalDocs === 0) {
    await payload.create({ collection: "users", overrideAccess: true, data: { email: "player@acegearstore.com", password: "Player@ChangeMe123!", name: "Youssef Player", roles: ["customer"] } as any });
  }

  const heroMediaId = await createStudioPlaceholder(payload, { filename: "hero-studio", bgHex: "#F2F2F0", accentHex: "#FF5A26", label: "ACE GEAR", altAr: "مضرب بادل استوديو من Ace Gear", altEn: "Ace Gear Studio Padel Racket" });
  const padelMediaId = await createStudioPlaceholder(payload, { filename: "padel-racket", bgHex: "#F2F2F0", accentHex: "#00B8FF", label: "PADEL PRO", altAr: "مضرب بادل كربون احترافي", altEn: "Pro Carbon Padel Racket" });
  const tennisMediaId = await createStudioPlaceholder(payload, { filename: "tennis-racket", bgHex: "#F2F2F0", accentHex: "#FF5A26", label: "TENNIS PRO", altAr: "مضرب تنس احترافي", altEn: "Pro Tennis Racket" });
  const shoesMediaId = await createStudioPlaceholder(payload, { filename: "court-shoes", bgHex: "#F2F2F0", accentHex: "#10B981", label: "COURT SHOES", altAr: "حذاء ملاعب بادل وتنس", altEn: "Padel & Tennis Court Shoes" });

  await payload.updateGlobal({
    slug: "site-settings", locale: "ar", overrideAccess: true,
    data: {
      home: { title: "Ace Gear Store — معدات البادل والتنس الأصلية", tagline: "معدات أصلية مفحوصة للاعبي البادل والتنس في مصر", description: makeRichText("اكتشف مضارب البادل والتنس والأحذية الأصلية الجديدة والمستعملة المفحوصة بأسعار منافسة في مصر."), imageMeta: heroMediaId, heroImage: heroMediaId },
      defaultShippingFeeMinor: 8500, freeShippingThresholdMinor: 600000,
      governorateRates: [
        { code: "CAI", name: "القاهرة", feeMinor: 6500, estimatedDays: "1-2 يوم عمل", isActive: true },
        { code: "GIZ", name: "الجيزة", feeMinor: 6500, estimatedDays: "1-2 يوم عمل", isActive: true },
        { code: "ALX", name: "الإسكندرية", feeMinor: 8500, estimatedDays: "2-3 أيام عمل", isActive: true },
        { code: "DEL", name: "محافظات الدلتا", feeMinor: 9500, estimatedDays: "2-4 أيام عمل", isActive: true },
        { code: "UPP", name: "صعيد مصر والبحر الأحمر", feeMinor: 11500, estimatedDays: "3-5 أيام عمل", isActive: true },
      ],
      sourcesIntro: "نستورد مباشرة من موزعين معتمدين في الإمارات والصين والولايات المتحدة.",
      customOrderInstructions: "أرسل لنا اسم الماركة والموديل والمقاس وسنوفره لك بأفضل سعر.",
      policies: {
        privacy: makeRichText("نحترم خصوصيتك ولا نشارك بياناتك إلا لغرض تنفيذ الشحن والدفع."),
        terms: makeRichText("جميع المنتجات تخضع للفحص الدقيق قبل الشحن، وتُحتسب الأسعار بالجنيه المصري."),
        returns: makeRichText("يمكن الاسترجاع خلال 14 يوماً بحالة الاستلام الأصلية وبعد الفحص الفني للقطعة."),
      },
      footer: { title: "Ace Gear Store", address: "القاهرة، مصر", phone: "+201234567890", email: "hello@acegearstore.com", social: { whatsappNumber: "201234567890", whatsappMessage: "مرحباً، أريد الاستفسار عن طلب في Ace Gear Store" } },
    } as any,
  });

  await payload.updateGlobal({
    slug: "site-settings", locale: "en", overrideAccess: true,
    data: {
      home: { title: "Ace Gear Store — Authentic Padel & Tennis Equipment", tagline: "Verified authentic gear for padel & tennis players in Egypt", description: makeRichText("Discover authentic new and inspected pre-owned padel rackets, tennis rackets, and court shoes across Egypt."), imageMeta: heroMediaId, heroImage: heroMediaId },
      sourcesIntro: "Sourced directly from verified distributors in UAE, China, and USA.",
      customOrderInstructions: "Send us the exact brand, model, and size and we will source it for you.",
      policies: {
        privacy: makeRichText("We respect your privacy and only share necessary details with payment and courier partners."),
        terms: makeRichText("All gear is inspected prior to dispatch. All prices are charged in Egyptian Pounds (EGP)."),
        returns: makeRichText("Returns are accepted within 14 days in original received condition subject to physical inspection."),
      },
      footer: { title: "Ace Gear Store", address: "Cairo, Egypt", social: { whatsappMessage: "Hello, I would like to inquire about my Ace Gear Store order" } },
    } as any,
  });

  const brandDefs = [
    { canonicalName: "Babolat", ar: "بابولات", slug: "babolat", aliases: [["babolat", "en"], ["بابولات", "ar"], ["بابلوت", "ar"]] },
    { canonicalName: "Bullpadel", ar: "بول بادل", slug: "bullpadel", aliases: [["bullpadel", "en"], ["بول بادل", "ar"], ["بولبادل", "ar"]] },
    { canonicalName: "Head", ar: "هيد", slug: "head", aliases: [["head", "en"], ["هيد", "ar"]] },
    { canonicalName: "Wilson", ar: "ويلسون", slug: "wilson", aliases: [["wilson", "en"], ["ويلسون", "ar"], ["ولسون", "ar"]] },
    { canonicalName: "Adidas", ar: "أديداس", slug: "adidas", aliases: [["adidas", "en"], ["أديداس", "ar"], ["اديداس", "ar"]] },
    { canonicalName: "Nike", ar: "نايكي", slug: "nike", aliases: [["nike", "en"], ["نايكي", "ar"], ["نايك", "ar"]] },
    { canonicalName: "Yonex", ar: "يونكس", slug: "yonex", aliases: [["yonex", "en"], ["يونكس", "ar"]] },
  ] as const;

  const brandIds: Record<string, number> = {};
  for (const b of brandDefs) {
    const created = await payload.create({ collection: "brands", locale: "ar", overrideAccess: true, data: { canonicalName: b.canonicalName, displayName: b.ar, slug: b.slug } as any });
    await payload.update({ collection: "brands", id: created.id, locale: "en", overrideAccess: true, data: { displayName: b.canonicalName } as any });
    brandIds[b.slug] = Number(created.id);
    for (const [alias, language] of b.aliases) {
      await payload.create({ collection: "brand-aliases", overrideAccess: true, data: { brand: created.id, alias, language } as any });
    }
  }

  const padelCat = await payload.create({ collection: "categories", locale: "ar", overrideAccess: true, data: { title: "مضارب بادل احترافية", slug: "pro-padel-rackets", position: 1, coverImage: padelMediaId, description: makeRichText("أحدث مضارب البادل المصنوعة من الكربون 12K و18K."), _status: "published" } as any });
  await payload.update({ collection: "categories", id: padelCat.id, locale: "en", overrideAccess: true, data: { title: "Pro Padel Rackets", description: makeRichText("Latest 12K and 18K carbon padel rackets.") } as any });

  const tennisCat = await payload.create({ collection: "categories", locale: "ar", overrideAccess: true, data: { title: "مضارب تنس", slug: "tennis-rackets", position: 2, coverImage: tennisMediaId, description: makeRichText("مضارب تنس أصلية لجميع مستويات اللعب."), _status: "published" } as any });
  await payload.update({ collection: "categories", id: tennisCat.id, locale: "en", overrideAccess: true, data: { title: "Tennis Rackets", description: makeRichText("Authentic tennis rackets for every play style.") } as any });

  const sizeType = await payload.create({ collection: "variantTypes" as any, locale: "ar", overrideAccess: true, data: { label: "المقاس (EU)", name: "shoe_size" } as any });
  await payload.update({ collection: "variantTypes" as any, id: sizeType.id, locale: "en", overrideAccess: true, data: { label: "Size (EU)" } as any });
  const sizeOptionIds: Record<string, number> = {};
  for (const sz of ["42", "43", "44"]) {
    const opt = await payload.create({ collection: "variantOptions" as any, overrideAccess: true, data: { variantType: sizeType.id, label: `EU ${sz}`, value: `eu-${sz}` } as any });
    sizeOptionIds[sz] = Number(opt.id);
  }

  const p1 = await payload.create({
    collection: "products", locale: "ar", overrideAccess: true,
    data: { title: "مضرب بادل بابولات Technical Viper 2026", slug: "babolat-technical-viper-2026", brand: brandIds.babolat, sportType: "padel", productType: "racket", categories: [padelCat.id], condition: "new", enableVariants: false, priceMinor: 1150000, originalPriceMinor: 1290000, costPriceMinor: 920000, onHand: 5, reserved: 0, quarantined: 0, gallery: [{ media: padelMediaId, isPrimary: true }], description: makeRichText("مضرب بادل هجومي بشكل ماسي وسطح كربون 12K للاعبين المحترفين."), specs: { weightGrams: 365, balance: "head_heavy", shape: "diamond", surface: "carbon_12k", core: "hard", thicknessMm: 38 }, _status: "published" } as any,
  });
  await payload.update({ collection: "products", id: p1.id, locale: "en", overrideAccess: true, data: { title: "Babolat Technical Viper 2026 Padel Racket", description: makeRichText("Explosive diamond-shaped padel racket with 12K carbon face.") } as any });
  await syncProductSearchDocuments(payload, Number(p1.id));
  await seedMovement(payload, { productId: Number(p1.id), qty: 5, key: `seed:arrival:prod:${p1.id}:${randomUUID()}` });

  const p2 = await payload.create({
    collection: "products", locale: "ar", overrideAccess: true,
    data: { title: "مضرب تنس ويلسون Blade 98 V9 — كسر زيرو", slug: "wilson-blade-98-v9-used", brand: brandIds.wilson, sportType: "tennis", productType: "racket", categories: [tennisCat.id], condition: "used", conditionGrade: "like_new", conditionNotes: "حالة كسر زيرو — استخدام 3 مباريات فقط بدون خدوش في الفريم.", enableVariants: false, priceMinor: 780000, originalPriceMinor: 1050000, costPriceMinor: 620000, onHand: 1, reserved: 0, quarantined: 0, gallery: [{ media: tennisMediaId, isPrimary: true }], description: makeRichText("استخدام خفيف جداً لثلاث مباريات فقط مع جريب جديد."), specs: { weightGrams: 305, balance: "head_light", headSizeCm2: 632, stringPattern: "16x19" }, _status: "published" } as any,
  });
  await payload.update({ collection: "products", id: p2.id, locale: "en", overrideAccess: true, data: { title: "Wilson Blade 98 V9 Tennis Racket — Like New", conditionNotes: "Like new condition — played 3 matches, clean carbon frame.", description: makeRichText("Lightly used for 3 matches only, freshly regripped.") } as any });
  await syncProductSearchDocuments(payload, Number(p2.id));
  await seedMovement(payload, { productId: Number(p2.id), qty: 1, key: `seed:arrival:prod:${p2.id}:${randomUUID()}` });

  const p3Draft = await payload.create({
    collection: "products", locale: "ar", overrideAccess: true,
    data: { title: "حذاء بادل أديداس Barricade Court", slug: "adidas-barricade-court-shoes", brand: brandIds.adidas, sportType: "shoes", productType: "shoes", condition: "new", enableVariants: true, variantTypes: [sizeType.id], priceMinor: 540000, onHand: 0, reserved: 0, quarantined: 0, gallery: [{ media: shoesMediaId, isPrimary: true }], description: makeRichText("ثبات فائق على أرضيات البادل والتنس مع توسيد مريح للحركة السريعة."), specs: { courtType: "padel_turf" }, _status: "draft" } as any,
  });
  for (const [sz, qty] of [["42", 2], ["43", 3], ["44", 1]] as const) {
    const v = await payload.create({ collection: "variants", overrideAccess: true, data: { title: `Adidas Barricade — EU ${sz}`, product: p3Draft.id, options: [sizeOptionIds[sz]], sku: `ADI-BAR-EU${sz}`, priceMinor: 540000, costPriceMinor: 410000, onHand: qty, reserved: 0, quarantined: 0 } as any });
    await seedMovement(payload, { productId: Number(p3Draft.id), variantId: Number(v.id), qty, key: `seed:arrival:var:${v.id}:${randomUUID()}` });
  }
  await payload.update({ collection: "products", id: p3Draft.id, locale: "ar", overrideAccess: true, data: { _status: "published" } as any });
  await payload.update({ collection: "products", id: p3Draft.id, locale: "en", overrideAccess: true, data: { title: "Adidas Barricade Padel & Court Shoes", description: makeRichText("High-stability court footwear engineered for quick lateral padel & tennis movement.") } as any });
  await syncProductSearchDocuments(payload, Number(p3Draft.id));

  payload.logger.info("Ace Gear Store seed completed successfully.");
  process.exit(0);
}

run().catch((err) => { console.error("Seed failed:", err); process.exit(1); });
