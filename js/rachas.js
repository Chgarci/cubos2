/*
** File description:
** rachas.js
*/

import { obtenerCompetidor, obtenerFechas, obtenerNombreTorneo } from "./api.js";
import { calcularRachas } from "./streak.js";
import { procesarBusqueda, guardarBusquedaReciente, mostrarRecientes } from "./search.js";
import {
    obtenerNombreEvento,
    formatearTiempoWCA
} from "./format.js";
import { inicializarIdioma, obtenerIdiomaActual, t, aplicarMensajeI18n } from "./i18n.js";

inicializarIdioma();

const botonBuscar = document.getElementById("buscarBtn");
const campoWcaId = document.getElementById("wcaIdInput");

const mensaje = document.getElementById("mensaje");
const resultado = document.getElementById("resultado");
const sugerencias = document.getElementById("sugerencias");

const tablaRachas = document.getElementById("tablaRachas");

function mostrarMensaje(clave = "", variables = {}) {
    aplicarMensajeI18n(mensaje, clave, variables);
}

botonBuscar.addEventListener("click", buscarRachas);

campoWcaId.addEventListener("focus", () => {
    if (!campoWcaId.value.trim()) {
        mostrarRecientes(sugerencias, cargarRachas);
    }
});

campoWcaId.addEventListener("input", () => {
    if (!campoWcaId.value.trim()) {
        mostrarRecientes(sugerencias, cargarRachas);
    }
});

campoWcaId.addEventListener("keydown", evento => {
    if (evento.key === "Enter") {
        buscarRachas();
    }
});

document.addEventListener("click", evento => {
    if (sugerencias && !evento.target.closest(".buscador, .sugerencias")) {
        sugerencias.replaceChildren();
    }
});

async function buscarRachas() {
    const texto = campoWcaId.value.trim();

    sugerencias.replaceChildren();

    if (!texto) {
        mostrarMensaje("escribe_id_o_nombre");
        resultado.hidden = true;
        return;
    }

    resultado.hidden = true;

    await procesarBusqueda(texto, {
        lista: sugerencias,
        mostrarMensaje,
        cargar: cargarRachas
    });
}

async function cargarRachas(wcaId) {
    campoWcaId.value = wcaId;

    mostrarMensaje("buscando");
    resultado.hidden = true;

    try {
        const data = await obtenerCompetidor(wcaId);
        const ids = Object.keys(data.results || {});

        if (ids.length === 0) {
            mostrarMensaje("competidor_sin_resultados");
            return;
        }

        mostrarMensaje("cargando_fechas", { hechas: 0, total: ids.length });

        const fechas = await obtenerFechas(
            ids,
            hechas => {
                mostrarMensaje("cargando_fechas", { hechas, total: ids.length });
            }
        );

        const competiciones = ordenarCronologicamente(data.results, fechas);

        await mostrarRachas(data, calcularRachas(competiciones));

        guardarBusquedaReciente({
            id: data.id || wcaId,
            nombre: data.name,
            pais: data.countryId || data.country
        });

        mostrarMensaje();
    } catch (error) {
        console.error(error);
        resultado.hidden = true;

        if (error.isI18n) {
            mostrarMensaje(error.message, error.context);
        } else {
            mostrarMensaje("error_cargar_competidor_fallback");
        }
    }
}

function ordenarCronologicamente(results, fechas) {
    const lista = Object.keys(results)
        .reverse()
        .map(id => ({
            id,
            fecha: fechas[id] || "",
            categorias: results[id]
        }));

    if (lista.every(competicion => competicion.fecha)) {
        lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
    }

    return lista;
}

function formatearFecha(fecha) {
    if (!fecha) {
        return "-";
    }

    const idioma = obtenerIdiomaActual();
    const mapaLocales = {
        es: "es-ES",
        en: "en-US"
    };

    const locale = mapaLocales[idioma] || "es-ES";

    return new Date(fecha + "T00:00:00").toLocaleDateString(
        locale,
        { year: "numeric", month: "short", day: "numeric" }
    );
}

async function describirRango(primera, ultima) {
    const nombrePrimera = await obtenerNombreTorneo(primera.id);

    if (primera.id === ultima.id) {
        return nombrePrimera;
    }

    const nombreUltima = await obtenerNombreTorneo(ultima.id);
    return `${nombrePrimera} → ${nombreUltima}`;
}

function textoCompeticiones(n) {
    return n === 1 ? t("competicion_singular") : t("competicion_plural");
}

async function mostrarRachas(data, rachas) {
    const { detalle, actual, maxima } = rachas;
    const total = detalle.length;

    document.getElementById("nombre").textContent = data.name || "Sin nombre";
    document.getElementById("wcaId").textContent = data.id || "-";
    document.getElementById("totalCompeticiones").textContent = total;

    document.getElementById("rachaActual").textContent = actual;
    document.getElementById("unidadActual").textContent = textoCompeticiones(actual);
    document.getElementById("detalleActual").textContent =
        actual > 0
            ? await describirRango(detalle[total - actual], detalle[total - 1])
            : t("sin_racha_activa");

    document.getElementById("rachaMaxima").textContent = maxima.longitud;
    document.getElementById("unidadMaxima").textContent = textoCompeticiones(maxima.longitud);
    document.getElementById("detalleMaxima").textContent =
        maxima.longitud > 0
            ? await describirRango(detalle[maxima.inicio], detalle[maxima.fin])
            : t("nunca_pr");

    await construirTabla(rachas);

    resultado.hidden = false;
}

function crear(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);

    if (clase) {
        elemento.className = clase;
    }

    if (texto !== undefined) {
        elemento.textContent = texto;
    }

    return elemento;
}

async function construirTabla({ detalle, actual, maxima }) {
    tablaRachas.replaceChildren();

    const total = detalle.length;

    const nombresResueltos = await Promise.all(
        detalle.map(comp => obtenerNombreTorneo(comp.id))
    );

    const fragmento = document.createDocumentFragment();

    for (let i = total - 1; i >= 0; i--) {
        const competicion = detalle[i];
        const fila = document.createElement("tr");

        if (i >= maxima.inicio && i <= maxima.fin) {
            fila.classList.add("fila-racha-max");
        }

        if (actual > 0 && i >= total - actual) {
            fila.classList.add("fila-racha-actual");
        }

        fila.appendChild(
            crear("td", "", nombresResueltos[i])
        );

        fila.appendChild(
            crear("td", "celda-fecha", formatearFecha(competicion.fecha))
        );

        const celdaPRs = document.createElement("td");

        if (competicion.prs.length === 0) {
            celdaPRs.appendChild(
                crear("span", "sin-pr", t("sin_pr"))
            );
        } else {
            competicion.prs.forEach(pr => {
                const tipo = pr.tipo === "single" ? t("single_corto") : t("average_corto");
                const sufijoEmpate = pr.empate ? t("pr_empate_sufijo") : "";

                const texto =
                    `${obtenerNombreEvento(pr.evento)} · ${tipo} ` +
                    formatearTiempoWCA(pr.valor, pr.evento, pr.tipo) +
                    sufijoEmpate;

                celdaPRs.appendChild(
                    crear(
                        "span",
                        `pr-etiqueta pr-${pr.tipo}` +
                            (pr.empate ? " pr-empate" : ""),
                        texto
                    )
                );
            });
        }

        fila.appendChild(celdaPRs);

        const totalSingles = competicion.prs.filter(pr => pr.tipo === "single").length;
        const totalAverages = competicion.prs.filter(pr => pr.tipo === "average").length;

        fila.appendChild(
            crear("td", "celda-numero numero-single", totalSingles || "-")
        );

        fila.appendChild(
            crear("td", "celda-numero numero-average", totalAverages || "-")
        );

        fila.appendChild(
            crear("td", "celda-racha", competicion.racha || "-")
        );

        fragmento.appendChild(fila);
    }

    tablaRachas.appendChild(fragmento);
}
