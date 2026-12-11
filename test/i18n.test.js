// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../js/config.js", () => ({
    traducciones: {
        es: {
            saludo: "Hola",
            bienvenida: "Hola {nombre}",
            buscar: "Buscar aquí...",
            enviar: "Enviar",
            rondas: { Final: "Final" }
        },
        en: {
            saludo: "Hello",
            bienvenida: "Hello {nombre}",
            buscar: "Search here...",
            enviar: "Submit",
            rondas: { Final: "Finals" }
        }
    }
}));

describe("Sistema de internacionalización (i18n)", () => {
    let i18n;

    beforeEach(async () => {
        vi.resetModules();
        localStorage.clear();
        document.body.innerHTML = "";
        document.documentElement.lang = "";

        Object.defineProperty(navigator, "language", {
            value: "es-ES",
            configurable: true
        });

        i18n = await import("../js/i18n.js");
    });

    it("debe crear un ErrorI18n con su clave, contexto y marca", () => {
        const err = new i18n.ErrorI18n("error.red", { codigo: 500 });
        expect(err).toBeInstanceOf(Error);
        expect(err.message).toBe("error.red");
        expect(err.context).toEqual({ codigo: 500 });
        expect(err.isI18n).toBe(true);
    });

    it("debe detectar el idioma del navegador o usar 'es' como fallback", async () => {
        expect(i18n.obtenerIdiomaActual()).toBe("es");

        vi.resetModules();
        Object.defineProperty(navigator, "language", { value: "fr-FR", configurable: true });
        const i18nFallback = await import("../js/i18n.js");
        expect(i18nFallback.obtenerIdiomaActual()).toBe("es");
    });

    it("t() debe traducir claves simples, anidadas, variables y manejar fallbacks", () => {
        expect(i18n.t("saludo")).toBe("Hola");
        expect(i18n.t("rondas.Final")).toBe("Final");
        expect(i18n.t("bienvenida", { nombre: "Candela" })).toBe("Hola Candela");
        expect(i18n.t("claveInexistente")).toBe("claveInexistente");
        expect(i18n.t("grupo.claveInexistente")).toBe("claveInexistente");
    });

    it("aplicarMensajeI18n() debe escribir atributos en el DOM y limpiarlos si no hay clave", () => {
        const div = document.createElement("div");

        i18n.aplicarMensajeI18n(div, "bienvenida", { nombre: "Candela" });
        expect(div.getAttribute("data-i18n-msg")).toBe("bienvenida");
        expect(div.getAttribute("data-i18n-vars")).toBe('{"nombre":"Candela"}');
        expect(div.textContent).toBe("Hola Candela");

        i18n.aplicarMensajeI18n(div);
        expect(div.hasAttribute("data-i18n-msg")).toBe(false);
        expect(div.hasAttribute("data-i18n-vars")).toBe(false);
        expect(div.textContent).toBe("");
    });

    it("cambiarIdioma() debe actualizar todo el DOM, localStorage y botones activos", () => {
        document.body.innerHTML = `
            <p id="texto" data-i18n="saludo"></p>
            <input id="input-txt" data-i18n-placeholder="buscar" />
            <input id="input-btn" type="submit" data-i18n="enviar" />
            <div id="dinamico"></div>
            <button id="btn-es"></button>
            <button id="btn-en"></button>
        `;

        const dinamico = document.getElementById("dinamico");
        i18n.aplicarMensajeI18n(dinamico, "bienvenida", { nombre: "Candela" });

        i18n.cambiarIdioma("en");

        expect(i18n.obtenerIdiomaActual()).toBe("en");
        expect(localStorage.getItem("cubestats-idioma")).toBe("en");
        expect(document.documentElement.lang).toBe("en");

        expect(document.getElementById("texto").textContent).toBe("Hello");
        expect(document.getElementById("input-txt").placeholder).toBe("Search here...");
        expect(document.getElementById("input-btn").value).toBe("Submit");
        expect(dinamico.textContent).toBe("Hello Candela");

        expect(document.getElementById("btn-en").classList.contains("activo")).toBe(true);
        expect(document.getElementById("btn-es").classList.contains("activo")).toBe(false);
    });

    it("inicializarIdioma() debe conectar los clics de los botones", () => {
        document.body.innerHTML = `
            <button id="btn-es"></button>
            <button id="btn-en"></button>
        `;

        i18n.inicializarIdioma();
        expect(i18n.obtenerIdiomaActual()).toBe("es");

        document.getElementById("btn-en").click();
        expect(i18n.obtenerIdiomaActual()).toBe("en");
    });
});
