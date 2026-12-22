import * as z from 'zod';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const productSchema = z.object({
  image: z
    .array(
      z
        .file()
        .max(MAX_FILE_SIZE, 'Max file size is 5MB.')
        .mime(ACCEPTED_IMAGE_TYPES, '.jpg, .jpeg, .png and .webp files are accepted.')
    )
    .max(1, 'Choose one image.')
    .optional(),
  name: z.string().trim().max(200).min(2, 'Product name must be at least 2 characters.'),
  category: z.string().trim().max(200).min(1, 'Please select a category'),
  price: z.number({ message: 'Price is required' }).nonnegative('Price cannot be negative.'),
  description: z.string().trim().max(5000).min(10, 'Description must be at least 10 characters.')
});

// The number field is empty until the user enters a price, including zero.
export type ProductFormValues = Omit<z.input<typeof productSchema>, 'price'> & {
  price: number | undefined;
};
