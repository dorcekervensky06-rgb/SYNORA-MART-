import { SafeAreaView, StyleSheet, Text, View, Pressable } from "react-native";
import { Link } from "expo-router";

export default function HomeScreen() {
  return <SafeAreaView style={styles.safe}><View style={styles.container}>
    <Text style={styles.brand}>SYNORA Mart</Text>
    <Text style={styles.eyebrow}>ACHETER · VENDRE · GRANDIR</Text>
    <Text style={styles.title}>Le commerce haïtien, réuni au même endroit.</Text>
    <Text style={styles.description}>Découvrez des boutiques, comparez les produits et échangez directement avec les vendeurs.</Text>
    <Link href="/boutique" asChild><Pressable style={styles.primary}><Text style={styles.primaryText}>Découvrir la boutique</Text></Pressable></Link>
    <View style={styles.links}><Link href="/connexion" style={styles.link}>Se connecter</Link><Link href="/inscription" style={styles.link}>Créer un compte</Link><Link href="/compte" style={styles.link}>Mon compte</Link><Link href="/panier" style={styles.link}>Mon panier</Link></View>
    <View style={styles.notice}><Text style={styles.noticeText}>Les commandes et paiements seront activés après les tests de sécurité et de livraison.</Text></View>
  </View></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#f5fbff"},container:{flex:1,justifyContent:"center",padding:28},
  brand:{color:"#0284c7",fontSize:25,fontWeight:"800",marginBottom:52},
  eyebrow:{color:"#0284c7",fontSize:12,fontWeight:"800",letterSpacing:1.2,marginBottom:14},
  title:{color:"#102a43",fontSize:38,lineHeight:44,fontWeight:"800"},
  description:{color:"#627d98",fontSize:16,lineHeight:25,marginTop:18},
  primary:{marginTop:28,padding:15,backgroundColor:"#0284c7",borderRadius:12,alignItems:"center"},
  primaryText:{color:"#fff",fontWeight:"800",fontSize:16},\n  links:{flexDirection:"row",flexWrap:"wrap",gap:18,marginTop:20},link:{color:"#0284c7",fontWeight:"700"},
  notice:{marginTop:24,padding:16,borderRadius:14,backgroundColor:"#e0f2fe"},
  noticeText:{color:"#075985",fontWeight:"600",lineHeight:22}
});
