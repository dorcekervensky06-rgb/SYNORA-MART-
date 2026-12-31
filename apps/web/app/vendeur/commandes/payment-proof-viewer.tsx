"use client";

import { useState } from "react";

export default function PaymentProofViewer({ orderId }: { orderId:string }) {
  const [busy,setBusy]=useState(false);
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");
  async function view(){
    setBusy(true);setError("");
    try{
      const response=await fetch(`/api/orders/${orderId}/payment-proof/view`);
      const body=await response.json();
      if(!response.ok)throw new Error(body.error||"Preuve indisponible.");
      setUrl(body.url);
      window.open(body.url,"_blank","noopener,noreferrer");
    }catch(e){setError(e instanceof Error?e.message:"Erreur.");}
    finally{setBusy(false);}
  }
  return <div><button type="button" className="secondary-button" onClick={view} disabled={busy}>{busy?"Chargement…":"Consulter la preuve"}</button>{url?<p><a href={url} target="_blank" rel="noreferrer">Ouvrir la preuve</a></p>:null}{error?<p className="form-error">{error}</p>:null}</div>;
}
