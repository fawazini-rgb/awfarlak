import test from 'node:test';
import assert from 'node:assert/strict';
import { fixCategory } from '../scripts/maint/category-rules.ts';
import { loadTaxonomy } from '../scripts/maint/gpt.ts';
import { consumerOk, findDepartment, groupKey, groupsFilter, inDeviceWorld, inGroups, isShown, WORLD_DEPARTMENTS } from '../src/lib/taxonomy.ts';

const p = (norm: string, gptPath: number[], tags: string[] = [], matchKey: string | null = null) => ({ norm, gptPath, tags, matchKey });
const inDept = (id: string, x: ReturnType<typeof p>) => findDepartment(id)!.groups.filter((g) => inGroups(x, [g])).map(groupKey);

test('fresh milk is filed by Google under beverages and still shows in dairy', () => {
  assert.deepEqual(inDept('dairy', p('المراعي حليب كامل الدسم 1 لتر', [412, 413, 418], ['dairy/milk'])), ['dairy/milk']);
});

test('the category decides when the name lacks the group word', () => {
  assert.deepEqual(inDept('snacks', p('ريتز مقرمشات بالكريمه', [412, 422, 423, 1445])), ['snacks/chips']);
});

test('drinks, spices, sauces and stock cubes are removed from the site (Fawaz 2026-12-25)', () => {
  assert.equal(findDepartment('drinks'), undefined);
  assert.equal(findDepartment('pantry')!.groups.some((g) => g.id === 'spices'), false);
  assert.equal(isShown(['pantry/spices'], [412, 422, 4608, 1529]), false);
  assert.equal(isShown([], [412, 413, 418]), false);
  assert.equal(isShown([], [412, 422, 427, 1568]), false);
  assert.equal(isShown([], [412, 422, 427, 4947]), true); // honey stays
});

test('a word from a scent or an ingredient does not pull a product into the wrong group', () => {
  assert.deepEqual(inDept('cleaning', p('نيفيا منظف للوجه', [469, 2915, 473, 567, 2526], ['cleaning/surface'])), []);
  assert.deepEqual(inDept('pantry', p('جبنه فيتا في الزيت', [412, 422, 428, 429], ['pantry/oil'])), []);
});

test('baby milk is a consumer product, bottles are not', () => {
  const milk = [537, 561, 562, 563], bottle = [537, 561, 564];
  assert.ok(consumerOk(milk, 'سيميلاك حليب أطفال'));
  assert.ok(!inDeviceWorld(milk));
  assert.deepEqual(inDept('kids', p('سيميلاك 3', milk)), ['kids/kmilk']);
  assert.ok(!consumerOk(bottle, 'رضاعة') && inDeviceWorld(bottle));
});

test('fresh produce still needs a stated weight', () => {
  const path = [412, 422, 430, 5795, 6566];
  assert.deepEqual(inDept('fresh', p('تفاح احمر', path, ['fresh/fruit'], 'x|1pcx1')), []);
  assert.deepEqual(inDept('fresh', p('تفاح احمر 1 كجم', path, ['fresh/fruit'], 'x|1kgx1')), ['fresh/fruit']);
});

test('the filter sent to the database has balanced brackets', () => {
  for (const id of ['fresh', 'dairy', 'pantry', 'care', 'health']) {
    const f = groupsFilter(findDepartment(id)!.groups);
    assert.equal(f.split('(').length, f.split(')').length);
  }
});

test('frozen brands leave fresh vegetables and show under frozen vegetables', () => {
  const x = p('farm frites باميه زيرو 400 غ', [412, 422, 430, 5793, 6716], ['fresh/veg'], 'x|0.4kgx1');
  assert.deepEqual(inDept('fresh', x), []);
  assert.deepEqual(inDept('frozen', x), ['frozen/frozenveg']);
});

test('a brand name does not make a pudding a fish', () => {
  const x = p('الصافي - دانيت حلي الفراوله 90 جم', [412, 422, 423, 5743], ['seafood/fish']);
  assert.deepEqual(inDept('seafood', x), []);
  assert.deepEqual(inDept('dairy', x), ['dairy/desserts']);
});

test('category corrections move the wrong ones only', () => {
  const byId = new Map(loadTaxonomy().map((c) => [c.id, c.path]));
  const fix = (name: string, id: number) => fixCategory(name, byId.get(id)!, (c) => byId.get(c));
  assert.equal(fix('بانتين شامبو ضد تساقط الشعر 500 مل', 976), 543615); // the "Signage" batch
  assert.equal(fix('دعوت ارز بسمتي طويل 2 كجم', 4614), 4682); // the "Hot sauce" batch
  assert.equal(fix('أهلية شعرية 150 جم', 1901), 434);
  assert.equal(fix('امريكان جاردن صلصة حارة', 4614), null);
  assert.equal(fix('ساديا دجاج كامل مجمد', 5805), null);
});

test('clothes for men, women and children are told apart by name', () => {
  const groups = WORLD_DEPARTMENTS.devices.find((d) => d.id === 'fashion')!.groups;
  const inNamed = (id: string, n: string) => new RegExp(groups.find((g) => g.id === id)!.named!, 'i').test(n);
  assert.ok(inNamed('men', 'جوارب كاحل رجاليه رمادي') && !inNamed('women', 'جوارب كاحل رجاليه رمادي'));
  assert.ok(inNamed('women', 'فستان قطن للسيدات') && !inNamed('men', 'women dress'));
  assert.ok(inNamed('kids', 'تراي شورت داخلي للاطفال') && !inNamed('kids', 'قميص كتان للرجال'));
});
