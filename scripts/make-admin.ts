import "dotenv/config";

import { getPayload } from "payload";

import config from "@/payload.config";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: pnpm tsx scripts/make-admin.ts <user-email>");
    process.exit(1);
  }

  const payload = await getPayload({ config });
  const res = await payload.find({
    collection: "users",
    where: { email: { equals: email } },
    limit: 1,
    overrideAccess: true,
  });

  const user = res.docs[0] as any;
  if (!user) {
    console.error(`User not found: ${email}`);
    process.exit(1);
  }

  const roles = Array.isArray(user.roles) ? [...new Set([...user.roles, "admin"])] : ["admin"];
  await payload.update({
    collection: "users",
    id: user.id,
    data: { roles } as any,
    overrideAccess: true,
  });

  console.log(`Promoted ${email} (id=${user.id}) to admin.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
