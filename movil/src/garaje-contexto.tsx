import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { useSQLiteContext } from "expo-sqlite";
import { leerCarros, type Carro } from "./datos/bitacora";

type Garaje = {
  carros: Carro[]; activo: Carro | null; cargando: boolean; fallo: boolean;
  elegir: (id: string) => void; recargar: (id?: string) => Promise<void>;
  celebracion: string | null; celebrar: (id: string | null) => void;
};
const Contexto = createContext<Garaje | null>(null);

export function GarajeProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [carros, ponerCarros] = useState<Carro[]>([]);
  const [carroId, elegir] = useState<string>();
  const [cargando, cargar] = useState(true);
  const [fallo, marcarFallo] = useState(false);
  const [celebracion, celebrar] = useState<string | null>(null);
  const recargar = useCallback(async (id?: string) => {
    cargar(true);
    try {
      const lista = await leerCarros(db);
      ponerCarros(lista);
      if (id) elegir(id);
      marcarFallo(false);
    } catch {
      marcarFallo(true);
    } finally {
      cargar(false);
    }
  }, [db]);

  useEffect(() => { void recargar(); }, [recargar]);
  const activo = carros.find((carro) => carro.id === carroId) ?? carros[0] ?? null;
  return <Contexto.Provider value={{ carros, activo, cargando, fallo, elegir, recargar, celebracion, celebrar }}>{children}</Contexto.Provider>;
}

export function useGaraje() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("No se ha abierto el garaje.");
  return contexto;
}
