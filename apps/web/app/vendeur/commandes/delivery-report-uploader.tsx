"use client";

import { useState } from "react";

export default function DeliveryReportUploader({orderId,total}: {orderId:string;total:number}) {
 const [amount,setAmount]=useState(String(total));
 const [notes,setNotes]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  const file=(event.currentTarget.elements.namedItem("evidence") as HTMLInputElement).files?.[0];
  if(!file){setMessage("Joignez une photo, un scan ou un PDF comme preuve de livraison.");return;}
  if(file.size>5*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)){
   setMessage("Formats acceptés : JPG, PNG, WebP ou PDF de 5 Mo maximum.");return;
  }
  const amountValue=Number(amount);
  if(!Number.isFinite(amountValue)||amountValue<0){setMessage("Montant encaissé invalide.");return;}
  setBusy(true);setMessage("");
  try{
   const signedResponse=await fetch(`/api/delivery-reports/${orderId}/evidence/presign`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contentType:file.type})});
   const signed=await signedResponse.json();
   if(!signedResponse.ok)throw new Error(signed.error||"Impossible de préparer le téléversement.");
   const put=await fetch(signed.uploadUrl,{method:"PUT",headers:signed.requiredHeaders,body:file});
   if(!put.ok)throw new Error("Le téléversement de la preuve a échoué.");
   const response=await fetch(`/api/delivery-reports/${orderId}/evidence/confirm`,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({key:signed.key,amountPaid:amountValue,notes})
   });
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Impossible d'enregistrer le rapport.");
   setMessage("Rapport envoyé avec sa preuve. En attente de confirmation du client.");
   window.location.reload();
  }catch(e){setMessage(e instanceof Error?e.message:"Une erreur est survenue.");}
  finally{setBusy(false);}
 }
 return <form onSubmit={submit} className="auth-form">
  <h3>Rapport de livraison obligatoire</h3>
  <label>Montant encaissé (GDS)<input type="number" min="0" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></label>
  <label>Notes de livraison<textarea rows={2} maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
  <label>Preuve de livraison (photo, signature ou PDF)<input type="file" name="evidence" accept="image/jpeg,image/png,image/webp,application/pdf" required/></label>
  <button className="primary-button" disabled={busy}>{busy?"Envoi en cours…":"Soumettre le rapport et la preuve"}</button>
  {message?<p className="muted" role="status">{message}</p>:null}
 </form>;
}
