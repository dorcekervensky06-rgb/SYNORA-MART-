import Link from "next/link";
import {redirect} from "next/navigation";
import {auth} from "@/lib/auth/server";
import {neon} from "@neondatabase/serverless";
import KnowledgeManager from "./knowledge-manager";
export const dynamic="force-dynamic";
export default async function AdminAIKnowledgePage(){
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)redirect("/auth/sign-in");
 const sql=neon(process.env.DATABASE_URL);
 const admins=await sql`SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id=p.id WHERE p.auth_user_id=${data.user.id} AND r.role='administrator'::public.account_role LIMIT 1`;
 if(!admins[0])redirect("/account");
 return <main className="auth-shell"><section className="auth-card seller-catalog"><Link className="brand" href="/">SYNORA Mart</Link><KnowledgeManager/><p className="muted"><Link href="/admin/parametres">Paramètres administratifs</Link> · <Link href="/account">Retour au compte</Link></p></section></main>;
}
