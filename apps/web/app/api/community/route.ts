import {NextResponse} from "next/server";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";

async function ctx(){
  const {data}=await auth.getSession();
  if(!data?.user||!process.env.DATABASE_URL)return null;
  const sql=neon(process.env.DATABASE_URL);
  const p=await sql`SELECT id FROM public.profiles WHERE auth_user_id=${data.user.id} LIMIT 1`;
  return p[0]?.id?{sql,id:String(p[0].id)}:null;
}

export async function GET(req:Request){
  const c=await ctx();
  if(!c)return NextResponse.json({error:"Connexion requise."},{status:401});
  const url=new URL(req.url);
  const postId=url.searchParams.get("postId")||"";
  if(postId){
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(postId))return NextResponse.json({error:"Publication invalide."},{status:400});
    const comments=await c.sql`SELECT cc.id,cc.body,cc.created_at,p.full_name FROM public.community_comments cc JOIN public.profiles p ON p.id=cc.author_profile_id WHERE cc.post_id=${postId} AND cc.status='published' AND EXISTS(SELECT 1 FROM public.community_posts cp WHERE cp.id=cc.post_id AND cp.status='published') ORDER BY cc.created_at ASC LIMIT 200`;
    return NextResponse.json({comments});
  }
  const posts=await c.sql`SELECT cp.id,cp.body,cp.created_at,p.full_name AS author_name,(SELECT count(*) FROM public.community_comments cc WHERE cc.post_id=cp.id AND cc.status='published') AS comment_count,(SELECT count(*) FROM public.community_reactions cr WHERE cr.post_id=cp.id) AS reaction_count,EXISTS(SELECT 1 FROM public.community_reactions cr WHERE cr.post_id=cp.id AND cr.profile_id=${c.id}) AS reacted FROM public.community_posts cp JOIN public.profiles p ON p.id=cp.author_profile_id WHERE cp.status='published' ORDER BY cp.created_at DESC LIMIT 100`;
  return NextResponse.json({posts});
}

export async function POST(req:Request){
  const c=await ctx();
  if(!c)return NextResponse.json({error:"Connexion requise."},{status:401});
  let b:{action?:string;postId?:string;commentId?:string;body?:string;reason?:string;reaction?:string};
  try{b=await req.json();}catch{return NextResponse.json({error:"Requête invalide."},{status:400});}
  const action=String(b.action||"");
  const body=String(b.body||"").trim();
  const postId=String(b.postId||"");
  const commentId=String(b.commentId||"");
  if(action==="post"){
    if(body.length<1||body.length>3000)return NextResponse.json({error:"Publication invalide."},{status:400});
    const recent=await c.sql`SELECT count(*)::int AS total FROM public.community_posts WHERE author_profile_id=${c.id} AND created_at>now()-interval '10 minutes'`;
    if(Number(recent[0]?.total||0)>=5)return NextResponse.json({error:"Limite de publications atteinte. Réessayez plus tard."},{status:429});
    const rows=await c.sql`INSERT INTO public.community_posts(author_profile_id,body) VALUES(${c.id},${body}) RETURNING id`;
    return NextResponse.json({postId:rows[0].id},{status:201});
  }
  if(action==="comment"){
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(postId)||body.length<1||body.length>1500)return NextResponse.json({error:"Commentaire invalide."},{status:400});
    const recent=await c.sql`SELECT count(*)::int AS total FROM public.community_comments WHERE author_profile_id=${c.id} AND created_at>now()-interval '1 minute'`;
    if(Number(recent[0]?.total||0)>=10)return NextResponse.json({error:"Limite de commentaires atteinte. Réessayez dans une minute."},{status:429});
    const rows=await c.sql`INSERT INTO public.community_comments(post_id,author_profile_id,body) SELECT ${postId},${c.id},${body} WHERE EXISTS(SELECT 1 FROM public.community_posts WHERE id=${postId} AND status='published') RETURNING id`;
    if(!rows[0])return NextResponse.json({error:"Publication introuvable."},{status:404});
    return NextResponse.json({commentId:rows[0].id},{status:201});
  }
  if(action==="react"){
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(postId))return NextResponse.json({error:"Publication invalide."},{status:400});
    const reaction=["like","useful","support"].includes(String(b.reaction))?String(b.reaction):"like";
    const rows=await c.sql`INSERT INTO public.community_reactions(post_id,profile_id,reaction) SELECT ${postId},${c.id},${reaction} WHERE EXISTS(SELECT 1 FROM public.community_posts WHERE id=${postId} AND status='published') ON CONFLICT(post_id,profile_id) DO UPDATE SET reaction=EXCLUDED.reaction RETURNING post_id`;
    if(!rows[0])return NextResponse.json({error:"Publication introuvable."},{status:404});
    return NextResponse.json({success:true});
  }
  if(action==="report"){
    const reason=String(b.reason||"Contenu à examiner par la modération.").trim().slice(0,1000);
    if(Boolean(postId)===Boolean(commentId))return NextResponse.json({error:"Un seul contenu doit être signalé."},{status:400});
    const recent=await c.sql`SELECT count(*)::int AS total FROM public.community_reports WHERE reported_by=${c.id} AND created_at>now()-interval '1 hour'`;
    if(Number(recent[0]?.total||0)>=5)return NextResponse.json({error:"Limite de signalements atteinte. Réessayez plus tard."},{status:429});
    if(postId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(postId)||commentId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(commentId))return NextResponse.json({error:"Contenu invalide."},{status:400});
    const rows=postId
      ?await c.sql`INSERT INTO public.community_reports(post_id,reported_by,reason) SELECT ${postId},${c.id},${reason} WHERE EXISTS(SELECT 1 FROM public.community_posts WHERE id=${postId}) RETURNING id`
      :await c.sql`INSERT INTO public.community_reports(comment_id,reported_by,reason) SELECT ${commentId},${c.id},${reason} WHERE EXISTS(SELECT 1 FROM public.community_comments WHERE id=${commentId}) RETURNING id`;
    if(!rows[0])return NextResponse.json({error:"Contenu introuvable."},{status:404});
    return NextResponse.json({reportId:rows[0].id},{status:201});
  }
  return NextResponse.json({error:"Action inconnue."},{status:400});
}
