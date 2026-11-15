import { randomUUID } from "expo-crypto";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { abrirFoto, borrarFoto, elegirFoto, guardarFoto, liberarFoto } from "./fotos";
import { Boton, Texto, estilos } from "./visual";

type Foto = { archivo: string; origen?: string };
export const limpiarFotos = async (nombres: string[]) => { for (const nombre of nombres) await borrarFoto(nombre); };

export function useFotos(iniciales: string[]) {
  const [fotos, cambiar] = useState<Foto[]>(() => iniciales.map((archivo) => ({ archivo })));
  const [error, marcarError] = useState("");
  const [ocupado, ocupar] = useState(false);
  const temporales = useRef(new Set<string>());
  const abierto = useRef(true);
  useEffect(() => {
    abierto.current = true;
    const uris = temporales.current;
    return () => {
      abierto.current = false;
      for (const uri of uris) liberarFoto(uri);
    };
  }, []);

  async function agregar(maximo: number) {
    marcarError("");
    ocupar(true);
    try {
      const foto = await elegirFoto();
      if (!foto) return;
      if (!abierto.current) { liberarFoto(foto.uri); return; }
      temporales.current.add(foto.uri);
      const nueva = { archivo: `${randomUUID()}.${foto.extension}`, origen: foto.uri };
      cambiar((lista) => maximo === 1 ? [nueva] : [...lista, nueva]);
    } catch (err) {
      marcarError(err instanceof Error ? err.message : "No pudimos abrir las fotos.");
    } finally { if (abierto.current) ocupar(false); }
  }

  async function persistir(guardar: (archivos: string[]) => Promise<void>) {
    if (ocupado) throw new Error("Espera a que se abra la foto.");
    const nuevas: string[] = [];
    try {
      for (const foto of fotos) {
        if (!foto.origen) continue;
        nuevas.push(foto.archivo);
        await guardarFoto(foto.archivo, foto.origen);
      }
      const archivos = fotos.map((foto) => foto.archivo);
      await guardar(archivos);
      return () => limpiarFotos(iniciales.filter((archivo) => !archivos.includes(archivo)));
    } catch (err) {
      await Promise.allSettled(nuevas.map(borrarFoto));
      throw err;
    }
  }

  return {
    fotos, error, ocupado, agregar, persistir,
    cambio: fotos.length !== iniciales.length || fotos.some((foto, i) => foto.archivo !== iniciales[i]),
    quitar: (archivo: string) => cambiar((lista) => lista.filter((foto) => foto.archivo !== archivo)),
  };
}

export function VistaFoto({ archivo, origen, etiqueta, altura = 146 }: Foto & { etiqueta: string; altura?: number }) {
  const [uri, cambiarUri] = useState<string>();
  const [fallo, marcarFallo] = useState(false);
  useEffect(() => {
    if (origen) return;
    let activo = true;
    let recurso: string | undefined;
    cambiarUri(undefined);
    marcarFallo(false);
    abrirFoto(archivo).then((url) => {
      if (!activo) { liberarFoto(url); return; }
      recurso = url;
      cambiarUri(url);
    }, () => { if (activo) marcarFallo(true); });
    return () => { activo = false; if (recurso) liberarFoto(recurso); };
  }, [archivo, origen]);
  if (fallo) return <Texto style={estilos.nota}>No pudimos abrir esta foto.</Texto>;
  const fuente = origen ?? uri;
  return fuente ? <Image source={fuente} accessible accessibilityLabel={etiqueta}
    onError={() => marcarFallo(true)} contentFit="cover" style={{ height: altura, borderRadius: 14 }} /> : null;
}

/** `que` nombra la foto que se espera: «foto del recibo», «foto del carro». */
export function Adjuntos({ editor, maximo = 6, que = "foto" }: { editor: ReturnType<typeof useFotos>; maximo?: number; que?: string }) {
  return (
    <View style={{ gap: 10 }}>
      {editor.fotos.map((foto, i) => <View key={foto.archivo} style={{ gap: 6 }}>
        <VistaFoto {...foto} etiqueta={`Foto ${i + 1}`} />
        <Boton titulo={`Quitar foto ${i + 1}`} secundario alPulsar={() => editor.quitar(foto.archivo)} />
      </View>)}
      {(editor.fotos.length < maximo || maximo === 1) && <Boton
        titulo={editor.fotos.length && maximo === 1 ? `Cambiar ${que}` : `Agregar ${que}`}
        secundario bloqueado={editor.ocupado} alPulsar={() => void editor.agregar(maximo)} />}
      {!!editor.error && <Texto accessibilityRole="alert" style={estilos.aviso}>{editor.error}</Texto>}
    </View>
  );
}
