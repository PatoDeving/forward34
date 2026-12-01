// @ts-check
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

// Página Forward34 for Small Business (/small-business), 30 nov 2026.
// Texto del doc «VF_301126_F34_Sección Small Business forward34.com».

const RAIZ = path.resolve(__dirname, '..');
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const NETLIFY = 'https://small-business2026.netlify.app/';
const WA = 'https://wa.me/524428409335?text=' + encodeURIComponent('Hola, vi la sección Small Business en forward34.com y me gustaría agendar una reunión online.');
const OPENAI = 'Fue nombrada OpenAI Select Partner en octubre de 2026. Es una designación del programa de socios de OpenAI; no es un aval de OpenAI sobre los servicios de Forward34.';

// Emula el orden de `routes` de vercel.json (formato v2): la primera regla que
// coincide gana; `handle: filesystem` corta la lista de reglas previas.
function resolver(ruta) {
    const { routes } = JSON.parse(leer('vercel.json'));
    for (const r of routes) {
        if (r.handle) return { filesystem: ruta };
        const m = new RegExp('^' + r.src + '$').exec(ruta);
        if (!m) continue;
        if (r.status && r.headers && r.headers.Location) {
            return { status: r.status, location: r.headers.Location.replace(/\$(\d)/g, (_, i) => m[+i]) };
        }
        if (r.dest) return { dest: r.dest.replace(/\$(\d)/g, (_, i) => m[+i]), status: r.status };
    }
    return {};
}

test.describe('vercel.json', () => {
    test('sigue en formato v2 y es JSON válido', () => {
        const v = JSON.parse(leer('vercel.json'));
        expect(v.version).toBe(2);
        expect(Array.isArray(v.builds)).toBe(true);
        expect(Array.isArray(v.routes)).toBe(true);
        expect(v.headers).toBeUndefined();
        expect(v.rewrites).toBeUndefined();
        expect(v.redirects).toBeUndefined();
    });

    test('URL canónica y redirecciones de small-business', () => {
        expect(resolver('/small-business')).toEqual({ dest: '/small-business.html', status: undefined });
        expect(resolver('/small-business/')).toEqual({ dest: '/small-business.html', status: undefined });
        expect(resolver('/small-business.html')).toEqual({ status: 301, location: '/small-business' });
        expect(resolver('/ia-para-pequenas-empresas')).toEqual({ status: 301, location: '/small-business' });
        expect(resolver('/ia-para-pequenas-empresas/')).toEqual({ status: 301, location: '/small-business' });
        expect(resolver('/ia-para-pequenas-empresas.html')).toEqual({ status: 301, location: '/small-business' });
    });

    test('las rutas anteriores no cambian', () => {
        expect(resolver('/consultoria-ia')).toEqual({ status: 301, location: '/consultoria-ia.html' });
        expect(resolver('/blog/')).toEqual({ dest: '/blog/index.html', status: undefined });
        expect(resolver('/criterio/x')).toEqual({ status: 301, location: '/blog/x' });
        expect(resolver('/data/f34_prompt.md')).toEqual({ dest: '/404.html', status: 404 });
        expect(resolver('/')).toEqual({ dest: '/index.html', status: undefined });
        expect(resolver('/servicios.html')).toEqual({ filesystem: '/servicios.html' });
    });
});

test.describe('small-business.html', () => {
    test('SEO: title, meta, canonical, og y twitter', async ({ page }) => {
        await page.goto('/small-business.html');
        const titulo = 'IA para pequeñas empresas en México | Forward34 for Small Business';
        const desc = 'IA para pequeñas empresas en México, a la medida de tu negocio. Te acompañamos 3 meses en línea. Agenda una reunión online.';
        await expect(page).toHaveTitle(titulo);
        const attr = (sel) => page.locator(sel).getAttribute('content');
        expect(await attr('meta[name="description"]')).toBe(desc);
        expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://forward34.com/small-business');
        expect(await attr('meta[property="og:title"]')).toBe(titulo);
        expect(await attr('meta[property="og:description"]')).toBe(desc);
        expect(await attr('meta[property="og:url"]')).toBe('https://forward34.com/small-business');
        expect(await attr('meta[name="twitter:title"]')).toBe(titulo);
        expect(await attr('meta[name="twitter:description"]')).toBe(desc);
    });

    test('encabezados según el doc', async ({ page }) => {
        await page.goto('/small-business.html');
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('h1')).toHaveText('IA para tu negocio, a tu medida y con un plan claro desde el primer mes');
        expect(await page.locator('main h2').allTextContents()).toEqual([
            'Para quién es',
            'Qué podemos hacer por tu negocio',
            'Cómo implementar IA en tu negocio, paso a paso',
            'Lo que te llevas',
            '¿Te pasa esto? Lo que vemos con frecuencia en un primer diagnóstico',
            'Preguntas frecuentes'
        ]);
        expect(await page.locator('main h3').allTextContents()).toEqual(['Cómo opera tu negocio', 'Cómo te encuentran']);
    });

    test('FAQPage: 12 preguntas con el texto idéntico al visible, incluida la fórmula de OpenAI', async ({ page }) => {
        await page.goto('/small-business.html');
        const visibles = await page.$$eval('#preguntas-frecuentes details', (ds) => ds.map((d) => ({
            q: d.querySelector('summary').textContent.trim(),
            a: d.querySelector('p').textContent.trim()
        })));
        const grafo = (await page.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => JSON.parse(x.textContent))))
            .flatMap((j) => j['@graph'] || [j]);
        const faq = grafo.find((n) => n['@type'] === 'FAQPage');
        const marcadas = faq.mainEntity.map((e) => ({ q: e.name, a: e.acceptedAnswer.text }));
        expect(visibles).toHaveLength(12);
        expect(marcadas).toEqual(visibles);
        const quien = visibles.find((v) => v.q === '¿Quién está detrás de Forward34?');
        expect(quien.a).toContain(OPENAI);
        expect(quien.a).toContain(OPENAI + ' Tiene socios en Estados Unidos');
        expect(leer('small-business.html')).not.toContain('Es OpenAI Select Partner,');
    });

    test('botones: cuestionario en pestaña nueva, WhatsApp precargado, teléfono y contacto', async ({ page }) => {
        await page.goto('/small-business.html');
        const netlify = page.locator(`a[href="${NETLIFY}"]`);
        expect(await netlify.count()).toBeGreaterThanOrEqual(3);
        for (const a of await netlify.all()) {
            expect(await a.getAttribute('target')).toBe('_blank');
            expect(await a.getAttribute('rel')).toContain('noopener');
        }
        await expect(page.locator('.hero a[href="' + NETLIFY + '"]')).toHaveText('Agenda reunión online');
        await expect(page.locator('#paso-a-paso a[href="' + NETLIFY + '"]')).toHaveText('Empieza con el cuestionario');
        await expect(page.locator('#te-pasa-esto a[href="' + NETLIFY + '"]')).toHaveText('Empieza con el cuestionario');
        const wa = page.locator(`main a[href="${WA}"]`);
        expect(await wa.count()).toBe(2);
        for (const a of await wa.all()) {
            expect(await a.getAttribute('data-track')).toBe('whatsapp');
            await expect(a).toHaveText('Escríbenos por WhatsApp');
        }
        const tel = page.locator('main a[href="tel:+524428409335"]');
        await expect(tel).toHaveText('Llámanos: 442 840 9335');
        expect(await tel.getAttribute('data-track')).toBe('phone');
        await expect(page.locator('main a[href="/contacto.html"]')).toHaveCount(1);
    });

    test('sin Google Fonts, sin imágenes de contenido y con la plantilla del sitio', async ({ page }) => {
        const html = leer('small-business.html');
        expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
        expect(html).toContain('<style id="css-critico">');
        expect(html.match(/<main[\s>]/g) || []).toHaveLength(1);
        expect(html).toContain('<main id="contenido">');
        await page.goto('/small-business.html');
        await expect(page.locator('main img')).toHaveCount(0);
        // Mismo pie que el resto del sitio (sigue con hector@).
        await expect(page.locator('footer a[href="mailto:hector@forward34.com"]')).toHaveCount(1);
        // Primera pantalla visible desde el inicio.
        await expect(page.locator('h1')).toHaveCSS('opacity', '1');
    });

    test('¿Te pasa esto?: sin JS se leen las 12 tarjetas completas', async ({ browser }) => {
        const ctx = await browser.newContext({ javaScriptEnabled: false });
        const page = await ctx.newPage();
        await page.goto('/small-business.html');
        await expect(page.locator('.sb-tarjeta')).toHaveCount(12);
        for (const t of await page.locator('.sb-tarjeta').all()) await expect(t).toBeVisible();
        await expect(page.locator('.sb-tarjeta', { hasText: 'Por qué importa:' })).toHaveCount(12);
        await expect(page.locator('.sb-tarjeta', { hasText: 'Qué hacemos:' })).toHaveCount(12);
        await expect(page.locator('[role="tablist"]')).toBeHidden();
        await ctx.close();
    });

    test('¿Te pasa esto?: pestañas con teclado y ARIA', async ({ page }) => {
        await page.goto('/small-business.html');
        const opera = page.locator('#pestana-opera');
        const encuentran = page.locator('#pestana-encuentran');
        await expect(opera).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator('#grupo-opera')).toBeVisible();
        await expect(page.locator('#grupo-encuentran')).toBeHidden();
        await opera.focus();
        await page.keyboard.press('ArrowRight');
        await expect(encuentran).toBeFocused();
        await expect(encuentran).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator('#grupo-encuentran')).toBeVisible();
        await expect(page.locator('#grupo-opera')).toBeHidden();
        await expect(page.locator('#grupo-encuentran')).toHaveAttribute('role', 'tabpanel');
        await page.keyboard.press('Home');
        await expect(opera).toHaveAttribute('aria-selected', 'true');
        // El cierre del bloque se ve con cualquiera de los dos grupos.
        await expect(page.locator('.sb-cierre')).toBeVisible();
    });

    test('¿Te pasa esto?: carrusel en celular con flechas y puntos', async ({ page }, info) => {
        test.skip(info.project.name !== 'mobile', 'el carrusel es solo para celular');
        await page.goto('/small-business.html');
        const grupo = page.locator('#grupo-opera');
        const siguiente = grupo.getByRole('button', { name: 'Tarjeta siguiente' });
        const anterior = grupo.getByRole('button', { name: 'Tarjeta anterior' });
        await expect(siguiente).toBeVisible();
        await expect(anterior).toBeDisabled();
        await expect(grupo.locator('.sb-punto')).toHaveCount(6);
        await expect(grupo.getByRole('button', { name: 'Tarjeta 1 de 6' })).toHaveAttribute('aria-current', 'true');
        await siguiente.click();
        await expect(grupo.getByRole('button', { name: 'Tarjeta 2 de 6' })).toHaveAttribute('aria-current', 'true');
        await expect.poll(() => grupo.locator('.sb-tarjetas').evaluate((l) => l.scrollLeft)).toBeGreaterThan(0);
        // Se ve una tarjeta y un poco de la siguiente.
        const anchos = await grupo.locator('.sb-tarjetas').evaluate((l) => ({ lista: l.clientWidth, tarjeta: l.children[0].getBoundingClientRect().width }));
        expect(anchos.tarjeta).toBeLessThan(anchos.lista);
        expect(anchos.tarjeta).toBeGreaterThan(anchos.lista * 0.7);
    });
});

test.describe('teaser en el inicio', () => {
    test('enlaza a /small-business y deja los 3 artículos', async ({ page }) => {
        await page.goto('/index.html');
        const teaser = page.locator('section[aria-labelledby="home-sb-titulo"]');
        await expect(teaser.locator('h2')).toHaveText('IA para pequeñas y medianas empresas');
        await expect(teaser.locator('a[href="/small-business"]')).toHaveText('Conoce Forward34 for Small Business');
        const agenda = teaser.locator(`a[href="${NETLIFY}"]`);
        await expect(agenda).toHaveText('Agenda reunión online');
        expect(await agenda.getAttribute('target')).toBe('_blank');
        await expect(page.locator('.home-blog-lista li')).toHaveCount(3);
        await expect(page.locator('#site-header .btn-primary')).toHaveText('Hablemos');
        expect(leer('index.html')).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    });
});

test('sitemap y llms incluyen /small-business', () => {
    const sitemap = leer('sitemap.xml');
    expect(sitemap).toMatch(/<loc>https:\/\/forward34\.com\/small-business<\/loc>\s*<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    expect(leer('llms.txt')).toContain('https://forward34.com/small-business');
    expect(leer('llms-full.txt')).toContain('URL: https://forward34.com/small-business');
});
