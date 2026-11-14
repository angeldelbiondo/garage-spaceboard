import * as Location from "expo-location";

export async function pedirUbicacion() {
  const permiso = await Location.requestForegroundPermissionsAsync();
  return { ...permiso, disponible: permiso.granted && await Location.hasServicesEnabledAsync() };
}

export function seguirUbicacion(leer: Location.LocationCallback, fallo: () => void) {
  return Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 3000 }, leer, fallo);
}
