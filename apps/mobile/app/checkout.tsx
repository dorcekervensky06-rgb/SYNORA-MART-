import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Link, router } from "expo-router";
import { apiRequest } from "@/src/lib/mobile-auth";

type CheckoutData = {
  items: { id:string; title:string; quantity:number; price_gdes:number|string; store_name:string }[];
  zones: { id:string; name:string; department:string; city:string; fee_gdes:number|string }[];
  commission_configured:boolean;
  subtotal_gdes:number;
  profile:{full_name:string|null;phone:string|null;city:string|null};
};
type CreatedOrder = { id:string; order_number:string };

export default function CheckoutScreen() {
  const [data,setData]=useState<CheckoutData|null>(null);
  const [loading,setLoading]=useState(true);
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState("");
  const [recipientName,setRecipientName]=useState("");
  const [phone,setPhone]=useState("");
  const [zoneId,setZoneId]=useState("");
  const [streetAddress,setStreetAddress]=useState("");
  const [instructions,setInstructions]=useState("");
  const [paymentMethod,setPaymentMethod]=useState("cash_on_delivery");
  const [created,setCreated]=useState<CreatedOrder[]|null>(null);
  const selectedZone = data?.zones.find(zone=>zone.id===zoneId);

  useEffect(()=>{
    let active=true;
    apiRequest("/mobile/checkout").then(async response=>{
      const body=await response.json();
      if(!response.ok)throw new Error(body.error||"Impossible de charger le paiement.");
      if(!active)return;
      setData(body);
      setRecipientName(body.profile?.full_name||"");
      setPhone(body.profile?.phone||"");
      const matching=body.zones?.find((z:{city:string})=>z.city===body.profile?.city);
      if(matching)setZoneId(matching.id);
    }).catch(e=>{if(active)setError(e instanceof Error?e.message:"Erreur de connexion.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);

  async function submit(){
    if(!recipientName.trim()||phone.trim().length<7||!zoneId||streetAddress.trim().length<5){
      setError("Complétez le nom, le téléphone, la zone et l'adresse complète.");return;
    }
    setSubmitting(true);setError("");
    try{
      const response=await apiRequest("/mobile/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({recipientName,phone,zoneId,streetAddress,instructions,paymentMethod})});
      const body=await response.json();
      if(!response.ok)throw new Error(body.error||"La commande n'a pas pu être créée.");
      setCreated(body.orders||[]);
    }catch(e){setError(e instanceof Error?e.message:"Erreur lors de la commande.");}
    finally{setSubmitting(false);}
  }

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}><Link href="/panier" style={styles.link}>← Panier</Link><Text style={styles.brand}>SYNORA Mart</Text></View>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Finaliser la commande</Text>
      {loading?<ActivityIndicator size="large" color="#0284c7"/>:created?<View style={styles.success}>
        <Text style={styles.successTitle}>Commande enregistrée</Text>
        <Text style={styles.muted}>Votre commande est en attente de traitement. Le paiement reste à confirmer selon le mode choisi.</Text>
        {created.map(order=><Text key={order.id} style={styles.orderNumber}>{order.order_number}</Text>)}
        <Pressable style={styles.primary} onPress={()=>router.replace("/boutique")}><Text style={styles.primaryText}>Continuer mes achats</Text></Pressable>
      </View>:error&&!data?<Text style={styles.error}>{error}</Text>:data?<>
        {data.items.length===0?<Text style={styles.muted}>Votre panier est vide. <Link href="/boutique">Retourner à la boutique</Link></Text>:<>
          <View style={styles.panel}>
            <Text style={styles.sectionTitle}>Résumé du panier</Text>
            {data.items.map(item=><View key={item.id} style={styles.itemRow}><Text style={styles.itemName}>{item.title} × {item.quantity}</Text><Text style={styles.itemPrice}>{(Number(item.price_gdes)*item.quantity).toLocaleString("fr-FR")} GDS</Text></View>)}
            <View style={styles.totalRow}><Text style={styles.totalLabel}>Sous-total</Text><Text style={styles.totalValue}>{Number(data.subtotal_gdes).toLocaleString("fr-FR")} GDS</Text></View>
            <View style={styles.totalRow}><Text style={styles.totalLabel}>Frais de livraison</Text><Text style={styles.totalValue}>{selectedZone?Number(selectedZone.fee_gdes).toLocaleString("fr-FR")+" GDS":"À calculer"}</Text></View>
            <View style={styles.totalRow}><Text style={styles.totalLabel}>Total estimé</Text><Text style={styles.totalValue}>{(Number(data.subtotal_gdes)+(selectedZone?Number(selectedZone.fee_gdes):0)).toLocaleString("fr-FR")} GDS</Text></View>
          </View>
          {!data.commission_configured||data.zones.length===0?<Text style={styles.error}>Le paiement est temporairement désactivé : l'administration doit configurer le taux de commission et au moins une zone de livraison.</Text>:<>
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Adresse de livraison</Text>
              <Text style={styles.label}>Nom du destinataire</Text><TextInput style={styles.input} value={recipientName} onChangeText={setRecipientName} maxLength={120}/>
              <Text style={styles.label}>Téléphone</Text><TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={40}/>
              <Text style={styles.label}>Zone de livraison</Text>
              {data.zones.map(zone=><Pressable key={zone.id} onPress={()=>setZoneId(zone.id)} style={[styles.choice,zoneId===zone.id&&styles.selected]}>
                <Text style={styles.choiceText}>{zone.name} — {zone.city}, {zone.department} · {Number(zone.fee_gdes).toLocaleString("fr-FR")} GDS</Text>
              </Pressable>)}
              <Text style={styles.label}>Adresse complète</Text><TextInput style={styles.input} value={streetAddress} onChangeText={setStreetAddress} placeholder="Rue, numéro, quartier, repère…" maxLength={300}/>
              <Text style={styles.label}>Instructions (facultatif)</Text><TextInput style={[styles.input,styles.multiline]} value={instructions} onChangeText={setInstructions} multiline maxLength={500}/>
            </View>
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Mode de paiement</Text>
              {[["cash_on_delivery","Paiement à la livraison"],["moncash","MonCash — preuve de transfert requise"],["natcash","NatCash — preuve de transfert requise"]].map(([value,label])=><Pressable key={value} onPress={()=>setPaymentMethod(value)} style={[styles.choice,paymentMethod===value&&styles.selected]}>
                <Text style={styles.choiceText}>{paymentMethod===value?"● ":"○ "}{label}</Text>
              </Pressable>)}
              <Text style={styles.note}>Pour un panier contenant plusieurs boutiques, SYNORA Mart crée une commande distincte par boutique. Les frais de livraison de la zone ne sont facturés qu'une seule fois pour l'ensemble du panier.</Text>
            </View>
            {error?<Text style={styles.error}>{error}</Text>:null}
            <Pressable style={[styles.primary,submitting&&styles.disabled]} disabled={submitting} onPress={submit}><Text style={styles.primaryText}>{submitting?"Enregistrement…":"Confirmer la commande"}</Text></Pressable>
          </>}
        </>}
      </>:null}
    </ScrollView>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#f5fbff"},header:{padding:18,flexDirection:"row",justifyContent:"space-between"},brand:{fontSize:18,fontWeight:"800",color:"#0284c7"},link:{color:"#0284c7",fontWeight:"700"},
 content:{padding:18,paddingBottom:40},title:{fontSize:29,fontWeight:"800",color:"#102a43",marginBottom:18},panel:{backgroundColor:"#fff",borderWidth:1,borderColor:"#d9e2ec",borderRadius:14,padding:16,marginBottom:14},sectionTitle:{fontSize:18,fontWeight:"800",color:"#102a43",marginBottom:12},itemRow:{flexDirection:"row",justifyContent:"space-between",gap:10,marginVertical:6},itemName:{flex:1,color:"#334e68"},itemPrice:{fontWeight:"700",color:"#334e68"},totalRow:{borderTopWidth:1,borderTopColor:"#d9e2ec",paddingTop:12,marginTop:10,flexDirection:"row",justifyContent:"space-between"},totalLabel:{fontWeight:"800",color:"#102a43"},totalValue:{fontWeight:"800",color:"#075985"},
 label:{fontWeight:"700",color:"#334e68",marginTop:12,marginBottom:6},input:{backgroundColor:"#fff",borderWidth:1,borderColor:"#cbd5e1",borderRadius:9,padding:12,color:"#102a43"},multiline:{minHeight:80,textAlignVertical:"top"},choice:{padding:12,borderWidth:1,borderColor:"#d9e2ec",borderRadius:9,marginTop:8,backgroundColor:"#fff"},selected:{borderColor:"#0284c7",backgroundColor:"#e0f2fe"},choiceText:{color:"#334e68",lineHeight:21},note:{color:"#627d98",fontSize:12,lineHeight:19,marginTop:12},muted:{color:"#627d98",lineHeight:22,marginTop:8},error:{color:"#b91c1c",lineHeight:21,marginVertical:12},primary:{backgroundColor:"#0284c7",padding:15,borderRadius:10,alignItems:"center",marginTop:8},primaryText:{color:"#fff",fontWeight:"800",fontSize:16},disabled:{opacity:.6},success:{backgroundColor:"#fff",borderRadius:14,padding:18},successTitle:{fontSize:22,fontWeight:"800",color:"#075985"},orderNumber:{fontWeight:"800",fontSize:17,color:"#102a43",marginTop:10}
});
