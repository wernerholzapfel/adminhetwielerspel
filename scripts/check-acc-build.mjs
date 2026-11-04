// Controleert na `ng build -c acc` dat www-acc nergens naar productie (of naar localhost) wijst,
// en wel naar de acc-API en het Firebase-testproject. Faalt met exitcode 1; deploy:acc stopt dan.
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';

const DIR = 'www-acc';
const FORBIDDEN = [
  'wielerspel-aec4b', // Firebase-productieproject
  '121086252622', // messagingSenderId van productie
  'AIzaSyDqZ6wBr5VZ2w3E0lt1fqaWdGeTLdsaHUM', // apiKey van productie
  'hetwielerspel.onrender.com', // productie-API
  'localhost:3000',
];
const REQUIRED = ['wielrenapi.onrender.com', 'wielerspel-test'];

function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

const contents = files(DIR)
  .filter(f => /\.(js|html|json|webmanifest|txt)$/.test(f))
  .map(f => ({f, text: readFileSync(f, 'utf8')}));
const problems = [
  ...FORBIDDEN.flatMap(s => contents.filter(c => c.text.includes(s)).map(c => `${c.f} bevat ${s}`)),
  ...REQUIRED.filter(s => !contents.some(c => c.text.includes(s))).map(s => `${s} komt nergens voor`),
];
if (problems.length) {
  console.error(`Acc-build afgekeurd:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Acc-build in orde: ${contents.length} bestanden, geen productie, wel acc-API en wielerspel-test.`);
