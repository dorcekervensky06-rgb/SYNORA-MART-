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
  const [rows,total,latest]=await Promise.all([
    c.sql`SELECT status,count(*)::int AS total FROM public.ai_knowledge_entries GROUP BY status ORDER BY status`,
    c.sql`SELECT count(*)::int AS total,count(DISTINCT category)::int AS categories,count(DISTINCT language)::int AS languages FROM public.ai_knowledge_entries`,
    c.sql`SELECT id,category,language,title,source_label,status,created_at FROM public.ai_knowledge_entries ORDER BY created_at DESC LIMIT 50`
  ]);
  const count=Number(total[0]?.total||0);
  return NextResponse.json({total:count,categories:total[0]?.categories||0,languages:total[0]?.languages||0,byStatus:rows,latest,target:200000,remaining:Math.max(0,200000-count),batches:{maxEntries:100}});
}

export async function POST(req:Request){
  const c=await adminContext();
  if(!c)return NextResponse.json({error:"Accès administrateur requis."},{status:403});
  let body:{sourceLabel?:string;entries?:Array<{category?:string;language?:string;title?:string;content?:string;keywords?:string[];sourceLabel?:string;sourceUrl?:string;status?:string}>};
  try{body=await req.json();}catch{return NextResponse.json({error:"JSON invalide."},{status:400});}
  if(!Array.isArray(body.entries)||body.entries.length<1||body.entries.length>100)return NextResponse.json({error:"Envoyez entre 1 et 100 entrées par lot."},{status:400});
  const defaultSource=String(body.sourceLabel||"").trim().slice(0,180);
  if(!defaultSource)return NextResponse.json({error:"La source générale est obligatoire."},{status:400});
  const validated=[];
  for(const item of body.entries){
    const category=String(item.category||"general").trim().toLowerCase().slice(0,80);
    const language=String(item.language||"fr");
    const title=String(item.title||"").trim();
    const content=String(item.content||"").trim();
    const keywords=Array.isArray(item.keywords)?item.keywords.map(x=>String(x).trim().toLowerCase()).filter(Boolean).slice(0,40):[];
    const sourceLabel=String(item.sourceLabel||defaultSource).trim().slice(0,180);
    const sourceUrl=item.sourceUrl?String(item.sourceUrl).trim().slice(0,1000):null;
    const status="draft";
    if(!["ht","fr","en","es","multi"].includes(language)||category.length<2||title.length<3||title.length>240||content.length<20||content.length>20000||!sourceLabel)return NextResponse.json({error:"Une entrée contient des champs invalides."},{status:400});
    if(sourceUrl&&!/^https:\/\//i.test(sourceUrl))return NextResponse.json({error:"Les sources URL doivent utiliser HTTPS."},{status:400});
    const hash=createHash("sha256").update([language,category,title.toLowerCase(),content.toLowerCase()].join("\n")).digest("hex");
    validated.push({category,language,title,content,keywords,sourceLabel,sourceUrl,status,hash});
  }
  const importPayload=JSON.stringify(validated.map(({sourceLabel,sourceUrl,hash,...item})=>({...item,source_label:sourceLabel,source_url:sourceUrl,content_hash:hash})));
  const insertedRows=await c.sql`INSERT INTO public.ai_knowledge_entries(category,language,title,content,keywords,source_label,source_url,content_hash,status,created_by) SELECT item.category,item.language,item.title,item.content,item.keywords,item.source_label,item.source_url,item.content_hash,'draft',${c.profileId} FROM jsonb_to_recordset(${importPayload}::jsonb) AS item(category text,language text,title text,content text,keywords text[],source_label text,source_url text,content_hash text) ON CONFLICT(content_hash) DO NOTHING RETURNING id`;
  const inserted=insertedRows.length;
  const duplicates=validated.length-inserted;
  const batch=await c.sql`INSERT INTO public.ai_knowledge_import_batches(imported_by,source_label,submitted_count,inserted_count,duplicate_count) VALUES(${c.profileId},${defaultSource},${validated.length},${inserted},${duplicates}) RETURNING id`;
  const count=await c.sql`SELECT count(*)::int AS total FROM public.ai_knowledge_entries`;
  const total=Number(count[0]?.total||0);
  return NextResponse.json({batchId:batch[0].id,submitted:validated.length,inserted,duplicates,total,remainingToTarget:Math.max(0,200000-total)},{status:201});
}

export async function PATCH(req:Request){
  const c=await adminContext();
  if(!c)return NextResponse.json({error:"Accès administrateur requis."},{status:403});
  let body:{id?:string;action?:string};
  try{body=await req.json();}catch{return NextResponse.json({error:"JSON invalide."},{status:400});}
  const id=String(body.id||"");
  const action=String(body.action||"");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!["publish","archive","draft"].includes(action))return NextResponse.json({error:"Action ou identifiant invalide."},{status:400});
  const rows=action==="publish"
    ?await c.sql`UPDATE public.ai_knowledge_entries SET status='published',reviewed_by=${c.profileId},reviewed_at=now(),updated_at=now() WHERE id=${id} AND status='draft' RETURNING id,status`
    :action==="archive"
      ?await c.sql`UPDATE public.ai_knowledge_entries SET status='archived',updated_at=now() WHERE id=${id} AND status<>'archived' RETURNING id,status`
      :await c.sql`UPDATE public.ai_knowledge_entries SET status='draft',reviewed_by=NULL,reviewed_at=NULL,updated_at=now() WHERE id=${id} AND status='published' RETURNING id,status`;
  if(!rows[0])return NextResponse.json({error:"Entrée introuvable ou statut incompatible."},{status:404});
  return NextResponse.json({entry:rows[0]});
}
