"use server";

import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

const PRIVATE_BUCKET = "payment-proofs";

export async function submitSellerApplication(formData: FormData) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");

  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const storeName = String(formData.get("storeName") ?? "").trim();
  const zone = String(formData.get("zone") ?? "").trim();
  const productType = String(formData.get("productType") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const document = formData.get("identityDocument");

  if (firstName.length < 2 || firstName.length > 80 || lastName.length < 2 || lastName.length > 100 ||
      phone.length < 7 || phone.length > 40 || storeName.length < 2 || storeName.length > 120 ||
      zone.length < 2 || zone.length > 120 || productType.length < 2 || productType.length > 120 ||
      description.length > 1000 || !(document instanceof File) || document.size < 1 || document.size > 5 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "application/pdf"].includes(document.type)) {
    redirect("/vendeur/inscription?error=invalid");
  }

  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`
    SELECT id, email FROM public.profiles
    WHERE auth_user_id = ${data.user.id}
    LIMIT 1
  `;
  if (!profiles[0]?.id || !profiles[0]?.email) redirect("/vendeur/inscription?error=profile");
  const profileId = String(profiles[0].id);
  const existingStore = await sql`
    SELECT id FROM public.stores
    WHERE owner_profile_id = ${profileId}
      AND status IN ('pending'::public.store_status, 'approved'::public.store_status)
    LIMIT 1
  `;
  if (existingStore[0]) redirect("/account");
  const existing = await sql`
    SELECT status FROM public.seller_applications
    WHERE profile_id = ${profileId}
    LIMIT 1
  `;
  if (existing[0] && existing[0].status !== "rejected") {
    redirect("/vendeur/inscription?submitted=1");
  }

  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint || !region || !accessKeyId || !secretAccessKey) {
    redirect("/vendeur/inscription?error=storage");
  }

  const fileBytes = Buffer.from(await document.arrayBuffer());
  const isJpeg = document.type === "image/jpeg" && fileBytes.length >= 3 && fileBytes[0] === 0xff && fileBytes[1] === 0xd8 && fileBytes[2] === 0xff;
  const isPng = document.type === "image/png" && fileBytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isPdf = document.type === "application/pdf" && fileBytes.subarray(0, 5).toString("ascii") === "%PDF-";
  if (!isJpeg && !isPng && !isPdf) redirect("/vendeur/inscription?error=invalid");
  const extension = document.type === "image/jpeg" ? "jpg" : document.type === "image/png" ? "png" : "pdf";
  const key = `seller-verification/${profileId}/${randomUUID()}.${extension}`;
  const s3 = new S3Client({
    region, endpoint, forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  await s3.send(new PutObjectCommand({
    Bucket: PRIVATE_BUCKET,
    Key: key,
    Body: fileBytes,
    ContentType: document.type,
    ContentLength: document.size,
  }));

  const rows = await sql`
    INSERT INTO public.seller_applications
      (profile_id, legal_first_name, legal_last_name, email, phone, identity_document_key,
       store_name, zone, product_type, description, status, reviewed_by, reviewed_at, admin_note, updated_at)
    VALUES
      (${profileId}, ${firstName}, ${lastName}, ${String(profiles[0].email).toLowerCase()}, ${phone}, ${key},
       ${storeName}, ${zone}, ${productType}, ${description || null}, 'pending', NULL, NULL, NULL, now())
    ON CONFLICT (profile_id) DO UPDATE SET
      legal_first_name = EXCLUDED.legal_first_name,
      legal_last_name = EXCLUDED.legal_last_name,
      email = EXCLUDED.email,
      phone = EXCLUDED.phone,
      identity_document_key = EXCLUDED.identity_document_key,
      store_name = EXCLUDED.store_name,
      zone = EXCLUDED.zone,
      product_type = EXCLUDED.product_type,
      description = EXCLUDED.description,
      status = 'pending',
      reviewed_by = NULL,
      reviewed_at = NULL,
      admin_note = NULL,
      updated_at = now()
    WHERE public.seller_applications.status = 'rejected'
    RETURNING id
  `;
  if (!rows[0]) redirect("/vendeur/inscription?submitted=1");

  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (${profileId}, 'seller_application_submitted', 'seller_application', ${rows[0].id},
      jsonb_build_object('store_name', ${storeName}, 'zone', ${zone}))
  `;
  redirect("/vendeur/inscription?submitted=1");
}
