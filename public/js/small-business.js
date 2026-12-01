/*
 * Forward34 for Small Business — bloque «¿Te pasa esto?»
 *
 * Pestañas para cambiar de grupo y, en celular, un carrusel con flechas y
 * puntos. Todo el texto ya está en el HTML: sin este script se ven los dos
 * grupos completos, uno debajo del otro. Sin desplazamiento automático.
 */
(function () {
    'use strict';

    var bloque = document.getElementById('te-pasa-esto');
    if (!bloque) return;

    var movil = window.matchMedia('(max-width: 768px)');
    var sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');

    /* ---------------- Pestañas (patrón WAI-ARIA, activación automática) ---------------- */
    var tabs = Array.prototype.slice.call(bloque.querySelectorAll('[role="tab"]'));
    var carruseles = [];

    function activar(tab, enfocar) {
        tabs.forEach(function (t) {
            var sel = t === tab;
            var panel = document.getElementById(t.getAttribute('aria-controls'));
            t.setAttribute('aria-selected', sel ? 'true' : 'false');
            t.tabIndex = sel ? 0 : -1;
            if (panel) panel.hidden = !sel;
        });
        if (enfocar) tab.focus();
        carruseles.forEach(function (c) { c.actualizar(); });
    }

    tabs.forEach(function (tab, i) {
        var panel = document.getElementById(tab.getAttribute('aria-controls'));
        if (panel) {
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', tab.id);
        }
        tab.addEventListener('click', function () { activar(tab, false); });
        tab.addEventListener('keydown', function (e) {
            var destino = null;
            if (e.key === 'ArrowRight') destino = tabs[(i + 1) % tabs.length];
            else if (e.key === 'ArrowLeft') destino = tabs[(i - 1 + tabs.length) % tabs.length];
            else if (e.key === 'Home') destino = tabs[0];
            else if (e.key === 'End') destino = tabs[tabs.length - 1];
            if (destino) {
                e.preventDefault();
                activar(destino, true);
            }
        });
    });

    /* ---------------- Carrusel (solo en celular) ---------------- */
    function crearBoton(clase, etiqueta, texto) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = clase;
        b.setAttribute('aria-label', etiqueta);
        if (texto) {
            var s = document.createElement('span');
            s.setAttribute('aria-hidden', 'true');
            s.textContent = texto;
            b.appendChild(s);
        }
        return b;
    }

    Array.prototype.forEach.call(bloque.querySelectorAll('.sb-tarjetas'), function (lista) {
        var tarjetas = Array.prototype.slice.call(lista.children);
        var total = tarjetas.length;
        var grupo = lista.getAttribute('aria-label') || '';
        var actual = 0;

        var controles = document.createElement('div');
        controles.className = 'sb-controles';
        var anterior = crearBoton('sb-flecha', 'Tarjeta anterior', '←');
        var siguiente = crearBoton('sb-flecha', 'Tarjeta siguiente', '→');
        var puntos = document.createElement('div');
        puntos.className = 'sb-puntos';
        var estado = document.createElement('span');
        estado.className = 'visually-hidden';
        estado.setAttribute('aria-live', 'polite');

        var botonesPunto = tarjetas.map(function (_, i) {
            var p = crearBoton('sb-punto', 'Tarjeta ' + (i + 1) + ' de ' + total, '');
            p.addEventListener('click', function () { ir(i); });
            puntos.appendChild(p);
            return p;
        });

        controles.appendChild(anterior);
        controles.appendChild(puntos);
        controles.appendChild(siguiente);
        controles.appendChild(estado);
        lista.parentNode.insertBefore(controles, lista.nextSibling);

        function ir(i) {
            i = Math.max(0, Math.min(total - 1, i));
            var izquierda = tarjetas[i].offsetLeft - tarjetas[0].offsetLeft;
            lista.scrollTo({ left: izquierda, behavior: sinMovimiento.matches ? 'auto' : 'smooth' });
            marcar(i, true);
        }

        function marcar(i, anunciar) {
            actual = i;
            botonesPunto.forEach(function (p, j) {
                if (j === i) p.setAttribute('aria-current', 'true');
                else p.removeAttribute('aria-current');
            });
            anterior.disabled = i === 0;
            siguiente.disabled = i === total - 1;
            if (anunciar) estado.textContent = grupo + ': tarjeta ' + (i + 1) + ' de ' + total;
        }

        function cercana() {
            var base = tarjetas[0].offsetLeft;
            var mejor = 0;
            var dist = Infinity;
            tarjetas.forEach(function (t, i) {
                var d = Math.abs(t.offsetLeft - base - lista.scrollLeft);
                if (d < dist) { dist = d; mejor = i; }
            });
            // Al final del recorrido, la última tarjeta cuenta como la actual.
            if (lista.scrollLeft + lista.clientWidth >= lista.scrollWidth - 2) mejor = total - 1;
            return mejor;
        }

        anterior.addEventListener('click', function () { ir(actual - 1); });
        siguiente.addEventListener('click', function () { ir(actual + 1); });

        var espera = null;
        lista.addEventListener('scroll', function () {
            clearTimeout(espera);
            espera = setTimeout(function () {
                var i = cercana();
                if (i !== actual) marcar(i, true);
            }, 80);
        }, { passive: true });

        function actualizar() {
            if (movil.matches) {
                // La lista se puede enfocar y recorrer con las flechas del teclado.
                lista.tabIndex = 0;
                marcar(cercana(), false);
            } else {
                lista.removeAttribute('tabindex');
            }
        }

        carruseles.push({ actualizar: actualizar });
        actualizar();
    });

    if (movil.addEventListener) movil.addEventListener('change', function () {
        carruseles.forEach(function (c) { c.actualizar(); });
    });

    if (tabs.length) activar(tabs[0], false);
})();
