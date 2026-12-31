const API_URL = process.env.EXPO_PUBLIC_API_URL;
export async function checkApiHealth() {
  if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL n'est pas configurée.");
  const response = await fetch(`${API_URL}/health`);
  if (!response.ok) throw new Error("Le service SYNORA Mart est indisponible.");
  return response.json() as Promise<{status:string;service:string;database:string;databaseName?:string|null}>;
}
