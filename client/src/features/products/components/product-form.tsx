'use client';
import { thumbnail } from '@/lib/thumbnail';

import { Button } from '@/components/ui/button';
import { LoadingButton } from '@/components/ui/loading-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';
import { categoryOptions, productCategory } from '#shared/product-categories';
import { productSchema, type ProductFormValues } from '@/features/products/schemas/product';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { productMutations, productQueries } from '../api/queries';
import type { Product } from '../api/types';

export default function ProductForm({
  initialData,
  pageTitle
}: {
  initialData: Product | null;
  pageTitle: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEdit = !!initialData;
  const category = initialData?.category ?? '';
  const option = productCategory(category);
  const categories =
    category && !option
      ? [...categoryOptions, { value: category, label: category }]
      : categoryOptions;

  const createMutation = useMutation({
    ...productMutations.create(),
    onSuccess: () => {
      toast.success('Product created');
      router.push('/admin/product');
    },
    onError: () => {
      toast.error("Couldn't create product. Try again.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: productQueries.all() })
  });

  const updateMutation = useMutation({
    ...productMutations.update(),
    onSuccess: () => {
      toast.success('Product updated');
      router.push('/admin/product');
    },
    onError: () => {
      toast.error("Couldn't update product. Try again.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: productQueries.all() })
  });

  const form = useAppForm({
    defaultValues: {
      image: undefined,
      name: initialData?.name ?? '',
      category: option?.value ?? category,
      price: initialData?.price,
      description: initialData?.description ?? ''
    } as ProductFormValues,
    validators: {
      onSubmit: productSchema
    },
    onSubmit: async ({ value }) => {
      let photo_url;
      if (value.image?.[0]) {
        try {
          photo_url = await thumbnail(value.image[0]);
        } catch {
          toast.error('Unable to read that image.');
          return;
        }
      }
      const input = productSchema.parse(value);
      const payload = {
        photo_url,
        name: input.name,
        category: input.category,
        price: input.price,
        description: input.description
      };

      if (isEdit) {
        updateMutation.mutate({ id: initialData.id, values: payload });
      } else {
        createMutation.mutate(payload);
      }
    }
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Card className='mx-auto w-full max-w-3xl'>
      <CardHeader>
        <CardTitle className='text-left text-2xl font-bold'>{pageTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className='space-y-8'
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
        >
          <FieldGroup>
            <form.AppField
              name='image'
              children={(field) => (
                <field.FileUploadField
                  label='Product Image'
                  description='Upload a product image'
                  maxSize={5 * 1024 * 1024}
                  maxFiles={1}
                />
              )}
            />

            <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
              <form.AppField
                name='name'
                children={(field) => (
                  <field.TextField label='Product Name' required placeholder='Enter product name' />
                )}
              />

              <form.AppField
                name='category'
                children={(field) => (
                  <field.SelectField
                    label='Category'
                    required
                    options={categories}
                    placeholder='Select category'
                  />
                )}
              />

              <form.AppField
                name='price'
                children={(field) => (
                  <field.TextField
                    label='Price'
                    required
                    type='number'
                    min={0}
                    step={0.01}
                    placeholder='Enter price'
                  />
                )}
              />
            </div>

            <form.AppField
              name='description'
              children={(field) => (
                <field.TextareaField
                  label='Description'
                  required
                  placeholder='Enter product description'
                  maxLength={5000}
                  rows={4}
                />
              )}
            />
          </FieldGroup>

          <div className='flex justify-end gap-2'>
            <Button type='button' variant='outline' onClick={() => router.back()}>
              Cancel
            </Button>
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(submitting) => (
                <LoadingButton loading={submitting || isPending} type='submit'>
                  {isEdit ? 'Update Product' : 'Add Product'}
                </LoadingButton>
              )}
            </form.Subscribe>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
