export default function HomePage() {
  return <main>
    <header style={{padding:"20px 6vw",borderBottom:"1px solid #d9e2ec",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <strong style={{color:"#0284c7",fontSize:22}}>SYNORA Mart</strong>
      <span style={{color:"#627d98",fontSize:14}}>La marketplace haïtienne</span>
    </header>
    <section style={{padding:"12vh 8vw",background:"#f5fbff",minHeight:"80vh"}}>
      <p style={{color:"#0284c7",fontWeight:700}}>ACHETER · VENDRE · GRANDIR</p>
      <h1 style={{maxWidth:720,fontSize:"clamp(2.5rem,6vw,4.5rem)",lineHeight:1.05,margin:"16px 0"}}>Le commerce haïtien, réuni au même endroit.</h1>
      <p style={{maxWidth:600,color:"#627d98",fontSize:18,lineHeight:1.7}}>Découvrez des boutiques, comparez les produits et échangez directement avec les vendeurs.</p>
      <p style={{color:"#627d98",marginTop:36}}>SYNORA Mart est en cours de développement.</p>
    </section>
  </main>;
}
