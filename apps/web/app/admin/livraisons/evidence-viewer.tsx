"use client";
import {useState} from "react";
export default function DeliveryEvidenceViewer({reportId}:{reportId:string}){
 const [busy,setBusy]=useState(false);const [url,setUrl]=useState("");const [error,setError]=useState("");
 async function view(){setBusy(true);setError("");try{const r=await fetch(`/api/delivery-reports/${reportId}/evidence/view`);const b=await r.json();if(!r.ok)throw new Error(b.error||"Preuve indisponible.");setUrl(b.url);window.open(b.url,"_blank","noopener,noreferrer");}catch(e){setError(e instanceof Error?e.message:"Erreur.");}finally{setBusy(false);}}
 return <div><button type="button" className="secondary-button" onClick={view} disabled={busy}>{busy?"Chargement…":"Consulter la preuve de livraison"}</button>{url?<p><a href={url} target="_blank" rel="noreferrer">Ouvrir la preuve</a></p>:null}{error?<p className="form-error">{error}</p>:null}</div>;
}
