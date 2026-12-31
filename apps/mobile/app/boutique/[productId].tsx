import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useLocalSearchParams, router } from "expo-router";
import { apiRequest } from "@/src/lib/mobile-auth";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
type ProductData = { product: { title: string; description: string | null; price_gdes: number | string; store_name: string; city: string; category_name: string | null }; images: { id:string; url:string|null }[]; variants: { id:string; color:string|null; size:string|null; sku:string|null; stock_quantity:number }[] };

export default function ProductScreen() {
  const { productId } = useLocalSearchParams<{productId:string}>();
  const [data,setData] = useState<ProductData|null>(null);
  const [error,setError] = useState("");
  const [selected,setSelected]=useState("");
  const [quantity,setQuantity]=useState(1);
  const [busy,setBusy]=useState(false);
  useEffect(() => {
    if (!API_URL || !productId) return;
    fetch(`${API_URL}/catalog/${productId}`).then(async response => {
      const body=await response.json();
      if(!response.ok) throw new Error(body.error || "Produit indisponible.");
      setData(body);
      const available=body.variants?.find((v:{stock_quantity:number})=>v.stock_quantity>0);
      if(available)setSelected(available.id);
    }).catch(e=>setError(e instanceof Error?e.message:"Erreur de connexion."));
  },[productId]);
  async function addToCart(){
    if(!selected){setError("Choisissez une variante disponible.");return;}
    setBusy(true);setError("");
    try{
      const response=await apiRequest("/mobile/cart",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId,variantId:selected,quantity})});
      const body=await response.json();
      if(!response.ok)throw new Error(body.error||"Impossible d'ajouter au panier.");
      router.push("/panier");
    }catch(e){setError(e instanceof Error?e.message:"Erreur.");}
    finally{setBusy(false);}
  }
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView>
        <View style={styles.header}><Link href="/boutique" style={styles.back}>← Boutique</Link><Link href="/panier" style={styles.back}>Mon panier</Link></View>
        {!data && !error ? <ActivityIndicator size="large" color="#0284c7" style={{marginTop:40}}/> : error&&!data ? <Text style={styles.error}>{error}</Text> : data ? <View style={styles.content}>
          {data.images.map(image=>image.url?<Image key={image.id} source={{uri:image.url}} style={styles.image}/>:null)}
          <Text style={styles.category}>{data.product.category_name || "Produit"}</Text>
          <Text style={styles.title}>{data.product.title}</Text>
          <Text style={styles.price}>{Number(data.product.price_gdes).toLocaleString("fr-FR")} GDS</Text>
          <Text style={styles.store}>{data.product.store_name} · {data.product.city}</Text>
          <Text style={styles.description}>{data.product.description || "Aucune description disponible."}</Text>
          <Text style={styles.subtitle}>Choisir une variante</Text>
          {data.variants.map(v=><Pressable key={v.id} disabled={v.stock_quantity<1} onPress={()=>setSelected(v.id)} style={[styles.variant,selected===v.id&&styles.selected,v.stock_quantity<1&&styles.disabled]}>
            <Text style={styles.variantText}>{[v.color,v.size,v.sku].filter(Boolean).join(" · ")||"Standard"} — {v.stock_quantity} en stock</Text>
          </Pressable>)}
          <View style={styles.quantityRow}><Text style={styles.subtitle}>Quantité</Text><Pressable style={styles.qtyButton} onPress={()=>setQuantity(Math.max(1,quantity-1))}><Text style={styles.qtyText}>−</Text></Pressable><Text style={styles.qtyValue}>{quantity}</Text><Pressable style={styles.qtyButton} onPress={()=>setQuantity(Math.min(50,quantity+1))}><Text style={styles.qtyText}>+</Text></Pressable></View>
          {error?<Text style={styles.error}>{error}</Text>:null}
          <Pressable style={styles.addButton} disabled={busy||!selected} onPress={addToCart}><Text style={styles.addText}>{busy?"Ajout…":"Ajouter au panier"}</Text></Pressable>
        </View>:null}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:"#f5fbff"},header:{padding:20,flexDirection:"row",justifyContent:"space-between"},back:{color:"#0284c7",fontWeight:"700"},content:{padding:20},image:{width:"100%",aspectRatio:1,borderRadius:14,marginBottom:10,backgroundColor:"#e0f2fe"},category:{color:"#0284c7",fontWeight:"700",marginTop:10},title:{fontSize:30,fontWeight:"800",color:"#102a43",marginTop:8},price:{fontSize:24,fontWeight:"800",color:"#075985",marginTop:12},store:{color:"#627d98",marginTop:8},description:{fontSize:16,lineHeight:24,color:"#334e68",marginTop:22},subtitle:{fontSize:18,fontWeight:"800",color:"#102a43",marginTop:18},variant:{padding:13,borderWidth:1,borderColor:"#d9e2ec",borderRadius:10,marginTop:8,backgroundColor:"#fff"},selected:{borderColor:"#0284c7",backgroundColor:"#e0f2fe"},disabled:{opacity:.45},variantText:{color:"#334e68"},quantityRow:{flexDirection:"row",alignItems:"center",gap:14,marginTop:12},qtyButton:{width:36,height:36,backgroundColor:"#e0f2fe",borderRadius:8,alignItems:"center",justifyContent:"center"},qtyText:{fontSize:22,color:"#075985",fontWeight:"800"},qtyValue:{fontWeight:"800"},addButton:{marginTop:22,backgroundColor:"#0284c7",padding:15,borderRadius:10,alignItems:"center"},addText:{color:"#fff",fontWeight:"800"},error:{color:"#b91c1c",marginTop:14}});
