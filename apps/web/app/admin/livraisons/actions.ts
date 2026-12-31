"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

async function adminContext(){
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)redirect("/auth/sign-in");
 const sql=neon(process.env.DATABASE_URL);
 const rows=await sql`SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id=p.id WHERE p.auth_user_id=${data.user.id} AND r.role='administrator'::public.account_role LIMIT 1`;
 if(!rows[0]?.id)redirect("/account");
 return {sql,profileId:String(rows[0].id)};
}

export async function reviewDeliveryReport(formData:FormData){
 const {sql,profileId}=await adminContext();
 const reportId=String(formData.get("reportId")??"");
 const decision=String(formData.get("decision")??"");
 if(!/^[0-9a-f-]{36}$/i.test(reportId)||!["approved","rejected"].includes(decision))redirect("/admin/livraisons?error=invalid");
 const rows=await sql`
  UPDATE public.delivery_reports dr
  SET validation_status=${decision},admin_validated_by=${profileId},admin_validated_at=now()
  WHERE dr.id=${reportId} AND dr.validation_status='pending'
    AND dr.customer_confirmed_at IS NOT NULL
  RETURNING dr.order_id
 `;
 if(rows[0]){
  if(decision==="rejected")await sql`UPDATE public.orders SET status='disputed'::public.order_status WHERE id=${rows[0].order_id}`;
  await sql`
   INSERT INTO public.audit_logs (actor_profile_id,action,entity_type,entity_id,metadata)
   VALUES (${profileId},'delivery_report_reviewed','delivery_report',${reportId},jsonb_build_object('decision',${decision}))
  `;
 }
 redirect("/admin/livraisons?reviewed=1");
}
