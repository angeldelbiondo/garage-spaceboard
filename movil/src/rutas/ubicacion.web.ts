import type { LocationCallback } from "expo-location";

export function pedirUbicacion() {
  if (!navigator.geolocation) return Promise.resolve({ granted: false, canAskAgain: false, disponible: false });
  return new Promise<{ granted: boolean; canAskAgain: boolean; disponible: boolean }>((resolver) => {
    navigator.geolocation.getCurrentPosition(
      () => resolver({ granted: true, canAskAgain: true, disponible: true }),
      (error) => resolver({ granted: error.code !== error.PERMISSION_DENIED, canAskAgain: true, disponible: false }),
      { timeout: 12_000 }
    );
  });
}

// El adaptador web de Expo 58 usa IDs distintos al registrar y quitar el observador.
export async function seguirUbicacion(leer: LocationCallback, fallo: () => void) {
  const observador = navigator.geolocation.watchPosition(leer, (error) => {
    if (error.code === error.PERMISSION_DENIED) fallo();
  }, {
    enableHighAccuracy: true, maximumAge: 0,
  });
  return { remove: () => navigator.geolocation.clearWatch(observador) };
}
