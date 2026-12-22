import assert from 'node:assert/strict';
import test from 'node:test';
import { productSchema } from '../src/features/products/schemas/product.ts';
import { userSchema } from '../src/features/users/schemas/user.ts';
import { profileWebsite } from '#shared/profile-website';

test('product validation catches price, size and whitespace errors before saving', () => {
  const item = { name: 'Web app', category: 'software', price: 0, description: 'A small project' };
  assert.equal(productSchema.safeParse(item).success, true);
  const photo = new File(['image'], 'product.png', { type: 'image/png' });
  assert.equal(productSchema.safeParse({ ...item, image: [photo] }).success, true);
  assert.equal(productSchema.safeParse({ ...item, image: [photo, photo] }).success, false);
  assert.equal(
    productSchema.safeParse({ ...item, image: [new File(['text'], 'photo.txt')] }).success,
    false
  );
  for (const change of [{ name: '   ' }, { price: -1 }, { description: 'x'.repeat(5001) }]) {
    assert.equal(productSchema.safeParse({ ...item, ...change }).success, false);
  }
});

test('directory entries respect API field limits', () => {
  const entry = {
    first_name: 'Test',
    last_name: 'User',
    email: 'test@example.org',
    phone: '12345',
    role: 'Developer',
    status: 'Active'
  };
  assert.equal(userSchema.safeParse(entry).success, true);
  for (const change of [
    { first_name: ' '.repeat(5) },
    { last_name: 'a'.repeat(201) },
    { phone: '0'.repeat(61) }
  ]) {
    assert.equal(userSchema.safeParse({ ...entry, ...change }).success, false);
  }
});

test('workspace website allows an empty field or a web URL without credentials', () => {
  for (const url of ['', 'https://example.org/path?ref=me', 'http://example.org']) {
    assert.equal(profileWebsite.safeParse(url).success, true);
  }
  for (const url of [
    'https://user:password@example.org/',
    'javascript:alert(1)',
    '//example.org',
    'data:text/html,test'
  ]) {
    assert.equal(profileWebsite.safeParse(url).success, false);
  }
});
