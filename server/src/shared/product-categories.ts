// Older products use display labels, while the current form stores category keys.
export const categoryOptions = [
  { value: 'beauty', label: 'Beauty Products' },
  { value: 'electronics', label: 'Electronics' },
  { value: 'home', label: 'Home & Garden' },
  { value: 'sports', label: 'Sports & Outdoors' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'toys', label: 'Toys' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'books', label: 'Books' },
  { value: 'jewelry', label: 'Jewelry' }
];

export function productCategory(category: string) {
  return categoryOptions.find(({ value, label }) => category === value || category === label);
}

export function categoryAliases(category: string) {
  const match = productCategory(category);
  return match ? [match.value, match.label] : [category];
}
