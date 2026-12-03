/*
** File description:
** search.js
*/

import { esWcaId, buscarPersonas } from "./api.js";
import { obtenerNombrePais } from "./format.js";
import { t } from "./i18n.js";

const MAX_SUGERENCIAS = 10;
const MAX_RECIENTES = 5;
const CLAVE_RECIENTES = "cubestats-busquedas-recientes";

// ============================================================
// GESTIÓN DE HISTORIAL EN LOCALSTORAGE
// ============================================================

export function obtenerRecientes() {
    try {
        const guardados = JSON.parse(localStorage.getItem(CLAVE_RECIENTES));
        return Array.isArray(guardados) ? guardados : [];
    } catch {
        return [];
    }
}

export function guardarBusquedaReciente(persona) {
    if (!persona?.id) return;

    const actuales = obtenerRecientes().filter(item => item.id !== persona.id);

    const actualizado = [
        {
            id: persona.id,
            nombre: persona.nombre || persona.id,
            pais: persona.pais || ""
        },
        ...actuales
    ].slice(0, MAX_RECIENTES);

    try {
        localStorage.setItem(CLAVE_RECIENTES, JSON.stringify(actualizado));
    } catch {
        // Ignorar si localStorage está lleno o bloqueado
    }
}

export function eliminarBusquedaReciente(wcaId) {
    const filtrados = obtenerRecientes().filter(item => item.id !== wcaId);
    try {
        localStorage.setItem(CLAVE_RECIENTES, JSON.stringify(filtrados));
    } catch {
        // Ignorar
    }
}

// ============================================================
// MOSTRAR HISTORIAL RECIENTE AL ENFOCAR EL INPUT VACÍO
// ============================================================

export function mostrarRecientes(lista, alElegir) {
    lista.replaceChildren();

    const recientes = obtenerRecientes();
    if (recientes.length === 0) return;

    recientes.forEach(persona => {
        const item = document.createElement("li");
        item.className = "item-reciente";

        const botonElegir = document.createElement("button");
        botonElegir.type = "button";

        const pais = obtenerNombrePais(persona.pais);
        botonElegir.textContent =
            `🕒 ${persona.nombre} · ${persona.id}` +
            (pais ? ` · ${pais}` : "");

        botonElegir.addEventListener("click", () => {
            lista.replaceChildren();
            alElegir(persona.id);
        });

        const botonBorrar = document.createElement("button");
        botonBorrar.type = "button";
        botonBorrar.className = "btn-borrar-reciente";
        botonBorrar.textContent = "✕";
        botonBorrar.setAttribute("aria-label", "Eliminar");

        botonBorrar.addEventListener("click", evento => {
            evento.stopPropagation();
            eliminarBusquedaReciente(persona.id);
            mostrarRecientes(lista, alElegir);
        });

        item.appendChild(botonElegir);
        item.appendChild(botonBorrar);
        lista.appendChild(item);
    });
}

// ============================================================
// LISTA DE SUGERENCIAS DE LA API
// ============================================================

function mostrarSugerencias(lista, personas, alElegir) {
    lista.replaceChildren();

    personas.slice(0, MAX_SUGERENCIAS).forEach(persona => {
        const item = document.createElement("li");
        const boton = document.createElement("button");

        boton.type = "button";

        const pais = obtenerNombrePais(persona.pais) || t("pais_no_especificado");

        boton.textContent =
            `${persona.nombre} · ${persona.id}` +
            (persona.pais ? ` · ${pais}` : "");

        boton.addEventListener("click", () => {
            lista.replaceChildren();
            alElegir(persona.id);
        });

        item.appendChild(boton);
        lista.appendChild(item);
    });
}

// ============================================================
// PROCESAR LO QUE ESCRIBE EL USUARIO
// ============================================================

export async function procesarBusqueda(
    texto,
    { lista, mostrarMensaje, cargar }
) {
    lista.replaceChildren();

    const entrada = texto.trim();
    const comoId = entrada.toUpperCase();

    if (esWcaId(comoId)) {
        return cargar(comoId);
    }

    mostrarMensaje("buscando_por_nombre");

    let personas;

    try {
        personas = await buscarPersonas(entrada);
    } catch (error) {
        console.error(error);
        if (error.isI18n) {
            mostrarMensaje(error.message, error.context);
        } else {
            mostrarMensaje("error_buscar_personas_fallback");
        }
        return;
    }

    if (personas.length === 0) {
        mostrarMensaje("sin_resultados_nombre");
        return;
    }

    if (personas.length === 1) {
        return cargar(personas[0].id);
    }

    mostrarMensaje("multiples_resultados");
    mostrarSugerencias(lista, personas, cargar);
}
