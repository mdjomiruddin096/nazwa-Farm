// Central bilingual dictionary access (English + Bangla).
import { en } from '../i18n/en.js';
import { bn } from '../i18n/bn.js';

const DICTS = { en, bn };
const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' }
];

let lang = localStorage.getItem('nf_lang') === 'bn' ? 'bn' : 'en';

export async function initI18n() {
  applyLangDom();
}

export function getLang() { return lang; }

export function otherLang() { return lang === 'en' ? 'bn' : 'en'; }

/** The switch button shows the language you would switch TO. */
export function otherLangLabel() {
  return LANGS.find(l => l.code === otherLang()).label;
}

export function t(key, vars) {
  const val = lookup(DICTS[lang], key) ?? lookup(DICTS.en, key) ?? key;
  if (vars) {
    return val.replace(/\{(\w+)\}/g, (_, k) => vars[k] !== undefined ? vars[k] : `{${k}}`);
  }
  return val;
}

function lookup(dict, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict);
}

export function setLang(l) {
  if (!DICTS[l] || l === lang) return;
  lang = l;
  localStorage.setItem('nf_lang', l);
  applyLangDom();
  document.dispatchEvent(new CustomEvent('nf:lang'));
}

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  });
  root.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
  });
}

function applyLangDom() {
  document.documentElement.lang = lang;
  document.body.classList.toggle('bn', lang === 'bn');
  applyI18n(document);
  const label = document.getElementById('lang-label');
  if (label) label.textContent = otherLangLabel();
}
