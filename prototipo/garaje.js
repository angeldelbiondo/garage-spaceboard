"use strict";

const claveAnterior = "garage-spaceboard-registros-v1";
const clave = "garage-spaceboard-registros-v2";
const claveInicio = "garage-spaceboard-inicio-v2";
const cargaGuiada = { id: "primera-carga-ejemplo", tipo: "combustible", detalle: "Carga de ejemplo", monto: 27.50, km: null };
const plan = { anterior: 122000, objetivo: 127000 };
const tipos = {
  combustible: { nombre: "Combustible", marca: "C" },
  servicio: { nombre: "Servicio", marca: "S" },
  pieza: { nombre: "Pieza", marca: "P" },
  falla: { nombre: "Falla", marca: "F" },
  viaje: { nombre: "Viaje", marca: "V" },
  odometro: { nombre: "Kilometraje", marca: "K" },
  recordatorio: { nombre: "Recordatorio", marca: "R" },
  reparacion: { nombre: "Reparación", marca: "R" },
};
const ejemplo = [
  { id: "carga", tipo: "combustible", detalle: "Carga de gasolina", monto: 32.50, km: 124680 },
  { id: "pieza", tipo: "pieza", detalle: "Filtro de aire", monto: 24, km: 124410 },
  { id: "servicio", tipo: "servicio", detalle: "Rotación de llantas", monto: 16, km: 123950 },
];
const idsEjemplo = new Set([cargaGuiada.id, ...ejemplo.map((registro) => registro.id)]);
const el = (id) => document.getElementById(id);
const numero = new Intl.NumberFormat("es-PA");
const moneda = new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });
const fechaCorta = new Intl.DateTimeFormat("es-PA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const editor = el("editor");
const formulario = el("formulario");
const selectorRegistro = el("selector-registro");
let vistaActual = "garaje";
let registros = [];
let viendoEjemplo = false;
let practicaHecha = false;
let filtro = "todos";
let registroEnEdicion;
let origen;
let historialIlegible = false;
let avisoGuardado;
let inicioVisto = false;

try {
  const actuales = localStorage.getItem(clave);
  const guardados = actuales ?? localStorage.getItem(claveAnterior);
  inicioVisto = localStorage.getItem(claveInicio) === "visto";
  if (guardados !== null) {
    const datos = JSON.parse(guardados);
    if (!Array.isArray(datos) || !datos.every((r) => r && Object.hasOwn(tipos, r.tipo) &&
        typeof r.id === "string" && typeof r.detalle === "string" && (r.km === null || Number.isInteger(r.km)) &&
        (r.monto === null || Number.isFinite(r.monto)) &&
        (r.fecha == null || (typeof r.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.fecha) &&
          new Date(r.fecha).toJSON()?.slice(0, 10) === r.fecha)))) throw new Error("Historial inválido");
    // V1 mezclaba datos personales y de demostración. Los IDs fijos pertenecían al ejemplo.
    registros = actuales === null ? datos.filter((registro) => !idsEjemplo.has(registro.id)) : datos;
  }
} catch {
  historialIlegible = true;
}

function fechaLocal() {
  const hoy = new Date();
  return [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()].map((valor) => String(valor).padStart(2, "0")).join("-");
}

function dibujarLista(lista, entradas) {
  lista.replaceChildren();
  for (const registro of entradas) {
    const fila = el("fila").content.cloneNode(true);
    const boton = fila.querySelector("button");
    fila.querySelector(".icono").textContent = tipos[registro.tipo].marca;
    fila.querySelector("strong").textContent = registro.detalle;
    const datos = [tipos[registro.tipo].nombre];
    if (registro.fecha) datos.push(fechaCorta.format(new Date(registro.fecha)));
    if (registro.km !== null) datos.push(numero.format(registro.km) + " km");
    fila.querySelector("small").textContent = datos.join(" · ");
    fila.querySelector(".registro-monto").textContent = registro.monto === null ? "" : moneda.format(registro.monto);
    if (viendoEjemplo) {
      const filaEjemplo = document.createElement("div");
      filaEjemplo.className = boton.className;
      boton.querySelector(".flecha").remove();
      filaEjemplo.append(...boton.childNodes);
      boton.replaceWith(filaEjemplo);
    } else {
      boton.dataset.registro = registro.id;
      boton.setAttribute("aria-label", "Editar " + registro.detalle);
      boton.addEventListener("click", () => abrirEditor(registro));
    }
    lista.append(fila);
  }
}

function dibujar() {
  const entradas = viendoEjemplo
    ? (practicaHecha ? [cargaGuiada, ...ejemplo] : ejemplo)
    : [...registros].sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
  const actividad = entradas.filter((r) => r.tipo !== "recordatorio");
  const km = actividad.find((registro) => registro.km !== null)?.km;
  el("lectura").hidden = km == null;
  el("odometro").textContent = km == null ? "" : numero.format(km);
  if (viendoEjemplo) {
    el("distancia").textContent = "Faltan " + numero.format(plan.objetivo - km) + " km · Meta del ejemplo";
    el("progreso").value = km - plan.anterior;
  }
  const ilegible = !viendoEjemplo && historialIlegible;
  const total = entradas.reduce((suma, r) => r.tipo === "combustible" && r.monto !== null ? suma + Math.round(r.monto * 100) : suma, 0);
  el("combustible").textContent = ilegible ? "—" : moneda.format(total / 100);
  el("ultimo-cambio").textContent = ilegible ? "—" : actividad.find((r) => ["pieza", "servicio", "reparacion"].includes(r.tipo))?.detalle ?? "Por registrar";
  el("sin-actividad").hidden = ilegible || actividad.length > 0;
  el("error-historial").hidden = !ilegible;
  dibujarLista(el("recientes"), actividad.slice(0, 3));
  const visibles = filtro === "todos" ? actividad : actividad.filter((r) => r.tipo === filtro);
  el("sin-registros").hidden = ilegible || visibles.length > 0;
  dibujarLista(el("lista"), visibles);
  const viajes = entradas.filter((r) => r.tipo === "viaje");
  const recordatorios = entradas.filter((r) => r.tipo === "recordatorio").reverse();
  dibujarLista(el("lista-viajes"), viajes);
  dibujarLista(el("lista-recordatorios"), recordatorios);
  el("sin-viajes").hidden = ilegible || viajes.length > 0;
  el("sin-recordatorios").hidden = ilegible || recordatorios.length > 0;
}

function ajustarFormulario() {
  const tipo = el("tipo").value;
  const esCarga = tipo === "combustible";
  const esKm = tipo === "odometro";
  const esRecordatorio = tipo === "recordatorio";
  const campoMonto = el("campo-monto");
  el("campo-titulo").hidden = esCarga || esKm;
  el("detalle").required = !esCarga && !esKm;
  el("detalle").placeholder = tipo === "viaje" ? "Ej. De casa a El Valle" : esRecordatorio ? "Ej. Revisar las llantas" : "Ej. Cambio de filtro de aire";
  el("monto").required = esCarga;
  campoMonto.hidden = esKm || esRecordatorio || tipo === "viaje";
  el("monto").disabled = campoMonto.hidden;
  if (esCarga) el("datos-opcionales").before(campoMonto);
  else el("monto-opcional").append(campoMonto);
  el("km").required = esKm;
  el("campo-km").hidden = esRecordatorio;
  el("km").disabled = esRecordatorio;
  el("fecha").required = esRecordatorio;
  el("etiqueta-fecha").textContent = esRecordatorio ? "¿Para qué fecha?" : "Fecha del registro";
  el("datos-opcionales").append(el("campo-fecha"), el("campo-km"));
  if (esKm) el("datos-opcionales").before(el("campo-km"));
  if (esRecordatorio) el("datos-opcionales").before(el("campo-fecha"));
  el("datos-opcionales").hidden = esRecordatorio;
  el("ayuda-registro").hidden = !esRecordatorio && tipo !== "viaje";
  el("ayuda-registro").textContent = esRecordatorio ? "Se guardará en Recordatorios. Este boceto aún no envía notificaciones." : "Guarda el recorrido por su nombre. El GPS aún no está disponible.";
}

function mostrarConfirmacion(mensaje) {
  clearTimeout(avisoGuardado);
  el("estado").textContent = mensaje;
  avisoGuardado = setTimeout(() => { el("estado").textContent = ""; }, 4000);
}

function abrirEditor(registro, tipoNuevo) {
  origen = tipoNuevo ? el("registrar") : document.activeElement;
  registroEnEdicion = registro;
  formulario.reset();
  el("error").textContent = "";
  el("tipo").value = registro?.tipo ?? tipoNuevo ?? "combustible";
  el("titulo-editor").textContent = registro ? "Editar registro" : tipos[el("tipo").value].nombre;
  el("tipo").hidden = !registro;
  document.querySelector('label[for="tipo"]').hidden = !registro;
  el("detalle").value = registro?.tipo === "combustible" ? "" : registro?.detalle ?? "";
  el("monto").value = registro?.monto ?? "";
  el("km").value = registro?.km ?? "";
  el("fecha").value = registro ? registro.fecha ?? "" : fechaLocal();
  el("datos-opcionales").open = registro?.km != null || (registro?.tipo !== "combustible" && registro?.monto != null);
  ajustarFormulario();
  editor.showModal();
}

function mostrarVista(vista) {
  vistaActual = vista;
  for (const nombre of ["garaje", "historial", "rutas", "recordatorios", "ia"]) el(nombre).hidden = nombre !== vista;
  document.querySelectorAll("nav [data-vista]").forEach((item) => {
    if (item.dataset.vista === (vista === "historial" ? "garaje" : vista)) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
  el("titulo-" + vista).focus({ preventScroll: true });
}
document.querySelectorAll("[data-vista]").forEach((boton) => boton.addEventListener("click", () => mostrarVista(boton.dataset.vista)));
document.querySelectorAll("[data-filtro]").forEach((boton) => boton.addEventListener("click", () => {
  filtro = boton.dataset.filtro;
  document.querySelectorAll("[data-filtro]").forEach((item) => item.setAttribute("aria-pressed", String(item === boton)));
  dibujar();
}));
el("registrar").addEventListener("click", () => selectorRegistro.showModal());
el("cerrar-selector").addEventListener("click", () => selectorRegistro.close());
selectorRegistro.addEventListener("close", () => { if (!editor.open) el("registrar").focus(); });
document.querySelectorAll("[data-registrar]").forEach((boton) => boton.addEventListener("click", () => {
  selectorRegistro.close();
  abrirEditor(null, boton.dataset.registrar);
}));
el("tipo").addEventListener("change", ajustarFormulario);
document.querySelectorAll("[data-cerrar]").forEach((boton) => boton.addEventListener("click", () => editor.close()));
editor.addEventListener("close", () => {
  const vista = el(vistaActual);
  const fila = registroEnEdicion && vista.querySelector(`[data-registro="${CSS.escape(registroEnEdicion.id)}"]`);
  (origen?.isConnected ? origen : fila || el("registrar")).focus();
});
formulario.addEventListener("invalid", (evento) => {
  if (el("datos-opcionales").contains(evento.target)) el("datos-opcionales").open = true;
}, true);

function guardar(nuevos, aviso) {
  if (historialIlegible) {
    aviso.textContent = "El historial guardado no está disponible. Para protegerlo, esta sesión no puede reemplazarlo.";
    return false;
  }
  try {
    localStorage.setItem(clave, JSON.stringify(nuevos));
  } catch {
    aviso.textContent = "El navegador no pudo guardar el registro. Puedes volver a intentarlo.";
    return false;
  }
  registros = nuevos;
  dibujar();
  return true;
}

function mostrarPaso(paso) {
  for (const pantalla of el("inicio").querySelectorAll(".paso")) pantalla.hidden = pantalla.id !== paso;
  el(paso).querySelector("h1").focus();
}

function entrar(modo, enfocar = true) {
  viendoEjemplo = modo === "ejemplo";
  el("inicio").hidden = true;
  el("app").hidden = false;
  el("carro-ejemplo").hidden = !viendoEjemplo;
  el("carro-personal").hidden = viendoEjemplo;
  el("modelo").hidden = !viendoEjemplo;
  el("titulo-garaje").textContent = viendoEjemplo ? "Garaje de ejemplo" : "Mi garaje";
  el("titulo-historial").textContent = viendoEjemplo ? "Historial de ejemplo" : "Historial";
  el("cambiar-garaje").textContent = viendoEjemplo ? "Ir a mi garaje" : "Ver ejemplo";
  el("servicio-ejemplo").hidden = !viendoEjemplo;
  el("registrar").hidden = viendoEjemplo;
  el("registrar").parentElement.hidden = viendoEjemplo;
  mostrarConfirmacion("");
  mostrarVista("garaje");
  el("app").querySelector('[data-filtro="todos"]').click();
  if (enfocar) el("titulo-garaje").focus();
}

el("empezar").addEventListener("click", () => mostrarPaso("practica"));
el("volver").addEventListener("click", () => mostrarPaso("bienvenida"));
el("guardar-ejemplo").addEventListener("click", () => {
  practicaHecha = true;
  mostrarPaso("resultado");
});
function elegirGaraje(modo) {
  if (modo === "personal") {
    try { localStorage.setItem(claveInicio, "visto"); } catch { /* La visita puede continuar sin persistir la preferencia. */ }
  }
  entrar(modo);
}
document.querySelectorAll("[data-entrar]").forEach((boton) => boton.addEventListener("click", () => elegirGaraje(boton.dataset.entrar)));
el("cambiar-garaje").addEventListener("click", () => elegirGaraje(viendoEjemplo ? "personal" : "ejemplo"));

formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const tipo = el("tipo").value;
  const detalle = tipo === "combustible" ? "Carga de gasolina" : tipo === "odometro" ? "Lectura del odómetro" : el("detalle").value.trim();
  if (!detalle) {
    el("error").textContent = "Escribe un detalle para poder encontrar este registro después.";
    el("detalle").focus();
    return;
  }
  const registro = {
    id: registroEnEdicion?.id ?? String(Date.now()),
    tipo, detalle,
    monto: el("campo-monto").hidden || el("monto").value === "" ? null : el("monto").valueAsNumber,
    km: tipo === "recordatorio" || el("km").value === "" ? null : el("km").valueAsNumber,
    fecha: el("fecha").value || null,
  };
  const nuevos = registroEnEdicion
    ? registros.map((item) => item.id === registro.id ? registro : item)
    : [registro, ...registros];
  if (!guardar(nuevos, el("error"))) return;
  if (!registroEnEdicion && filtro !== "todos" && filtro !== tipo) document.querySelector('[data-filtro="todos"]').click();
  editor.close();
  const destino = tipo === "viaje" ? "rutas" : tipo === "recordatorio" ? "recordatorios" : "historial";
  if (!registroEnEdicion && (destino !== "historial" || !["garaje", "historial"].includes(vistaActual))) mostrarVista(destino);
  mostrarConfirmacion(registroEnEdicion ? "Cambios guardados." : tipo === "recordatorio" ? "¡Anotado! Lo encontrarás en Recordatorios." : tipo === "viaje" ? "¡Viaje guardado! Ya está en Rutas." : "Registro guardado en el historial.");
});

if (inicioVisto && !new URLSearchParams(location.search).has("inicio")) entrar("personal", false);
