"""Builds the offline copies in Share/. Each one is a single HTML file with the scripts, styles, fonts and logo inside.

Run it from the project folder after a release:  python tools/build-offline.py
"""
import base64
import os
import re

ONLINE = 'https://hydro-action.github.io/tdh-calculator/'
SH_LOGO = 'img/sludgehammer-web-logo.svg'
HA_LOGO = 'img/logo.svg'
# page, file name, brand
BUILDS = [
    ('index.html', 'Hydro-Action TDH and Flow Calculator.html', 'hydroaction'),
    ('index.html', 'SludgeHammer TDH and Flow Calculator.html', 'sludgehammer'),
    ('design.html', 'SludgeHammer Design Calculator.html', 'sludgehammer'),
]


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def data_uri(path, kind):
    with open(path, 'rb') as f:
        return f'data:{kind};base64,' + base64.b64encode(f.read()).decode()


def swap(text, old, new, count):
    """Replaces old with new, and stops if the page changed so that old isn't there the expected number of times."""
    found = text.count(old)
    if found != count:
        raise SystemExit(f'Expected {count} of {old!r}, found {found}. Update tools/build-offline.py.')
    return text.replace(old, new)


def build(page, name, brand):
    fira = page == 'design.html'
    sh = brand == 'sludgehammer'

    def script(m):
        path = m.group(1).split('?')[0]
        if path == 'js/sh-site.js':
            return ''  # only carries the brand between the online pages
        text = read(path)
        if path == 'js/brand.js':
            # A local file has no web address to pick the brand from
            if sh:
                text = swap(text, '    return BRANDS.hydroaction;\n', '    return BRANDS.sludgehammer;\n', 1)
            else:
                text = swap(text, f"'{HA_LOGO}'", f"'{data_uri(HA_LOGO, 'image/svg+xml')}'", 2)
        return '<script>\n' + re.sub(r'</(script)', r'<\\/\1', text, flags=re.I) + '\n</script>'

    def fonts(_):
        keep = [
            line for line in read('fonts/fonts.css').splitlines()
            if line.startswith('@font-face') and 'latin-ext' not in line
            and (('Fira' in line) if fira else (sh or 'Fira' not in line))
        ]
        inline = lambda m: 'url(' + data_uri('fonts/' + m.group(1), 'font/woff2') + ')'
        return '<style>\n' + '\n'.join(re.sub(r'url\(([^)]+)\)', inline, line) for line in keep) + '\n</style>'

    h = read(page)
    h = re.sub(r'<link rel="stylesheet" href="fonts/fonts\.css[^"]*"\s*/?>', fonts, h)
    h = re.sub(r'<link rel="stylesheet" href="(css/[^"?]+)[^"]*"\s*/?>', lambda m: '<style>\n' + read(m.group(1)) + '\n</style>', h)
    h = re.sub(r'<script src="(js/[^"]+)"></script>', script, h)
    h = h.replace(SH_LOGO, data_uri(SH_LOGO, 'image/svg+xml'))
    # The switch at the top opens the other calculator online
    design, pump = f'{ONLINE}design.html?brand=sludgehammer', f'{ONLINE}?brand=sludgehammer'
    h = h.replace('href="design.html" data-keep-query', 'href="#"' if fira else f'href="{design}"')
    h = h.replace('href="./" data-keep-query', f'href="{pump}"' if fira else 'href="#"')
    left = re.findall(r'(?:src|href)="((?!https?:|data:|#)[^"$]+)"', h)
    if left:
        raise SystemExit(f'{name} still needs these files: {left}')
    os.makedirs('Share', exist_ok=True)
    with open('Share/' + name, 'w', encoding='utf-8', newline='\n') as f:
        f.write(h)
    print(f'{name}, {len(h.encode()) // 1024} KB')


for b in BUILDS:
    build(*b)
