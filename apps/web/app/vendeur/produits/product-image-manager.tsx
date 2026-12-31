"use client";

import { useState } from "react";

type ImageItem = { id: string; url: string; alt: string | null };

export default function ProductImageManager({ productId, initialImages }: { productId: string; initialImages: ImageItem[] }) {
  const [images, setImages] = useState(initialImages);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function uploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    if (images.length + files.length > 3) {
      setMessage("Trois images maximum par produit.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
          throw new Error("Choisissez des images JPG, PNG ou WebP de 5 Mo maximum.");
        }
        const presignResponse = await fetch(`/api/seller/products/${productId}/images/presign`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType: file.type, fileName: file.name }),
        });
        const presign = await presignResponse.json();
        if (!presignResponse.ok) throw new Error(presign.error || "Impossible de préparer l'image.");
        const putResponse = await fetch(presign.uploadUrl, {
          method: "PUT", headers: presign.requiredHeaders, body: file,
        });
        if (!putResponse.ok) throw new Error("Le téléversement de l'image a échoué.");
        const confirmResponse = await fetch(`/api/seller/products/${productId}/images/confirm`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: presign.key, altText: file.name }),
        });
        const confirmed = await confirmResponse.json();
        if (!confirmResponse.ok) throw new Error(confirmed.error || "Impossible d'enregistrer l'image.");
        setImages((current) => [...current, {
          id: confirmed.image.id,
          url: presign.publicUrl,
          alt: confirmed.image.alt_text,
        }]);
      }
      setMessage("Images ajoutées.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="product-images">
      <div className="product-image-grid">
        {images.map((item) => <img key={item.id} src={item.url} alt={item.alt || "Image du produit"} />)}
      </div>
      {images.length < 3 ? (
        <label className="image-upload-label">
          {busy ? "Téléversement…" : "Ajouter des photos"}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={uploadFiles} />
        </label>
      ) : <p className="muted">Limite de trois images atteinte.</p>}
      {message ? <p className="muted" role="status">{message}</p> : null}
    </div>
  );
}
