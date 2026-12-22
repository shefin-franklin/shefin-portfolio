import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { getProductById } from '@/features/products/api/data';
import ProductForm from '@/features/products/components/product-form';

export const metadata = { title: 'Product' };

type PageProps = { params: Promise<{ productId: string }> };

async function loadProduct(productId: string) {
  if (productId === 'new') return null;
  const id = Number(productId);
  if (!/^[1-9]\d*$/.test(productId) || !Number.isSafeInteger(id)) notFound();

  // Load the current workspace's record once. Only a missing record should render a 404.
  const result = await getProductById(id);
  if (!result.success) notFound();
  return result.product;
}

export default async function Page({ params }: PageProps) {
  const { productId } = await params;
  const product = await loadProduct(productId);
  return (
    <PageContainer>
      <ProductForm
        key={productId}
        initialData={product}
        pageTitle={product ? 'Edit Product' : 'Create New Product'}
      />
    </PageContainer>
  );
}
