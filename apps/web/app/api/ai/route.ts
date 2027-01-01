import {NextResponse} from "next/server";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(req:Request){
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connectez-vous pour utiliser l'assistant SYNORA Mart."},{status:401});
 const key=process.env.GEMINI_API_KEY;
 const model=process.env.SYNORA_MART_AI_MODEL||"gemini-2.5-flash";
 if(!key)return NextResponse.json({error:"Assistant non configuré : ajoutez GEMINI_API_KEY dans les variables serveur."},{status:503});
 let b:{message?:string;conversationId?:string};
 try{b=await req.json()}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 const message=String(b.message||"").trim();
 if(!message||message.length>6000)return NextResponse.json({error:"Message vide ou trop long."},{status:400});
 const sql=neon(process.env.DATABASE_URL);
 const p=await sql\`SELECT id FROM public.profiles WHERE auth_user_id=\${data.user.id} LIMIT 1\`;
 if(!p[0])return NextResponse.json({error:"Profil introuvable."},{status:404});
 let conversationId=String(b.conversationId||"");
 if(conversationId){const owned=await sql\`SELECT id FROM public.ai_conversations WHERE id=\${conversationId} AND profile_id=\${p[0].id} LIMIT 1\`;if(!owned[0])return NextResponse.json({error:"Conversation non autorisée."},{status:403});}
 else{const created=await sql\`INSERT INTO public.ai_conversations(profile_id,title) VALUES(\${p[0].id},\${message.slice(0,80)}) RETURNING id\`;conversationId=String(created[0].id);}
 const history=await sql\`SELECT role,body FROM public.ai_messages WHERE conversation_id=\${conversationId} ORDER BY created_at DESC LIMIT 12\`;
 const contents=[...history.reverse().map((m)=>({role:m.role==="assistant"?"model":"user",parts:[{text:String(m.body)}]})),{role:"user",parts:[{text:message}]}];
 const system="Tu es l'assistant officiel de SYNORA Mart. Aide les clients à trouver des produits, comprendre les commandes, les paiements, la livraison, les retours et l'utilisation de la marketplace. Aide les vendeurs à gérer leurs boutiques, stocks, commandes, grossiste et promotions. Réponds dans la langue du message (kreyòl haïtien, français, anglais ou espagnol). Ne prétends jamais avoir effectué une action dans un compte, ne demande jamais de mot de passe ou de code secret, ne révèle aucune donnée privée et oriente vers le support pour les décisions de paiement ou de remboursement. Donne des réponses claires et courtes.";
 const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent?key="+encodeURIComponent(key),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,generationConfig:{temperature:0.4,maxOutputTokens:900}}),signal:AbortSignal.timeout(25000)});
 if(!response.ok)return NextResponse.json({error:"Le service IA est temporairement indisponible."},{status:502});
 const result=await response.json();
 const answer=String(result.candidates?.[0]?.content?.parts?.map((x:{text?:string})=>x.text||"").join("")||"Je n'ai pas pu générer de réponse. Réessayez.");
 await sql\`INSERT INTO public.ai_messages(conversation_id,role,body) VALUES(\${conversationId},'user',\${message}),(\${conversationId},'assistant',\${answer})\`;
 await sql\`UPDATE public.ai_conversations SET updated_at=now() WHERE id=\${conversationId}\`;
 return NextResponse.json({conversationId,answer});
}
