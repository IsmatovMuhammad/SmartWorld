/** The ending of a text key for a number of courses. Russian needs three forms: 1 курс, 2 курса, 5 курсов. */
export const countForm = (count: number): 'One' | 'Few' | 'Many' => {
  if (count === 1) return 'One';
  return count < 5 ? 'Few' : 'Many';
};
