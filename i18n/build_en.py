#!/usr/bin/env python3
"""Genera la versión inglesa de la web a partir de la española.

    python3 i18n/build_en.py

Entradas (las fuentes siguen siendo las españolas):
  content.json  + i18n/textos.en.json  -> content.en.json
  app.js        + i18n/app.en.txt      -> app.en.js
  index.html    + i18n/index.en.txt    -> en.html

interfaz.en.json (textos de «Conexiones» y de los juegos) se escribe a mano: aquí solo se
comprueba que tiene las mismas claves que interfaz.json. juegos.js y subsuelo.js sirven para los dos idiomas.

textos.en.json es un diccionario {texto en español: traducción}. Si cambia un texto de
content.json, el script lo lista como «sin traducir» (y lo deja en español) hasta que se
añada su traducción. Si cambia un fragmento de app.js o index.html que tenía traducción,
el script se detiene y dice cuál es. Con --check solo comprueba, sin escribir nada.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
I18N = ROOT / 'i18n'
CHECK = '--check' in sys.argv

# Campos de content.json que no se traducen (identificadores, rutas, enlaces…)
SKIP = {'id', 'url', 'src', 'img', 'imgs', 'recursos', 'temas', 'juegos', 'sec', 'kind', 'origin', 'pdf',
        'license_url', 'aventura_url', 'zenodo', 'doi', 'license', 'activity', 'part', 'tema', 'hero', 'author'}
problems, missing = [], []


def needs_translation(s):
    return bool(s.strip()) and not s.startswith('http') and not re.fullmatch(r'[\d\s.,–-]*', s)


def content():
    data = json.loads((ROOT / 'content.json').read_text(encoding='utf-8'))
    tr = json.loads((I18N / 'textos.en.json').read_text(encoding='utf-8'))
    used = set()

    def walk(o, path):
        if isinstance(o, dict):
            return {k: walk(v, path + [k]) for k, v in o.items()}
        if isinstance(o, list):
            return [walk(v, path + [i]) for i, v in enumerate(o)]
        if isinstance(o, str):
            if o in tr:
                used.add(o)
                return tr[o]
            key = next((p for p in reversed(path) if isinstance(p, str)), '')
            top = len(path) > 1 and key in SKIP
            if not top and needs_translation(o):
                missing.append(('.'.join(map(str, path)), o))
        return o

    out = walk(data, [])
    unused = [k for k in tr if k not in used]
    if unused:
        print(f'Aviso: {len(unused)} traducciones de textos.en.json ya no se usan (textos que han cambiado o desaparecido):')
        for k in unused[:20]:
            print('  ·', k[:90])
    if not CHECK:
        (ROOT / 'content.en.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def pairs(name):
    raw = (I18N / name).read_text(encoding='utf-8')
    raw = '\n'.join(l for l in raw.split('\n') if not l.startswith('# ')) if raw.startswith('#') else raw
    out = []
    for block in raw.split('@@@@\n')[1:]:
        es, en = block.split('\n====\n')
        out.append((es, en[:-1] if en.endswith('\n') else en))
    return out


def translate(src, pairs_file, dest, header=''):
    text = (ROOT / src).read_text(encoding='utf-8')
    for es, en in pairs(pairs_file):
        if es not in text:
            problems.append(f'{pairs_file}: este fragmento ya no está en {src}:\n    {es[:160]}')
            continue
        text = text.replace(es, en)
    if not CHECK:
        first, _, rest = text.partition('\n')
        text = first + '\n' + header + rest if first.lower().startswith('<!doctype') else header + text
        (ROOT / dest).write_text(text, encoding='utf-8')


def interfaz():
    """Las dos versiones de interfaz.json deben tener la misma forma y los mismos huecos {n}."""
    es, en = (json.loads((ROOT / f).read_text(encoding='utf-8')) for f in ('interfaz.json', 'interfaz.en.json'))

    def cmp(a, b, path):
        if type(a) is not type(b):
            problems.append(f'interfaz.en.json: {path} no coincide con interfaz.json')
        elif isinstance(a, dict):
            for k in a.keys() ^ b.keys():
                problems.append(f'interfaz.en.json: {path}.{k} {"falta" if k in a else "sobra"}')
            for k in a.keys() & b.keys():
                cmp(a[k], b[k], f'{path}.{k}')
        elif isinstance(a, list):
            if len(a) != len(b):
                problems.append(f'interfaz.en.json: {path} tiene {len(b)} elementos y debería tener {len(a)}')
            for i, (x, y) in enumerate(zip(a, b)):
                cmp(x, y, f'{path}[{i}]')
        elif isinstance(a, str) and set(re.findall(r'{\w+}', a)) != set(re.findall(r'{\w+}', b)):
            problems.append(f'interfaz.en.json: {path} no tiene los mismos huecos que interfaz.json')

    cmp(es, en, 'interfaz')


content()
interfaz()
translate('app.js', 'app.en.txt', 'app.en.js', '/* Generado por i18n/build_en.py a partir de app.js: no editar a mano. */\n')
translate('index.html', 'index.en.txt', 'en.html', '<!-- Generado por i18n/build_en.py a partir de index.html: no editar a mano. -->\n')

if missing:
    print(f'{len(missing)} textos de content.json sin traducir (se quedan en español en content.en.json):')
    for p, s in missing:
        print(f'  · {p}: {s[:90]}')
for p in problems:
    print('ERROR', p)
sys.exit(1 if problems else 0)
