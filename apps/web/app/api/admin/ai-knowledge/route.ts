import {createHash} from "node:crypto";
import {NextResponse} from "next/server";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";

async function adminContext(){
  const {data}=await auth.getSession();
  if(!data?.user||!process.env.DATABASE_URL)return null;
  const sql=neon(process.env.DATABASE_URL);
  const rows=await sql`SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id=p.id WHERE p.auth_user_id=${data.user.id} AND r.role='administrator'::public.account_role LIMIT 1`;
  return rows[0]?.id?{sql,profileId:String(rows[0].id)}:null;
}

export async function GET(){
  const c=await adminContext();
  if(!c)return NextResponse.json({error:"Accès administrateur requis."},{status:403});
  const rows=await c.sql`SELECT status,count(*)::int AS total FROM public.ai_knowledge_entries GROUP BY status ORDER BY status`;
  const total=await c.sql`SELECT count(*)::int AS total,count(DISTINCT category)::int AS categories,count(DISTINCT language)::int AS languages FROM public.ai_knowledge_entries`;
  return NextResponse.json({total:total[0]?.total||0,categories:total[0]?.categories||0,languages:total[0]?.languages||0,byStatus:rows,target:200000,batches:{maxEntries:100}});
}

export async function POST(req:Request){
  const c=await adminContext();
  if(!c)return NextResponse.json({error:"Accès administrateur requis."},{status:403});
  let body:{sourceLabel?:string;entries?:Array<{category?:string;language?:string;title?:string;content?:string;keywords?:string[];sourceLabel?:string;sourceUrl?:string;status?:string}>};
  try{body=await req.json();}catch{return NextResponse.json({error:"JSON invalide."},{status:400});}
  const entries=body.entries;
  if(!Array.isArray(entries)||entries.length<1||entries.length>100)return NextResponse.json({error:"Envoyez entre 1 et 100 entrées par lot."},{status:400});
  const defaultSource=String(body.sourceLabel||"Source à documenter").trim().slice(0,180);
  if(!defaultSource)return NextResponse.json({error:"La source est obligatoire."},{status:400});
  let inserted=0,duplicates=0;
  for(const item of entries){
    const category=String(item.category||"general").trim().toLowerCase().slice(0,80);
    const language=String(item.language||"fr");
    const title=String(item.title||"").trim();
    const content=String(item.content||"").trim();
    const keywords=Array.isArray(item.keywords)?item.keywords.map(x=>String(x).trim().toLowerCase()).filter(Boolean).slice(0,40):[];
    const sourceLabel=String(item.sourceLabel||defaultSource).trim().slice(0,180);
    const sourceUrl=item.sourceUrl?String(item.sourceUrl).trim().slice(0,1000):null;
    const status=item.status==="published"?"published":"draft";
    if(!["ht","fr","en","es","multi"].includes(language)||category.length<2||title.length<3||title.length>240||content.length<20||content.length>20000||!sourceLabel)return NextResponse.json({error:"Une entrée contient des champs invalides."},{status:400});
    if(sourceUrl&&!/^https:\/\//i.test(sourceUrl))return NextResponse.json({error:"Les sources URL doivent utiliser HTTPS."},{status:400});
    const hash=createHash("sha256").update([language,category,title.toLowerCase(),content.toLowerCase()].join("\n")).digest("hex");
    const rows=await c.sql`INSERT INTO public.ai_knowledge_entries(category,language,title,content,keywords,source_label,source_url,content_hash,status,created_by,reviewed_by,reviewed_at) VALUES(${category},${language},${title},${content},${keywords},${sourceLabel},${sourceUrl},${hash},${status},${c.profileId},CASE WHEN ${status}='published' THEN ${c.profileId}::uuid ELSE NULL END,CASE WHEN ${status}='published' THEN now() ELSE NULL END) ON CONFLICT(content_hash) DO NOTHING RETURNING id`;
    if(rows.length)inserted++;else duplicates++;
  }
  const batch=await c.sql`INSERT INTO public.ai_knowledge_import_batches(imported_by,source_label,submitted_count,inserted_count,duplicate_count) VALUES(${c.profileId},${defaultSource},${entries.length},${inserted},${duplicates}) RETURNING id`;
  return NextResponse.json({batchId:batch[0].id,submitted:entries.length,inserted,duplicates,remainingToTarget:Math.max(0,200000-inserted)},{status:201});
}
