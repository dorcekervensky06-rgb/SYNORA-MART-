import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { Link, router, useFocusEffect } from "expo-router";
import { getMobileSession, MobileUser, signOut } from "@/src/lib/mobile-auth";

export default function AccountScreen() {
  const [user,setUser]=useState<MobileUser|null>(null); const [loading,setLoading]=useState(true);
  useFocusEffect(useCallback(()=>{let active=true;getMobileSession().then(u=>{if(active)setUser(u);}).catch(()=>{if(active)setUser(null);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]));
  async function logout(){await signOut();setUser(null);router.replace("/");}
  return <SafeAreaView style={styles.safe}><View style={styles.card}>
    <Link href="/" style={styles.brand}>SYNORA Mart</Link><Text style={styles.title}>Mon compte</Text>
    {loading?<ActivityIndicator color="#0284c7"/>:user?<><Text style={styles.name}>{user.name}</Text><Text style={styles.muted}>{user.email}</Text>
      <Link href="/boutique" style={styles.link}>Continuer mes achats</Link>
      <Link href="/panier" style={styles.link}>Mon panier</Link>
      <Link href="/commandes" style={styles.link}>Mes commandes</Link>
      <Pressable style={styles.secondary} onPress={logout}><Text style={styles.secondaryText}>Se déconnecter</Text></Pressable>
    </>:<><Text style={styles.muted}>Connectez-vous pour gérer votre panier et vos commandes.</Text><Link href="/connexion" style={styles.link}>Se connecter</Link><Link href="/inscription" style={styles.link}>Créer un compte</Link></>}
  </View></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:"#f5fbff",justifyContent:"center",padding:22},card:{backgroundColor:"#fff",borderRadius:20,padding:24,borderWidth:1,borderColor:"#d9e2ec"},brand:{fontSize:22,fontWeight:"800",color:"#0284c7",marginBottom:28},title:{fontSize:30,fontWeight:"800",color:"#102a43",marginBottom:22},name:{fontSize:20,fontWeight:"800",color:"#102a43"},muted:{color:"#627d98",lineHeight:23,marginBottom:16},link:{color:"#0284c7",fontWeight:"800",marginVertical:10},secondary:{backgroundColor:"#e0f2fe",padding:14,borderRadius:10,marginTop:18,alignItems:"center"},secondaryText:{color:"#075985",fontWeight:"800"}});
