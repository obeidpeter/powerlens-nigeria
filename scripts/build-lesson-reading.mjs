import {readFile, writeFile} from 'node:fs/promises';
import {lessons, references, flowSteps} from '../dist/lesson-data.mjs';

const path = new URL('../dist/learn.html', import.meta.url);
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function readingSection(id, lesson) {
  const sections = lesson.sections.map(([title, body]) => '<h3>' + escape(title) + '</h3><p>' + escape(body) + '</p>').join('');
  const stages = id === 'flow' ? '<ol>' + flowSteps.map(([name, description]) => '<li><strong>' + escape(name) + '</strong>. ' + escape(description) + '</li>').join('') + '</ol>' : '';
  const sources = lesson.sources.map(key => '<a href="' + escape(references[key][1]) + '">' + escape(references[key][0]) + '</a>').join(' · ');
  return '<details><summary>' + escape(lesson.title) + '</summary><section><h2 id="lesson-text-' + id + '">' + escape(lesson.title) + '</h2><p>' + escape(lesson.lede) + '</p>' + sections + stages + '<p>Sources · ' + sources + '</p></section></details>';
}
const content = Object.entries(lessons).map(([id, lesson]) => readingSection(id, lesson)).join('\n');
const marker = '<!--lesson-reading-->';
const ending = '<!--/lesson-reading-->';
const initial = await readFile(path, 'utf8');
let html = initial.replace(/<!--lesson-reading-->[\s\S]*?<!--\/lesson-reading-->/, '');
const mount = '<div id="lesson"></div>';
if (!html.includes(mount)) throw new Error('Electricity lessons mount is missing.');
html = html.replace(mount, mount + marker + '<div id="lesson-reading">' + content + '</div>' + ending);
html = html.replace(/href="\?lesson=([a-z]+)(?:#lesson-text-[a-z]+)?"/g, (_, id) => 'href="?lesson=' + id + '#lesson-text-' + id + '"');
if (html !== initial) await writeFile(path, html);
