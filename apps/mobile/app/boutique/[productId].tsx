import { useEffect, useState } from "react";
import { ActivityIndicator, Image, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useLocalSearchParams } from "expo-router";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
type ProductData = { product: { title: string; description: string | null; price_gdes: number | string; store_name: string; city: string; category_name: string | null }; images: { id:string; url:string|null }[]; variants: { id:string; color:string|null; size:string|null; sku:string|null; stock_quantity:number }[] };

export default function ProductScreen() {
  const { productId } = useLocalSearchParams<{productId:string}>();
  const [data,setData] = useState<ProductData|null>(null);
  const [error,setError] = useState("");
  useEffect(() => {
    if (!API_URL || !productId) return;
    fetch(`${API_URL}/catalog/${productId}`).then(async response => {
      const body=await response.json();
      if(!response.ok) throw new Error(body.error || "Produit indisponible.");
      setData(body);
    }).catch(e=>setError(e instanceof Error?e.message:"Erreur de connexion."));
  },[productId]);
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView>
        <View style={styles.header}><Link href="/boutique" style={styles.back}>← Boutique</Link><Text style={styles.brand}>SYNORA Mart</Text></View>
        {!data && !error ? <ActivityIndicator size="large" color="#0284c7" style={{marginTop:40}}/> : error ? <Text style={styles.error}>{error}</Text> : data ? <View style={styles.content}>
          {data.images.map(image=>image.url?<Image key={image.id} source={{uri:image.url}} style={styles.image}/>:null)}
          <Text style={styles.category}>{data.product.category_name || "Produit"}</Text>
          <Text style={styles.title}>{data.product.title}</Text>
          <Text style={styles.price}>{Number(data.product.price_gdes).toLocaleString("fr-FR")} GDS</Text>
          <Text style={styles.store}>{data.product.store_name} · {data.product.city}</Text>
          <Text style={styles.description}>{data.product.description || "Aucune description disponible."}</Text>
          <Text style={styles.subtitle}>Disponibilité</Text>
          {data.variants.map(v=><Text key={v.id} style={styles.variant}>{[v.color,v.size,v.sku].filter(Boolean).join(" · ")||"Standard"} — {v.stock_quantity} en stock</Text>)}
          <Text style={styles.notice}>Connectez-vous à votre compte pour ajouter ce produit au panier et passer commande.</Text>
        </View>:null}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:"#f5fbff"},header:{padding:20,flexDirection:"row",justifyContent:"space-between"},back:{color:"#0284c7",fontWeight:"700"},brand:{fontSize:18,fontWeight:"800",color:"#0284c7"},content:{padding:20},image:{width:"100%",aspectRatio:1,borderRadius:14,marginBottom:10,backgroundColor:"#e0f2fe"},category:{color:"#0284c7",fontWeight:"700",marginTop:10},title:{fontSize:30,fontWeight:"800",color:"#102a43",marginTop:8},price:{fontSize:24,fontWeight:"800",color:"#075985",marginTop:12},store:{color:"#627d98",marginTop:8},description:{fontSize:16,lineHeight:24,color:"#334e68",marginTop:22},subtitle:{fontSize:18,fontWeight:"800",color:"#102a43",marginTop:26},variant:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:"#d9e2ec",color:"#334e68"},notice:{marginTop:20,padding:15,borderRadius:12,backgroundColor:"#e0f2fe",color:"#075985",lineHeight:22},error:{color:"#b91c1c",padding:20}});
