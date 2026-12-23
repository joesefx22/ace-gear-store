import path from "node:path";
import { fileURLToPath } from "node:url";

import { postgresAdapter } from "@payloadcms/db-postgres";
import { nodemailerAdapter } from "@payloadcms/email-nodemailer";
import {
  BoldFeature,
  EXPERIMENTAL_TableFeature,
  IndentFeature,
  ItalicFeature,
  LinkFeature,
  OrderedListFeature,
  UnderlineFeature,
  UnorderedListFeature,
  lexicalEditor,
} from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";

import {
  AuditLog,
  BrandAliases,
  Brands,
  Category,
  InstaPayProofs,
  IntegrationEvent,
  InventoryMovement,
  InventoryReservation,
  Media3D,
  MediaAssets,
  OutboxEvent,
  PaymentAttempts,
  Payments,
  PaymentTransactions,
  PrivateSellRequestMedia,
  ProviderTransactions,
  RefundAttempts,
  Refunds,
  ReturnRequest,
  Reviews,
  SellRequest,
  SettlementBatches,
  Shipments,
  Users,
} from "@/cms/collections";
import { SiteSettings } from "@/cms/globals/SiteSettings";
import { migrations } from "@/cms/migrations";
import { plugins } from "@/cms/plugins";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

const serverEnv = getServerEnv();

const buildAllowedOrigins = (): string[] => {
  const origins = new Set<string>();
  if (publicEnv.BASE_URL) origins.add(publicEnv.BASE_URL);
  if (publicEnv.SERVER_URL) origins.add(publicEnv.SERVER_URL);
  const vercelUrl = process.env.VERCEL_URL ?? process.env.NEXT_PUBLIC_VERCEL_URL;
  if (vercelUrl) origins.add(`https://${vercelUrl}`);
  if (process.env.VERCEL_BRANCH_URL) origins.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  if (serverEnv.NODE_ENV === "development") {
    origins.add("http://localhost:3344");
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3344");
  }
  return Array.from(origins);
};

export default buildConfig({
  admin: {
    user: Users.slug,
    components: {
      beforeDashboard: ["@/features/admin/dashboard"],
    },
    livePreview: {
      breakpoints: [
        { label: "Mobile", name: "mobile", width: 375, height: 667 },
        { label: "Tablet", name: "tablet", width: 768, height: 1024 },
        { label: "Desktop", name: "desktop", width: 1440, height: 900 },
      ],
    },
  },
  localization: {
    locales: [
      { label: "العربية", code: "ar", rtl: true },
      { label: "English", code: "en" },
    ],
    defaultLocale: "ar",
    fallback: true,
  },
  globals: [SiteSettings],
  collections: [
    Brands,
    BrandAliases,
    Category,
    MediaAssets,
    Media3D,
    Reviews,
    Shipments,
    SettlementBatches,
    SellRequest,
    PrivateSellRequestMedia,
    ReturnRequest,
    Users,
    Payments,
    PaymentAttempts,
    ProviderTransactions,
    PaymentTransactions,
    Refunds,
    RefundAttempts,
    InstaPayProofs,
    InventoryReservation,
    InventoryMovement,
    IntegrationEvent,
    OutboxEvent,
    AuditLog,
  ],
  db: postgresAdapter({
    pool: {
      connectionString: serverEnv.DATABASE_URL,
      max: serverEnv.DATABASE_POOL_MAX,
      ssl: serverEnv.DATABASE_SSL ? { rejectUnauthorized: false } : false,
    },
    push: false,
    prodMigrations: migrations,
  }),
  editor: lexicalEditor({
    features: () => [
      UnderlineFeature(),
      BoldFeature(),
      ItalicFeature(),
      OrderedListFeature(),
      UnorderedListFeature(),
      LinkFeature({ enabledCollections: [] }),
      IndentFeature(),
      EXPERIMENTAL_TableFeature(),
    ],
  }),
  email: serverEnv.SEND_EMAIL_WHATSAPP
    ? nodemailerAdapter({
        defaultFromAddress: serverEnv.EMAIL_FROM_ADDRESS,
        defaultFromName: publicEnv.SITE_NAME,
        transportOptions: {
          host: serverEnv.EMAIL_SMTP_HOST,
          port: serverEnv.EMAIL_SMTP_PORT,
          secure: serverEnv.EMAIL_SMTP_PORT === 465,
          auth: {
            user: serverEnv.EMAIL_SMTP_USER,
            pass: serverEnv.EMAIL_SMTP_PASS,
          },
        },
      })
    : undefined,
  cors: buildAllowedOrigins(),
  plugins,
  secret: serverEnv.PAYLOAD_SECRET,
  typescript: {
    outputFile: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "lib/core/payload-types.ts"),
  },
});
