import { useCallback, useState } from "react";
import * as DocumentPicker from "expo-document-picker";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { apiRequest } from "@/src/lib/mobile-auth";

type Order = {
  id:string;order_number:string;status:string;subtotal_gdes:number|string;delivery_fee_gdes:number|string;
  total_gdes:number|string;created_at:string;store_name:string;payment_method:string|null;payment_status:string|null;
  delivery_report_status:string|null;customer_confirmed_at:string|null;
  items:{title:string;quantity:number;line_total_gdes:number|string}[];
};
export default function OrdersScreen(){
 const [orders,setOrders]=useState<Order[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [confirming,setConfirming]=useState("");const [uploading,setUploading]=useState("");const [uploadMessages,setUploadMessages]=useState<Record<string,string>>({});
 const load=useCallback(async()=>{setLoading(true);setError("");try{const response=await apiRequest("/mobile/orders");const body=await response.json();if(!response.ok)throw new Error(body.error||"Impossible de charger les commandes.");setOrders(body.orders||[]);}catch(e){setError(e instanceof Error?e.message:"Erreur de connexion.");}finally{setLoading(false);}},[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 async function confirmReceipt(orderId:string){setConfirming(orderId);setError("");try{const response=await apiRequest(`/mobile/orders/${orderId}/confirm-delivery`,{method:"POST"});const body=await response.json();if(!response.ok)throw new Error(body.error||"Impossible de confirmer la réception.");await load();}catch(e){setError(e instanceof Error?e.message:"Erreur de confirmation.");}finally{setConfirming("");}}
 async function uploadPaymentProof(orderId:string){
  setUploading(orderId);setUploadMessages(current=>({...current,[orderId]:""}));
  try{
   const picked=await DocumentPicker.getDocumentAsync({type:["image/jpeg","image/png","image/webp","application/pdf"],copyToCacheDirectory:true,multiple:false});
   if(picked.canceled||!picked.assets?.[0])return;
   const file=picked.assets[0];
   const contentType=file.mimeType||"";
   if(!["image/jpeg","image/png","image/webp","application/pdf"].includes(contentType)){
    throw new Error("Choisissez un JPG, PNG, WebP ou PDF de 5 Mo maximum.");
   }
   const local=await fetch(file.uri);const blob=await local.blob();
   if(blob.size<1||blob.size>5*1024*1024||(typeof file.size==="number"&&file.size!==blob.size)){
    throw new Error("Le fichier doit peser au maximum 5 Mo et sa taille doit être vérifiable.");
   }
   const fileSize=blob.size;
   const signedResponse=await apiRequest(`/orders/${orderId}/payment-proof/presign`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contentType,fileSize})});
   const signed=await signedResponse.json();
   if(!signedResponse.ok)throw new Error(signed.error||"Impossible de préparer le téléversement.");
   const put=await fetch(signed.uploadUrl,{method:"PUT",headers:signed.requiredHeaders,body:blob});
   if(!put.ok)throw new Error("Le téléversement a échoué.");
   const confirmed=await apiRequest(`/orders/${orderId}/payment-proof/confirm`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:signed.key,fileSize})});
   const result=await confirmed.json();
   if(!confirmed.ok)throw new Error(result.error||"Impossible d'enregistrer la preuve.");
   setUploadMessages(current=>({...current,[orderId]:"Preuve envoyée. Elle attend la vérification de la boutique."}));
   await load();
  }catch(e){setUploadMessages(current=>({...current,[orderId]:e instanceof Error?e.message:"Erreur lors de l'envoi de la preuve."}));}
  finally{setUploading("");}
 }
 return <SafeAreaView style={styles.safe}><View style={styles.header}><Link href="/compte" style={styles.link}>← Mon compte</Link><Text style={styles.brand}>SYNORA Mart</Text></View>
 <ScrollView contentContainerStyle={styles.content}><Text style={styles.title}>Mes commandes</Text>
 {loading?<ActivityIndicator size="large" color="#0284c7"/>:error?<Text style={styles.error}>{error}</Text>:orders.length===0?<Text style={styles.muted}>Vous n'avez pas encore de commande.</Text>:orders.map(order=><View key={order.id} style={styles.card}>
  <Text style={styles.orderNumber}>{order.order_number}</Text><Text style={styles.store}>{order.store_name}</Text><Text style={styles.status}>Commande : {order.status}</Text>
  {order.items.map((item,index)=><Text key={index} style={styles.item}>{item.title} × {item.quantity} — {Number(item.line_total_gdes).toLocaleString("fr-FR")} GDS</Text>)}
  <View style={styles.totalRow}><Text style={styles.muted}>Sous-total</Text><Text style={styles.value}>{Number(order.subtotal_gdes).toLocaleString("fr-FR")} GDS</Text></View>
  <View style={styles.totalRow}><Text style={styles.muted}>Livraison</Text><Text style={styles.value}>{Number(order.delivery_fee_gdes).toLocaleString("fr-FR")} GDS</Text></View>
  <View style={styles.totalRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>{Number(order.total_gdes).toLocaleString("fr-FR")} GDS</Text></View>
  <Text style={styles.muted}>Paiement : {order.payment_method||"—"} · {order.payment_status||"en attente"}</Text>
  {["moncash","natcash"].includes(order.payment_method||"")&&["pending","rejected"].includes(order.payment_status||"")?<Pressable style={styles.confirmButton} disabled={uploading===order.id} onPress={()=>uploadPaymentProof(order.id)}><Text style={styles.confirmText}>{uploading===order.id?"Envoi de la preuve…":"Joindre la preuve de paiement"}</Text></Pressable>:null}
  {order.payment_status==="proof_submitted"?<Text style={styles.muted}>Preuve envoyée : en attente de vérification.</Text>:null}
  {uploadMessages[order.id]?<Text style={uploadMessages[order.id].startsWith("Preuve envoyée")?styles.muted:styles.error}>{uploadMessages[order.id]}</Text>:null}
  <Text style={styles.muted}>Rapport livraison : {order.delivery_report_status||"en préparation"} · Réception : {order.customer_confirmed_at?"confirmée":"en attente"}</Text>
  {order.status==="shipped"&&order.delivery_report_status==="pending"&&!order.customer_confirmed_at?<Pressable style={styles.confirmButton} disabled={confirming===order.id} onPress={()=>confirmReceipt(order.id)}><Text style={styles.confirmText}>{confirming===order.id?"Confirmation…":"Confirmer la réception"}</Text></Pressable>:null}
 </View>)}
 </ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:"#f5fbff"},header:{padding:18,flexDirection:"row",justifyContent:"space-between"},brand:{fontSize:18,fontWeight:"800",color:"#0284c7"},link:{color:"#0284c7",fontWeight:"700"},content:{padding:18,paddingBottom:40},title:{fontSize:29,fontWeight:"800",color:"#102a43",marginBottom:18},card:{backgroundColor:"#fff",borderWidth:1,borderColor:"#d9e2ec",borderRadius:14,padding:16,marginBottom:14},orderNumber:{fontSize:18,fontWeight:"800",color:"#075985"},store:{fontWeight:"700",color:"#334e68",marginTop:5},status:{color:"#102a43",fontWeight:"700",marginVertical:10},item:{color:"#334e68",lineHeight:22,marginVertical:3},totalRow:{flexDirection:"row",justifyContent:"space-between",marginTop:8},muted:{color:"#627d98",lineHeight:21,marginTop:8},value:{color:"#334e68",fontWeight:"700"},totalLabel:{fontWeight:"800",color:"#102a43"},totalValue:{fontWeight:"800",color:"#075985"},error:{color:"#b91c1c",marginTop:20},confirmButton:{backgroundColor:"#0284c7",padding:12,borderRadius:9,alignItems:"center",marginTop:12},confirmText:{color:"#fff",fontWeight:"800"}});
