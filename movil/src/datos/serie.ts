/**
 * Encadena las llamadas: cada una espera a que termine la anterior, falle o no (sin librerías).
 * Así dos sincronizaciones de avisos no se pisan el registro ni programan el mismo aviso dos veces.
 * Cada tarea tiene un tiempo máximo: si se vence, se reporta como error y la cola sigue con la siguiente.
 * La tarea recibe `vigente()`: es falso desde que empieza la siguiente. Una tarea vencida sigue en segundo plano
 * y no debe guardar encima de lo que ya guardó la siguiente.
 */
export function enSerie<A extends unknown[]>(
  tarea: (vigente: () => boolean, ...args: A) => Promise<void>, maximoMs = 30_000,
): (...args: A) => Promise<void> {
  let cola: Promise<void> = Promise.resolve();
  let generacion = 0;
  return (...args) => {
    const turno = cola.then(() => {
      const mia = ++generacion;
      return conTiempoMaximo(tarea(() => mia === generacion, ...args), maximoMs);
    });
    cola = turno.catch(() => undefined);
    return turno;
  };
}

/** La promesa tal cual, o un error si no termina en `ms`. Una tarea vencida puede seguir corriendo en segundo plano. */
function conTiempoMaximo(promesa: Promise<void>, ms: number): Promise<void> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const vencio = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => rechazar(new Error(`La tarea tardó más de ${ms} ms.`)), ms);
  });
  return Promise.race([promesa, vencio]).finally(() => clearTimeout(reloj));
}
