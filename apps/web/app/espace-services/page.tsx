import Link from "next/link";
import FeatureWorkspace from "./feature-workspace";
export const dynamic="force-dynamic";
export default function ServicesPage(){return <main className="auth-shell"><section className="auth-card seller-catalog"><header className="feature-top"><Link className="brand" href="/">SYNORA Mart</Link><Link href="/account">Mon compte</Link></header><FeatureWorkspace/></section></main>}
