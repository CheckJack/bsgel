export type NailTryOnProduct = {
  id: string;
  slug?: string;
  name: string;
  image: string | null;
  images?: string[];
};

export function shadeThumb(product: NailTryOnProduct): string | null {
  return product.image || product.images?.[0] || null;
}
