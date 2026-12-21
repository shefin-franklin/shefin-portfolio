import { backend } from '@/lib/backend';
import { toSearchParams } from '@/lib/api-client';
import type { ProductFilters, ProductsResponse, ProductByIdResponse } from './types';

export async function getProducts(filters: ProductFilters): Promise<ProductsResponse> {
  return backend<ProductsResponse>(`/products?${toSearchParams(filters)}`);
}

export async function getProductById(id: number): Promise<ProductByIdResponse> {
  return backend<ProductByIdResponse>(`/products/${id}`);
}
