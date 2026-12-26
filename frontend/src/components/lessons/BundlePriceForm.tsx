import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import type { IncludedCourse, LessonCourse, LessonCourseDetail } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

/** Admin and SuperAdmin: one lower price for the course and all the courses inside it. An empty field means no discount. */
export const BundlePriceForm: React.FC<{
  outer: LessonCourse;
  items: IncludedCourse[];
  onSaved: (course: LessonCourseDetail) => void;
}> = ({ outer, items, onSaved }) => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const [text, setText] = useState(outer.bundlePrice?.toString() ?? '');
  const [saving, setSaving] = useState(false);

  const usualPrice = items.reduce((sum, i) => sum + i.course.price, outer.price);
  const price = text === '' ? null : Number(text);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      onSaved(await adminApi.setBundlePrice(outer.id, price));
      toast(t(price === null ? 'courseBundle.cleared' : 'courseBundle.saved'), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void save(e)} className="mb-8 flex max-w-xl items-start gap-3">
      <div className="min-w-0 flex-1">
        <Input
          type="number"
          min={0}
          step="any"
          inputMode="decimal"
          label={`${t('courseBundle.fieldPrice')} (${t('currency.somoni')})`}
          hint={t('courseBundle.priceHint', { sum: fmt.currency(usualPrice) })}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {/* The margin puts the button next to the field, under the line of the label. */}
      <Button type="submit" className="mt-5.5" isLoading={saving} disabled={price === (outer.bundlePrice ?? null)}>
        {t('common.save')}
      </Button>
    </form>
  );
};
