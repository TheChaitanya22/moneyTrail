import React from 'react';
import { Category } from '../types';

interface CategorySelectOptionsProps {
  categories: Category[];
  placeholder: string;
}

export const CategorySelectOptions: React.FC<CategorySelectOptionsProps> = ({ categories, placeholder }) => {
  const parents = categories.filter((c) => !c.parentId);
  const byParent = categories.reduce<Record<string, Category[]>>((acc, c) => {
    if (c.parentId) {
      acc[c.parentId] = acc[c.parentId] || [];
      acc[c.parentId].push(c);
    }
    return acc;
  }, {});

  return (
    <>
      <option value="">{placeholder}</option>
      {parents.map((p) => {
        const subs = byParent[p.id] || [];
        if (subs.length === 0) {
          return (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          );
        }
        return (
          <optgroup key={p.id} label={p.name}>
            <option value={p.id}>{p.name} (General)</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                &nbsp;&nbsp;{s.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </>
  );
};
