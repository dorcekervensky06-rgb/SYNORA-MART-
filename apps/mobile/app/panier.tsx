import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { apiRequest } from "@/src/lib/mobile-auth";

type CartItem={id:string;title:string;price_gdes:number|string;quantity:number;stock_quantity:number;color:string|null;size:string|null;store_name:string};
export default function CartScreen(){
 const [items,setItems]=useState<CartItem[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 const load=useCallback(async()=>{setLoading(true);setError("");try{const r=await apiRequest("/mobile/cart");const b=await r.json();if(!r.ok)throw new Error(b.error||"Connexion requise.");setItems(b.items||[]);}catch(e){setError(e instanceof Error?e.message:"Erreur de chargement.");}finally{setLoading(false);}},[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 async function remove(itemId:string){const r=await apiRequest("/mobile/cart",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({itemId})});if(r.ok)await load();else setError("Impossible de retirer cet article.");}
 async function update(itemId:string,quantity:number){const r=await apiRequest("/mobile/cart",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({itemId,quantity})});if(r.ok)await load();else setError("Stock insuffisant ou quantité invalide.");}
 const total=items.reduce((s,i)=>s+Number(i.price_gdes)*i.quantity,0);
 return <SafeAreaView style={styles.safe}><View style={styles.header}><Link href="/boutique" style={styles.link}>← Boutique</Link><Text style={styles.brand}>SYNORA Mart</Text></View>
 <ScrollView contentContainerStyle={styles.content}><Text style={styles.title}>Mon panier</Text>
 {loading?<ActivityIndicator size="large" color="#0284c7"/>:error?<Text style={styles.error}>{error}</Text>:items.length===0?<Text style={styles.muted}>Votre panier est vide.</Text>:items.map(i=><View key={i.id} style={styles.item}>
 <Text style={styles.itemTitle}>{i.title}</Text><Text style={styles.muted}>{i.store_name} · {[i.color,i.size].filter(Boolean).join(" · ")||"Standard"}</Text>
 <Text style={styles.price}>{Number(i.price_gdes).toLocaleString("fr-FR")} GDS</Text>
 <View style={styles.row}><Pressable style={styles.small} onPress={()=>update(i.id,Math.max(1,i.quantity-1))}><Text style={styles.smallText}>−</Text></Pressable><Text style={styles.quantity}>{i.quantity}</Text><Pressable style={styles.small} onPress={()=>update(i.id,Math.min(50,i.quantity+1))}><Text style={styles.smallText}>+</Text></Pressable><Pressable onPress={()=>remove(i.id)}><Text style={styles.remove}>Retirer</Text></Pressable></View>
 </View>)}
 {items.length>0?<View style={styles.total}><Text style={styles.totalText}>Total provisoire</Text><Text style={styles.totalPrice}>{total.toLocaleString("fr-FR")} GDS</Text><Text style={styles.muted}>Les frais de livraison seront ajoutés à l'étape suivante. Pour plusieurs boutiques, une commande distincte est créée par boutique.</Text><Link href="/checkout" asChild><Pressable style={styles.checkout}><Text style={styles.checkoutText}>Passer à la commande</Text></Pressable></Link></View>:null}
 </ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:"#f5fbff"},header:{padding:18,flexDirection:"row",justifyContent:"space-between"},brand:{fontSize:18,fontWeight:"800",color:"#0284c7"},link:{color:"#0284c7",fontWeight:"700"},content:{padding:20},title:{fontSize:30,fontWeight:"800",color:"#102a43",marginBottom:18},item:{backgroundColor:"#fff",padding:16,borderRadius:12,borderWidth:1,borderColor:"#d9e2ec",marginBottom:12},itemTitle:{fontSize:17,fontWeight:"800",color:"#102a43"},muted:{color:"#627d98",lineHeight:22,marginTop:5},price:{color:"#075985",fontWeight:"800",marginTop:10},row:{flexDirection:"row",alignItems:"center",gap:12,marginTop:14},small:{backgroundColor:"#e0f2fe",width:34,height:34,borderRadius:8,alignItems:"center",justifyContent:"center"},smallText:{fontSize:20,color:"#075985",fontWeight:"800"},quantity:{fontWeight:"800",color:"#102a43"},remove:{color:"#b91c1c",fontWeight:"700",marginLeft:"auto"},total:{padding:18,backgroundColor:"#fff",borderRadius:12,marginTop:12},totalText:{fontWeight:"700",color:"#102a43"},totalPrice:{fontSize:25,fontWeight:"800",color:"#075985",marginTop:8},checkout:{backgroundColor:"#0284c7",padding:14,borderRadius:10,alignItems:"center",marginTop:16},checkoutText:{color:"#fff",fontWeight:"800"},error:{color:"#b91c1c",marginVertical:20}});
