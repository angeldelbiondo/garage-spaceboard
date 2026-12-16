/**
 * Encadena las llamadas: cada una espera a que termine la anterior, falle o no (sin librerías).
 * Así dos sincronizaciones de avisos no se pisan el registro ni programan el mismo aviso dos veces.
 */
export function enSerie<A extends unknown[]>(tarea: (...args: A) => Promise<void>): (...args: A) => Promise<void> {
  let cola: Promise<void> = Promise.resolve();
  return (...args) => {
    const turno = cola.then(() => tarea(...args));
    cola = turno.catch(() => undefined);
    return turno;
  };
}
