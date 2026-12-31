import { SafeAreaView, StyleSheet, Text, View } from "react-native";
export default function HomeScreen() {
  return <SafeAreaView style={styles.safe}><View style={styles.container}>
    <Text style={styles.brand}>SYNORA Mart</Text>
    <Text style={styles.eyebrow}>ACHETER · VENDRE · GRANDIR</Text>
    <Text style={styles.title}>Le commerce haïtien, réuni au même endroit.</Text>
    <Text style={styles.description}>Découvrez des boutiques, comparez les produits et échangez directement avec les vendeurs.</Text>
    <View style={styles.notice}><Text style={styles.noticeText}>Application en cours de développement.</Text></View>
  </View></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#f5fbff"},container:{flex:1,justifyContent:"center",padding:28},
  brand:{color:"#0284c7",fontSize:25,fontWeight:"800",marginBottom:52},
  eyebrow:{color:"#0284c7",fontSize:12,fontWeight:"800",letterSpacing:1.2,marginBottom:14},
  title:{color:"#102a43",fontSize:38,lineHeight:44,fontWeight:"800"},
  description:{color:"#627d98",fontSize:16,lineHeight:25,marginTop:18},
  notice:{marginTop:34,padding:16,borderRadius:14,backgroundColor:"#e0f2fe"},
  noticeText:{color:"#075985",fontWeight:"600"}
});
