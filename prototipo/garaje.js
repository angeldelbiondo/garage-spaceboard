"use strict";

const clave = "garage-spaceboard-registros-v1";
const plan = { anterior: 122000, objetivo: 127000 };
const tipos = {
  combustible: { nombre: "Combustible", marca: "C" },
  servicio: { nombre: "Servicio", marca: "S" },
  pieza: { nombre: "Pieza", marca: "P" },
  falla: { nombre: "Falla", marca: "F" },
};
const ejemplo = [
  { id: "carga", tipo: "combustible", detalle: "Carga de gasolina", monto: 32.50, km: 124680 },
  { id: "pieza", tipo: "pieza", detalle: "Filtro de aire", monto: 24, km: 124410 },
  { id: "servicio", tipo: "servicio", detalle: "Rotación de llantas", monto: 16, km: 123950 },
];
const el = (id) => document.getElementById(id);
const numero = new Intl.NumberFormat("es-PA");
const moneda = new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });
const editor = el("editor");
const formulario = el("formulario");
let registros = ejemplo;
let filtro = "todos";
let registroEnEdicion;
let origen;
let historialIlegible = false;
let avisoGuardado;

try {
  const guardados = localStorage.getItem(clave);
  if (guardados) {
    const datos = JSON.parse(guardados);
    if (!Array.isArray(datos) || !datos.every((r) => r && Object.hasOwn(tipos, r.tipo) &&
        typeof r.detalle === "string" && Number.isInteger(r.km) &&
        (r.monto === null || Number.isFinite(r.monto)))) throw new Error("Historial inválido");
    registros = datos;
  }
} catch {
  historialIlegible = true;
  el("estado").textContent = "No se pudo recuperar el historial del navegador. Se muestran los datos de ejemplo.";
}

function dibujarLista(lista, entradas) {
  lista.replaceChildren();
  for (const registro of entradas) {
    const fila = el("fila").content.cloneNode(true);
    const boton = fila.querySelector("button");
    fila.querySelector(".icono").textContent = tipos[registro.tipo].marca;
    fila.querySelector("strong").textContent = registro.detalle;
    fila.querySelector("small").textContent = tipos[registro.tipo].nombre + " · " + numero.format(registro.km) + " km";
    fila.querySelector(".registro-monto").textContent = registro.monto === null ? "" : moneda.format(registro.monto);
    boton.setAttribute("aria-label", "Editar " + registro.detalle);
    boton.addEventListener("click", () => abrirEditor(registro));
    lista.append(fila);
  }
}

function dibujar() {
  const km = Math.max(124680, ...registros.map((r) => r.km));
  const distancia = plan.objetivo - km;
  el("odometro").textContent = numero.format(km);
  el("distancia").textContent = distancia > 0
    ? "Faltan " + numero.format(distancia) + " km · Meta del ejemplo"
    : distancia === 0 ? "Llegaste al kilometraje de la meta del ejemplo."
    : "Pasaste la meta del ejemplo por " + numero.format(-distancia) + " km.";
  el("progreso").value = Math.max(0, Math.min(km, plan.objetivo) - plan.anterior);
  const combustible = registros.filter((r) => r.tipo === "combustible" && r.monto !== null);
  el("combustible").textContent = moneda.format(combustible.reduce((total, r) => total + r.monto, 0));
  el("ultimo-cambio").textContent = registros.find((r) => r.tipo === "pieza" || r.tipo === "servicio")?.detalle ?? "Por registrar";
  dibujarLista(el("recientes"), registros.slice(0, 3));
  const visibles = filtro === "todos" ? registros : registros.filter((r) => r.tipo === filtro);
  el("sin-registros").hidden = visibles.length > 0;
  dibujarLista(el("lista"), visibles);
}

function ajustarFormulario() {
  const esCarga = el("tipo").value === "combustible";
  el("campo-titulo").hidden = esCarga;
  el("detalle").required = !esCarga;
  el("monto").required = esCarga;
}

function mostrarConfirmacion(mensaje) {
  clearTimeout(avisoGuardado);
  el("estado").textContent = mensaje;
  avisoGuardado = setTimeout(() => { el("estado").textContent = ""; }, 4000);
}

function abrirEditor(registro) {
  origen = document.activeElement;
  registroEnEdicion = registro;
  formulario.reset();
  el("error").textContent = "";
  el("titulo-editor").textContent = registro ? "Editar registro" : "Nuevo registro";
  el("tipo").value = registro?.tipo ?? (filtro === "todos" ? "combustible" : filtro);
  el("detalle").value = registro?.tipo === "combustible" ? "" : registro?.detalle ?? "";
  el("monto").value = registro?.monto ?? "";
  el("km").value = registro?.km ?? "";
  ajustarFormulario();
  editor.showModal();
}

document.querySelectorAll("[data-vista]").forEach((boton) => boton.addEventListener("click", () => {
  const vista = boton.dataset.vista;
  el("garaje").hidden = vista !== "garaje";
  el("historial").hidden = vista !== "historial";
  document.querySelectorAll("nav [data-vista]").forEach((item) => {
    if (item.dataset.vista === vista) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
}));
document.querySelectorAll("[data-filtro]").forEach((boton) => boton.addEventListener("click", () => {
  filtro = boton.dataset.filtro;
  document.querySelectorAll("[data-filtro]").forEach((item) => item.setAttribute("aria-pressed", String(item === boton)));
  dibujar();
}));
el("registrar").addEventListener("click", () => abrirEditor());
el("tipo").addEventListener("change", ajustarFormulario);
document.querySelectorAll("[data-cerrar]").forEach((boton) => boton.addEventListener("click", () => editor.close()));
editor.addEventListener("close", () => (origen?.isConnected ? origen : el("registrar")).focus());

formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const tipo = el("tipo").value;
  const detalle = tipo === "combustible" ? "Carga de gasolina" : el("detalle").value.trim();
  if (!detalle) {
    el("error").textContent = "Escribe un detalle para poder encontrar este registro después.";
    el("detalle").focus();
    return;
  }
  const registro = {
    id: registroEnEdicion?.id ?? String(Date.now()),
    tipo, detalle,
    monto: el("monto").value === "" ? null : el("monto").valueAsNumber,
    km: el("km").valueAsNumber,
  };
  const nuevos = registroEnEdicion
    ? registros.map((item) => item.id === registro.id ? registro : item)
    : [registro, ...registros];
  if (historialIlegible) {
    el("error").textContent = "El historial guardado no está disponible. Para protegerlo, esta sesión no puede reemplazarlo.";
    return;
  }
  try {
    localStorage.setItem(clave, JSON.stringify(nuevos));
  } catch {
    el("error").textContent = "El navegador no pudo guardar el registro. Tus datos siguen en el formulario.";
    return;
  }
  registros = nuevos;
  dibujar();
  editor.close();
  mostrarConfirmacion(registroEnEdicion ? "Cambios guardados." : "Registro guardado en el historial.");
});

dibujar();
