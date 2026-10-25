// Server-only template. Answers and distractors must come from the module's units.
// End each explanation with (Learn: <module title> - <unit title>).
export const QUESTIONS = [
  { id: 1, part: 1, type: 'single', text: 'Select one.', opts: ['A', 'B'], ans: 0, exp: 'Explanation. (Learn: Module - Unit)' },
  { id: 2, part: 1, type: 'multi', text: 'Select two.', opts: ['A', 'B', 'C'], ans: [0, 1], exp: 'Explanation. (Learn: Module - Unit)' },
  { id: 3, part: 1, type: 'yesno', text: 'Select Yes or No.', st: ['Statement one', 'Statement two'], ans: [true, false], exp: 'Explanation. (Learn: Module - Unit)' },
  { id: 4, part: 1, type: 'dropdown', text: 'Complete the sentence.', tpl: 'The answer is {0}.', dd: [{ opts: ['A', 'B'], ans: 0 }], exp: 'Explanation. (Learn: Module - Unit)' },
  { id: 5, part: 1, type: 'dropdown', text: 'Complete the code.', tpl: '<pre class="code">Result = {0}(Sales[Amount])</pre>', dd: [{ opts: ['SUM', 'COUNT'], ans: 0 }], exp: 'Explanation. (Learn: Module - Unit)' },
  { id: 6, part: 1, type: 'match', text: 'Match each target.', values: ['A', 'B', 'C'], targets: ['Target one', 'Target two'], ans: [0, 1], exp: 'Explanation. (Learn: Module - Unit)' },
  { id: 7, part: 1, type: 'order', text: 'Build the list.', items: ['First', 'Distractor', 'Second'], ans: [0, 2], exp: 'Explanation. (Learn: Module - Unit)' },
  { id: 8, part: 1, type: 'single', text: 'Case study question.', opts: ['A', 'B'], ans: 0, caseId: 'example', finalOnly: true, exp: 'Explanation. (Learn: Module - Unit)' },
];
export const CASES = [{ id: 'example', title: 'Example case study', tabs: [
  { title: 'Overview', html: '<p>Company context.</p>' },
  { title: 'Existing environment', html: '<p>Current data and reports.</p>' },
  { title: 'Requirements', html: '<p>Business requirements.</p>' },
] }];
