/**
 * Minimal reimplementation of Gravity Forms conditional logic for the
 * budget-request form (/orcamento/). The rule set is extracted verbatim from
 * the original WordPress page (src/data/gform-logic.json); this engine
 * evaluates show/hide rules whenever an input changes.
 */
import config from '../data/gform-logic.json';

interface Rule { fieldId: string; operator: string; value: string }
interface Logic { actionType: string; logicType: string; rules: Rule[] }
interface Entry { field?: Logic | null; section?: Logic | null }

function fieldValues(form: HTMLFormElement, fieldId: string): string[] {
  const els = form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    `[name="input_${fieldId}"], [name="input_${fieldId}[]"], [name^="input_${fieldId}."]`,
  );
  const values: string[] = [];
  els.forEach((el) => {
    const input = el as HTMLInputElement;
    if (input.type === 'radio' || input.type === 'checkbox') {
      if (input.checked) values.push(input.value);
    } else if (el.value) {
      values.push(el.value);
    }
  });
  return values;
}

function matches(form: HTMLFormElement, logic: Logic): boolean {
  const results = logic.rules.map((rule) => {
    const vals = fieldValues(form, rule.fieldId);
    const hit = vals.includes(rule.value);
    return rule.operator === 'isnot' ? !hit : hit;
  });
  const matched = logic.logicType === 'any' ? results.some(Boolean) : results.every(Boolean);
  return logic.actionType === 'hide' ? !matched : matched;
}

function applyLogic(form: HTMLFormElement) {
  const logic = config.logic as Record<string, Entry>;
  const dependents = (config.dependents ?? {}) as Record<string, number[]>;
  const visible = new Map<string, boolean>();

  // pass 1: each field's own rules
  for (const [fieldId, entry] of Object.entries(logic)) {
    const l = entry.field ?? entry.section;
    if (l) visible.set(fieldId, matches(form, l));
  }
  // pass 2: a hidden section hides every field it contains
  for (const [fieldId, entry] of Object.entries(logic)) {
    if (entry.section && !matches(form, entry.section)) {
      for (const dep of dependents[fieldId] ?? []) visible.set(String(dep), false);
    }
  }
  for (const [fieldId, show] of visible) {
    const container = form.querySelector<HTMLElement>(`#field_${config.formId}_${fieldId}`);
    if (container) container.style.display = show ? '' : 'none';
  }
}

function init() {
  const form = document.querySelector<HTMLFormElement>(`#gform_${config.formId}`);
  if (!form) return;
  applyLogic(form);
  form.addEventListener('change', () => applyLogic(form));
  form.addEventListener('input', () => applyLogic(form));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
