import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { borrarCarro, cantidad, guardarCarro, leerCarro, type Carro } from "../datos/bitacora";
import { Adjuntos, limpiarFotos, useFotos } from "../fotos-ui";
import { useGaraje } from "../garaje-contexto";
import { Campo, Editor, EstadoLectura, Opcionales, useLectura } from "../garaje-ui";
import { Boton, Pantalla, Texto, estilos } from "../visual";

export default function RutaCarro() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const leer = useCallback(async () => id ? leerCarro(db, id) : null, [db, id]);
  const lectura = useLectura(leer);
  if (lectura.datos === undefined) return <Pantalla completa><EstadoLectura fallo={lectura.fallo} reintentar={lectura.reintentar} /></Pantalla>;
  if (id && !lectura.datos) return <Pantalla completa>
    <Texto style={estilos.aviso}>Este carro ya no está en tu garaje.</Texto>
    <Boton titulo="Volver al garaje" alPulsar={() => router.dismissTo("/")} />
  </Pantalla>;
  return <EditarCarro key={id ?? "nuevo"} carro={lectura.datos ?? undefined} />;
}

function EditarCarro({ carro }: { carro?: Carro }) {
  const db = useSQLiteContext();
  const { recargar } = useGaraje();
  const [id] = useState(() => carro?.id ?? randomUUID());
  const [apodo, cambiarApodo] = useState(carro?.apodo ?? "");
  const [marca, cambiarMarca] = useState(carro?.marca ?? "");
  const [modelo, cambiarModelo] = useState(carro?.modelo ?? "");
  const [anio, cambiarAnio] = useState(carro?.anio?.toString() ?? "");
  const [motor, cambiarMotor] = useState(carro?.motor ?? "");
  const fotos = useFotos(carro?.foto ? [carro.foto] : []);
  const sucio = apodo !== (carro?.apodo ?? "") || marca !== (carro?.marca ?? "")
    || modelo !== (carro?.modelo ?? "") || anio !== (carro?.anio?.toString() ?? "")
    || motor !== (carro?.motor ?? "") || fotos.cambio;

  return (
    <Editor titulo={carro ? "Editar carro" : "Agrega un carro"} sucio={sucio}
      subtitulo={carro ? undefined : "Con un apodo puedes empezar."}
      guardar={async () => {
        const limpiar = await fotos.persistir((archivos) => guardarCarro(db, {
          id, apodo, marca: marca.trim() || null, modelo: modelo.trim() || null,
          anio: cantidad(anio), motor: motor.trim() || null, foto: archivos[0] ?? null,
        }, Boolean(carro)));
        void recargar(id);
        return { titulo: carro ? "Carro actualizado" : "¡Carro agregado!", detalle: `${apodo.trim()} está en tu garaje.`, limpiar };
      }}
      advertencia="¿Eliminar este carro y su historial, recordatorios y fotos?"
      borrar={carro ? async () => {
        const archivos = await borrarCarro(db, carro.id);
        void recargar();
        return { titulo: "Carro eliminado", detalle: "El carro se quitó de tu garaje.", limpiar: () => limpiarFotos(archivos) };
      } : undefined}>
      <Campo etiqueta="Apodo" valor={apodo} cambiar={cambiarApodo} maximo={40} />
      <Opcionales abierto={Boolean(carro)}>
        <Campo etiqueta="Marca" valor={marca} cambiar={cambiarMarca} />
        <Campo etiqueta="Modelo" valor={modelo} cambiar={cambiarModelo} />
        <Campo etiqueta="Año" valor={anio} cambiar={cambiarAnio} modo="numeric" maximo={4} />
        <Campo etiqueta="Motor" valor={motor} cambiar={cambiarMotor} />
        <Adjuntos editor={fotos} maximo={1} />
      </Opcionales>
    </Editor>
  );
}
