import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";
import { Link } from "expo-router";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
type Product = { id: string; title: string; price_gdes: string | number; store_name: string; city: string; image_url: string | null };

export default function StorefrontScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function load(search = "") {
    if (!API_URL) { setError("L'API SYNORA Mart n'est pas configurée."); setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch(`${API_URL}/catalog?q=${encodeURIComponent(search)}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Impossible de charger les produits.");
      setProducts(body.products ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Erreur de connexion."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}><Link href="/" style={styles.back}>← Accueil</Link><Text style={styles.brand}>SYNORA Mart</Text></View>
      <View style={styles.content}>
        <Text style={styles.title}>La boutique</Text>
        <TextInput style={styles.search} value={query} onChangeText={setQuery} placeholder="Rechercher un produit…" onSubmitEditing={() => load(query)} returnKeyType="search" />
        <Pressable style={styles.searchButton} onPress={() => load(query)}><Text style={styles.searchButtonText}>Rechercher</Text></Pressable>
        {loading ? <ActivityIndicator size="large" color="#0284c7" /> : error ? <Text style={styles.error}>{error}</Text> : products.length === 0 ? <Text style={styles.muted}>Aucun produit publié pour le moment.</Text> :
          <FlatList data={products} numColumns={2} keyExtractor={(item) => item.id} contentContainerStyle={styles.grid} columnWrapperStyle={styles.row}
            renderItem={({item}) => <Link href={`/boutique/${item.id}`} asChild><Pressable style={styles.card}>
              {item.image_url ? <Image source={{uri:item.image_url}} style={styles.image} /> : <View style={styles.placeholder}><Text style={styles.placeholderText}>SYNORA</Text></View>}
              <Text style={styles.productTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.price}>{Number(item.price_gdes).toLocaleString("fr-FR")} GDS</Text>
              <Text style={styles.store} numberOfLines={1}>{item.store_name} · {item.city}</Text>
            </Pressable></Link>}
          />
        }
      </View>
    </SafeAreaView>
  );
}
const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#f5fbff"},header:{paddingHorizontal:20,paddingVertical:14,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},back:{color:"#0284c7",fontWeight:"700"},brand:{fontSize:18,fontWeight:"800",color:"#0284c7"},
 content:{flex:1,paddingHorizontal:18},title:{fontSize:30,fontWeight:"800",color:"#102a43",marginVertical:16},search:{backgroundColor:"#fff",borderColor:"#d9e2ec",borderWidth:1,borderRadius:10,padding:13,fontSize:16},searchButton:{backgroundColor:"#0284c7",borderRadius:10,padding:13,alignItems:"center",marginTop:8,marginBottom:16},searchButtonText:{color:"#fff",fontWeight:"700"},
 grid:{paddingBottom:30},row:{gap:10,marginBottom:10},card:{flex:1,backgroundColor:"#fff",borderRadius:12,borderWidth:1,borderColor:"#d9e2ec",overflow:"hidden",paddingBottom:12},image:{width:"100%",aspectRatio:1,backgroundColor:"#e0f2fe"},placeholder:{width:"100%",aspectRatio:1,alignItems:"center",justifyContent:"center",backgroundColor:"#e0f2fe"},placeholderText:{color:"#0284c7",fontWeight:"800"},productTitle:{fontSize:14,fontWeight:"700",color:"#102a43",marginHorizontal:10,marginTop:10},price:{fontSize:14,fontWeight:"800",color:"#075985",marginHorizontal:10,marginTop:6},store:{fontSize:11,color:"#627d98",marginHorizontal:10,marginTop:5},muted:{color:"#627d98",marginTop:20},error:{color:"#b91c1c",marginTop:20}
});
