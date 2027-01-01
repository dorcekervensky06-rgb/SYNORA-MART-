"use client";
import {useEffect,useState} from "react";
type Stats={total:number;categories:number;languages:number;target:number;remaining:number;byStatus:Array<{status:string;total:number}>};
const example=JSON.stringify({sourceLabel:"Documentation officielle SYNORA Mart",entries:[{category:"commandes",language:"fr",title:"Comment suivre une commande",content:"Connectez-vous à votre compte puis ouvrez la section Commandes pour consulter le statut des achats associés à votre profil.",keywords:["commande","suivi","achat","statut"],status:"draft"}]},null,2);
export default function KnowledgeManager(){
 const [stats,setStats]=useState<Stats|null>(null);const [payload,setPayload]=useState(example);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [error,setError]=useState("");
 async function refresh(){const r=await fetch("/api/admin/ai-knowledge");const b=await r.json();if(!r.ok)throw new Error(b.error||"Impossible de charger les statistiques.");setStats(b);}
 useEffect(()=>{void refresh().catch(e=>setError(e instanceof Error?e.message:"Erreur."));},[]);
 async function importBatch(){setBusy(true);setError("");setNotice("");try{const parsed=JSON.parse(payload);const r=await fetch("/api/admin/ai-knowledge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(parsed)});const b=await r.json();if(!r.ok)throw new Error(b.error||"Import impossible.");setNotice("Lot enregistré : "+b.inserted+" nouvelle(s) entrée(s), "+b.duplicates+" doublon(s). Total : "+b.total+" / 200 000.");await refresh();}catch(e){setError(e instanceof Error?e.message:"JSON invalide.");}finally{setBusy(false);}}
 async function loadFile(file?:File){if(!file)return;try{setPayload(await file.text());setError("");setNotice("Fichier chargé. Vérifiez le contenu avant l'import.");}catch{setError("Impossible de lire le fichier.");}}
 return <section className="feature-panel">
  <p className="eyebrow">SYNORA MART AI</p><h1>Base de connaissances</h1>
  <p className="muted">Importez des connaissances documentées. Les nouveaux articles restent en brouillon par défaut; seuls les articles validés doivent être publiés pour alimenter les réponses de l'IA.</p>
  {stats?<div className="feature-list"><article className="account-details"><h2>{stats.total.toLocaleString("fr-FR")} / {stats.target.toLocaleString("fr-FR")}</h2><p>Entrées enregistrées · {stats.remaining.toLocaleString("fr-FR")} restantes avant l'objectif</p><p>{stats.categories} catégories · {stats.languages} langues présentes</p><div className="feature-actions">{stats.byStatus.map(x=><span key={x.status}>{x.status} : {x.total}</span>)}</div></article></div>:null}
  {error?<p className="form-error" role="alert">{error}</p>:null}{notice?<p className="muted" role="status">{notice}</p>:null}
  <div className="feature-form"><label>Charger un fichier JSON<input type="file" accept="application/json,.json" onChange={e=>void loadFile(e.target.files?.[0])}/></label><label>Lot JSON (1 à 100 entrées)<textarea rows={18} value={payload} onChange={e=>setPayload(e.target.value)} spellCheck={false}/></label><div className="feature-actions"><button type="button" className="primary-button" disabled={busy} onClick={()=>void importBatch()}>{busy?"Import en cours…":"Importer le lot"}</button><button type="button" className="secondary-button" onClick={()=>void refresh()}>Actualiser les statistiques</button></div></div>
  <p className="muted">Les doublons sont filtrés par empreinte de contenu. Les entrées doivent indiquer leur source. N'importez pas de données privées de clients ou de vendeurs.</p>
 </section>;
}
