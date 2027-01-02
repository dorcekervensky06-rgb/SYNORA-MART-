import {NextResponse} from "next/server";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{reportId:string}>};

export async function PATCH(req:Request,{params}:Context){
  const {data}=await auth.getSession();
  if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
  const {reportId}=await params;
  let body:{decision?:string;note?:string};
  try{body=await req.json();}catch{return NextResponse.json({error:"Requête invalide."},{status:400});}
  const decision=String(body.decision||"");
  const note=String(body.note||"").trim();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId)
    ||!["dismiss","hide_content","remove_content"].includes(decision)
    ||note.length>500){
    return NextResponse.json({error:"Décision invalide."},{status:400});
  }
  const sql=neon(process.env.DATABASE_URL);
  const admins=await sql`
    SELECT p.id
    FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id=p.id
      AND r.role='administrator'::public.account_role
    WHERE p.auth_user_id=${data.user.id}
    LIMIT 1
  `;
  if(!admins[0])return NextResponse.json({error:"Accès réservé à l'administration."},{status:403});

  // Review, content moderation and audit are one PostgreSQL statement:
  // either every change commits, or none of them does.
  const rows=await sql`
    WITH reviewed AS (
      UPDATE public.community_reports
      SET status=CASE WHEN ${decision}='dismiss' THEN 'dismissed' ELSE 'actioned' END,
          reviewed_by=${admins[0].id},
          reviewed_at=now()
      WHERE id=${reportId} AND status='open'
      RETURNING id,post_id,comment_id
    ), post_moderated AS (
      UPDATE public.community_posts cp
      SET status=CASE WHEN ${decision}='hide_content' THEN 'hidden' ELSE 'removed' END
      FROM reviewed r
      WHERE ${decision}<>'dismiss' AND r.post_id=cp.id
      RETURNING cp.id
    ), comment_moderated AS (
      UPDATE public.community_comments cc
      SET status=CASE WHEN ${decision}='hide_content' THEN 'hidden' ELSE 'removed' END
      FROM reviewed r
      WHERE ${decision}<>'dismiss' AND r.comment_id=cc.id
      RETURNING cc.id
    ), audit AS (
      INSERT INTO public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata)
      SELECT ${admins[0].id},'community_report_reviewed','community_report',r.id,
        jsonb_build_object(
          'decision',${decision},
          'note',${note},
          'post_moderated',EXISTS(SELECT 1 FROM post_moderated),
          'comment_moderated',EXISTS(SELECT 1 FROM comment_moderated)
        )
      FROM reviewed r
      RETURNING id
    )
    SELECT r.id FROM reviewed r
  `;
  if(!rows[0])return NextResponse.json({error:"Signalement introuvable ou déjà traité."},{status:409});
  return NextResponse.json({success:true});
}
