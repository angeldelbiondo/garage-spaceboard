import { useCallback, useEffect, useRef, useState } from "react";
import type { LocationSubscription } from "expo-location";
import { AppState } from "react-native";
import { acumular, esperaSenalMs, sinMedicion, velocidad, type Medicion } from "./medicion";
import { pedirUbicacion, seguirUbicacion } from "./ubicacion";

type Sesion<T> = { inicio: number; medicion: Medicion; datosIniciales: T };
type Fase = "inicio" | "permiso" | "viaje" | "resumen";

export function useSeguimiento<T>(capturarInicio: (inicio: number) => Promise<T>) {
  const [fase, cambiarFase] = useState<Fase>("inicio");
  const [aviso, cambiarAviso] = useState("");
  const [sesion, cambiarSesion] = useState<Sesion<T> | null>(null);
  const [hora, cambiarHora] = useState(Date.now);
  const actual = useRef<Sesion<T> | null>(null);
  const suscripcion = useRef<LocationSubscription | null>(null);
  const turno = useRef(0);

  const detener = useCallback(() => {
    turno.current += 1;
    suscripcion.current?.remove();
    suscripcion.current = null;
    actual.current = null;
  }, []);

  const terminar = useCallback((interrupcion?: string) => {
    const viaje = actual.current;
    if (!viaje) return;
    detener();
    const fin = Date.now();
    const sinTramo = viaje.medicion.metros === null;
    const espera = fin - (viaje.medicion.ultimo?.hora ?? viaje.inicio) > esperaSenalMs;
    const parcial = viaje.medicion.parcial || espera || sinTramo || Boolean(interrupcion);
    cambiarSesion({ ...viaje, medicion: { ...viaje.medicion, parcial } });
    cambiarHora(fin);
    cambiarAviso(interrupcion ?? (sinTramo ? "Faltaron lecturas para calcular la distancia." : ""));
    cambiarFase("resumen");
  }, [detener]);

  useEffect(() => {
    const observador = AppState.addEventListener("change", (estado) => {
      if (estado === "background") terminar("El viaje se detuvo al salir de la app. Puedes guardar lo que se registró.");
    });
    return () => {
      observador.remove();
      detener();
    };
  }, [detener, terminar]);

  useEffect(() => {
    if (fase !== "viaje") return;
    const reloj = setInterval(() => cambiarHora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, [fase]);

  async function iniciar() {
    const solicitud = ++turno.current;
    cambiarFase("permiso");
    cambiarAviso("");
    try {
      const permiso = await pedirUbicacion();
      if (turno.current !== solicitud) return;
      if (!permiso.granted) {
        cambiarAviso(permiso.canAskAgain
          ? "Puedes intentar de nuevo o registrar el viaje a mano."
          : "La ubicación está desactivada para la app. Puedes cambiarlo en Ajustes o registrar el viaje a mano.");
        cambiarFase("inicio");
        return;
      }
      if (!permiso.disponible || AppState.currentState === "background") {
        cambiarAviso("No pudimos obtener una lectura. Revisa la ubicación o registra el viaje a mano.");
        cambiarFase("inicio");
        return;
      }
      const inicio = Date.now();
      const datosIniciales = await capturarInicio(inicio);
      if (turno.current !== solicitud) return;
      if (AppState.currentState === "background") {
        cambiarAviso("Se interrumpió el inicio del viaje. Vuelve a intentar.");
        cambiarFase("inicio");
        return;
      }
      actual.current = { inicio, medicion: sinMedicion, datosIniciales };
      cambiarSesion(actual.current);
      cambiarHora(inicio);
      cambiarFase("viaje");

      const observador = await seguirUbicacion(
        ({ timestamp, coords }) => {
          const viaje = actual.current;
          if (turno.current !== solicitud || !viaje) return;
          const ahora = Date.now();
          const medicion = acumular(viaje.medicion, {
            latitud: coords.latitude, longitud: coords.longitude, precision: coords.accuracy,
            velocidadMs: coords.speed, hora: timestamp,
          }, viaje.inicio, ahora);
          actual.current = { ...viaje, medicion };
          cambiarSesion(actual.current);
          cambiarHora(ahora);
        },
        () => {
          if (turno.current === solicitud) terminar("Se interrumpió la ubicación. Puedes guardar el tramo registrado.");
        }
      );
      if (turno.current === solicitud) suscripcion.current = observador;
      else observador.remove();
    } catch {
      if (turno.current !== solicitud) return;
      if (actual.current) {
        terminar("No pudimos recibir la ubicación. Puedes guardar el tiempo del viaje.");
        return;
      }
      cambiarAviso("No pudimos acceder a la ubicación. Intenta de nuevo o registra el viaje a mano.");
      cambiarFase("inicio");
    }
  }

  const ultima = sesion?.medicion.ultimo;
  const reciente = ultima && hora - ultima.hora <= 15_000;
  const metrosPerdidos = sesion && hora - (ultima?.hora ?? sesion.inicio) > esperaSenalMs;
  return {
    iniciar, terminar, fase, aviso, sesion,
    segundos: sesion ? Math.max(0, Math.floor((hora - sesion.inicio) / 1000)) : null,
    velocidadKmh: reciente && fase === "viaje" ? velocidad(ultima) : null,
    estadoSenal: reciente ? "Registrando la ruta"
      : metrosPerdidos ? "Sin lecturas confiables por ahora" : "Buscando una lectura de ubicación",
  };
}
