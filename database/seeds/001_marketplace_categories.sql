-- Initial marketplace categories (French UI).
INSERT INTO public.categories (name_fr, slug, sort_order, active) VALUES
('Vêtements','vetements',10,true),
('Chaussures','chaussures',20,true),
('Téléphones et accessoires','telephones-accessoires',30,true),
('Informatique','informatique',40,true),
('Électronique','electronique',50,true),
('Électroménager','electromenager',60,true),
('Beauté et cosmétiques','beaute-cosmetiques',70,true),
('Maison et décoration','maison-decoration',80,true),
('Alimentation','alimentation',90,true),
('Santé et bien-être','sante-bien-etre',100,true),
('Sports et loisirs','sports-loisirs',110,true),
('Fournitures scolaires et bureau','fournitures-scolaires-bureau',120,true),
('Bébé et enfants','bebe-enfants',130,true),
('Autres produits','autres',140,true)
ON CONFLICT (slug) DO NOTHING;
