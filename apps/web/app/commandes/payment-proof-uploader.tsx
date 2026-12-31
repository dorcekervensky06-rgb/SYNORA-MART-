"use client";

import { useState } from "react";

export default function PaymentProofUploader({ orderId }: { orderId: string }) {
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function upload(event:React.ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];event.target.value="";
    if(!file)return;
    if(file.size>5*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)){
      setMessage("Choisissez un JPG, PNG, WebP ou PDF de 5 Mo maximum.");return;
    }
    setBusy(true);setMessage("");
    try{
      const signedResponse=await fetch(`/api/orders/${orderId}/payment-proof/presign`,{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contentType:file.type})
      });
      const signed=await signedResponse.json();
      if(!signedResponse.ok)throw new Error(signed.error||"Impossible de préparer le téléversement.");
      const put=await fetch(signed.uploadUrl,{method:"PUT",headers:signed.requiredHeaders,body:file});
      if(!put.ok)throw new Error("Le téléversement a échoué.");
      const confirmed=await fetch(`/api/orders/${orderId}/payment-proof/confirm`,{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:signed.key})
      });
      const result=await confirmed.json();
      if(!confirmed.ok)throw new Error(result.error||"Impossible d'enregistrer la preuve.");
      setMessage("Preuve envoyée. Elle attend la vérification du vendeur.");
    }catch(e){setMessage(e instanceof Error?e.message:"Une erreur est survenue.");}
    finally{setBusy(false);}
  }
  return <div className="proof-uploader">
    <label className="image-upload-label">{busy?"Envoi en cours…":"Joindre la preuve de paiement"}
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={upload}/>
    </label>
    {message?<p className="muted" role="status">{message}</p>:null}
  </div>;
}
