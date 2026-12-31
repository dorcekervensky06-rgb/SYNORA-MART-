import { useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";
import { Link, router } from "expo-router";
import { signIn } from "@/src/lib/mobile-auth";

export default function SignInScreen() {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function submit(){setBusy(true);setError("");try{await signIn(email,password);router.replace("/compte");}catch(e){setError(e instanceof Error?e.message:"Connexion impossible.");}finally{setBusy(false);}}
  return <SafeAreaView style={styles.safe}><View style={styles.card}>
    <Link href="/" style={styles.brand}>SYNORA Mart</Link><Text style={styles.title}>Connexion</Text>
    <TextInput style={styles.input} placeholder="Adresse e-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <TextInput style={styles.input} placeholder="Mot de passe" secureTextEntry value={password} onChangeText={setPassword}/>
    {error?<Text style={styles.error}>{error}</Text>:null}
    <Pressable style={styles.button} disabled={busy||!email||!password} onPress={submit}>{busy?<ActivityIndicator color="#fff"/>:<Text style={styles.buttonText}>Se connecter</Text>}</Pressable>
    <Text style={styles.note}>Vous n'avez pas de compte ? <Link href="/inscription" style={styles.link}>Créer un compte</Link></Text>
  </View></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:"#f5fbff",justifyContent:"center",padding:22},card:{backgroundColor:"#fff",borderRadius:20,padding:24,borderWidth:1,borderColor:"#d9e2ec"},brand:{fontSize:22,fontWeight:"800",color:"#0284c7",marginBottom:28},title:{fontSize:30,fontWeight:"800",color:"#102a43",marginBottom:22},input:{borderWidth:1,borderColor:"#d9e2ec",borderRadius:10,padding:14,marginBottom:14,fontSize:16},button:{backgroundColor:"#0284c7",padding:15,borderRadius:10,alignItems:"center",marginTop:6},buttonText:{color:"#fff",fontWeight:"800"},note:{marginTop:20,color:"#627d98"},link:{color:"#0284c7",fontWeight:"800"},error:{color:"#b91c1c",marginBottom:12}});
