import test from 'node:test';
import assert from 'node:assert/strict';
import { consumerOk, findDepartment, groupKey, groupsFilter, inDeviceWorld, inGroups } from '../src/lib/taxonomy.ts';

const p = (norm: string, gptPath: number[], tags: string[] = [], matchKey: string | null = null) => ({ norm, gptPath, tags, matchKey });
const inDept = (id: string, x: ReturnType<typeof p>) => findDepartment(id)!.groups.filter((g) => inGroups(x, [g])).map(groupKey);

test('fresh milk is filed by Google under beverages and still shows in dairy', () => {
  assert.deepEqual(inDept('dairy', p('المراعي حليب كامل الدسم 1 لتر', [412, 413, 418], ['dairy/milk'])), ['dairy/milk']);
});

test('the category decides when the name lacks the group word', () => {
  assert.deepEqual(inDept('pantry', p('ايسترن مسحوق راسام 165 جم', [412, 422, 4608, 1529])), ['pantry/spices']);
  assert.deepEqual(inDept('snacks', p('ريتز مقرمشات بالكريمه', [412, 422, 423, 1445])), ['snacks/chips']);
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
