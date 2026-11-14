export type Punto = {
  latitud: number;
  longitud: number;
  precision: number | null;
  velocidadMs: number | null;
  hora: number;
};

export type Medicion = {
  ancla: Punto | null;
  ultimo: Punto | null;
  metros: number | null;
  maximaKmh: number | null;
  parcial: boolean;
};

export const sinMedicion: Medicion = {
  ancla: null, ultimo: null, metros: null, maximaKmh: null, parcial: false,
};

export const esperaSenalMs = 30_000;

export function velocidad(punto: Punto): number | null {
  const valor = punto.velocidadMs;
  return valor !== null && Number.isFinite(valor) && valor >= 0 ? valor * 3.6 : null;
}

function distancia(a: Punto, b: Punto) {
  const rad = Math.PI / 180;
  const seno = Math.sin((b.latitud - a.latitud) * rad / 2) ** 2
    + Math.cos(a.latitud * rad) * Math.cos(b.latitud * rad)
    * Math.sin((b.longitud - a.longitud) * rad / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, seno)));
}

// shortcut: filtros de GPS provisionales, ajustar con recorridos medidos antes de activar el segundo plano
export function acumular(medicion: Medicion, punto: Punto, inicio: number, ahora: number): Medicion {
  if (!Number.isFinite(punto.latitud) || Math.abs(punto.latitud) > 90
    || !Number.isFinite(punto.longitud) || Math.abs(punto.longitud) > 180
    || !Number.isFinite(punto.hora) || punto.hora < inicio || ahora - punto.hora > 15_000
    || punto.hora > ahora + 2_000 || (medicion.ultimo && punto.hora <= medicion.ultimo.hora)
    || punto.precision === null || !Number.isFinite(punto.precision)
    || punto.precision < 0 || punto.precision > 50) return medicion;

  const { ancla, ultimo } = medicion;
  const kmh = velocidad(punto);
  if (!ancla || !ultimo || punto.hora - ultimo.hora > esperaSenalMs) {
    const parcial = medicion.parcial || punto.hora - (ultimo?.hora ?? inicio) > esperaSenalMs;
    return {
      ...medicion, ancla: punto, ultimo: punto, parcial,
      maximaKmh: kmh === null ? medicion.maximaKmh : Math.max(kmh, medicion.maximaKmh ?? 0),
    };
  }

  const diferencia = distancia(ancla, punto);
  if (diferencia > 100 * (punto.hora - ancla.hora) / 1000 + (ancla.precision ?? 0) + punto.precision) {
    return { ...medicion, parcial: true };
  }

  const umbral = Math.max(8, ((ancla.precision ?? 0) + punto.precision) / 2);
  const sumar = diferencia >= umbral;
  return {
    ancla: sumar ? punto : ancla,
    ultimo: punto,
    metros: (medicion.metros ?? 0) + (sumar ? diferencia : 0),
    maximaKmh: kmh === null ? medicion.maximaKmh : Math.max(kmh, medicion.maximaKmh ?? 0),
    parcial: medicion.parcial,
  };
}

export function estimarCombustible(metros: number | null, kmLitro: number | null, precioLitro: number | null) {
  if (metros === null || !Number.isFinite(metros) || metros < 0
    || kmLitro === null || !Number.isFinite(kmLitro) || kmLitro <= 0) return null;
  const litros = metros / 1000 / kmLitro;
  const centavos = precioLitro !== null && Number.isFinite(precioLitro) && precioLitro > 0
    ? Math.round(litros * precioLitro * 100)
    : null;
  return { litros, centavos };
}
